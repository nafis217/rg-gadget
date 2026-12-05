using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers;

[ApiController]
[Route("api/v1/checkout")]
[EnableRateLimiting("sensitive")]
public class CheckoutController : ControllerBase
{
    private readonly IPricingService _pricing;
    private readonly ICheckoutService _checkout;
    private readonly RgGadgetDbContext _db;
    private readonly PaymentOptions _payments;

    public CheckoutController(IPricingService pricing, ICheckoutService checkout, RgGadgetDbContext db, PaymentOptions payments)
    {
        _pricing = pricing;
        _checkout = checkout;
        _db = db;
        _payments = payments;
    }

    [HttpPost("quote")]
    public async Task<ActionResult<PricingCalculationResult>> Quote([FromBody] CheckoutRequest req, CancellationToken ct)
    {
        try
        {
            var result = await _pricing.CalculateAsync(req.Items, req.CourierMethod, req.ShippingAddress.RegionCode, req.CouponCode, ct);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("place-order")]
    public async Task<ActionResult<CheckoutResponse>> PlaceOrder([FromBody] CheckoutRequest req, CancellationToken ct)
    {
        if (!_payments.OnlineEnabled && !PaymentOptions.OfflineChannels.Contains(req.PaymentChannel, StringComparer.OrdinalIgnoreCase))
            return BadRequest(new { message = "Online payments are not available yet. Please choose Cash on Delivery or Bank Transfer." });

        Guid? userId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
        try
        {
            var res = await _checkout.PlaceOrderAsync(req, userId, ct);
            return Ok(res);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (DbUpdateException)
        {
            // Concurrent checkout changed stock (RowVersion) or hit a unique key; ask the client to retry.
            return Conflict(new { message = "Stock changed while placing your order. Please try again." });
        }
    }

    [HttpGet("track/{orderNumber}")]
    public async Task<ActionResult<object>> TrackOrder(string orderNumber, [FromQuery] string email, CancellationToken ct)
    {
        var order = await _db.Orders
            .Include(o => o.Items)
            .Include(o => o.StatusHistory)
            .Include(o => o.Shipments)
            .FirstOrDefaultAsync(o => o.OrderNumber == orderNumber && o.CustomerEmail.ToLower() == email.Trim().ToLower(), ct);

        if (order == null) return NotFound(new { message = "Order not found." });

        return Ok(new
        {
            order.OrderNumber,
            order.Status,
            order.CourierMethod,
            order.TotalPhp,
            order.CreatedAt,
            // Project explicitly: never leak internal fields such as staff ActorUserId.
            Items = order.Items.Select(i => new { i.ProductName, i.VariantTitle, i.Sku, i.Quantity, i.UnitPricePhp, i.LineTotalPhp }),
            History = order.StatusHistory.OrderBy(h => h.CreatedAt).Select(h => new { h.FromStatus, h.ToStatus, h.CreatedAt }),
            Shipments = order.Shipments.Select(sh => new { sh.Courier, sh.TrackingNumber, sh.EstimatedDelivery, sh.ShippedAt, sh.DeliveredAt })
        });
    }
}

[ApiController]
[Route("api/v1/webhooks/payments")]
public class PaymentsWebhookController : ControllerBase
{
    private readonly ICheckoutService _checkout;
    private readonly PaymentOptions _payments;

    public PaymentsWebhookController(ICheckoutService checkout, PaymentOptions payments)
    {
        _checkout = checkout;
        _payments = payments;
    }

    [HttpPost("{gateway}")]
    public async Task<IActionResult> Handle(string gateway, CancellationToken ct)
    {
        // With online payments off the gateways may use the public sandbox secret, so never trust webhooks.
        if (!_payments.OnlineEnabled) return NotFound();

        using var reader = new StreamReader(Request.Body);
        var rawBody = await reader.ReadToEndAsync(ct);
        var sig = Request.Headers["X-Webhook-Signature"].FirstOrDefault()
               ?? Request.Headers["Paymongo-Signature"].FirstOrDefault()
               ?? Request.Headers["X-CALLBACK-TOKEN"].FirstOrDefault();

        var ok = await _checkout.ProcessWebhookAsync(gateway, rawBody, sig, ct);
        return ok ? Ok(new { received = true }) : Unauthorized(new { message = "Invalid webhook signature." });
    }
}

