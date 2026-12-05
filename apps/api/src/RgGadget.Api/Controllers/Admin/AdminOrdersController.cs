using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers.Admin;

[Route("api/v1/admin/orders")]
[Authorize(Policy = "ManageOrders")]
public class AdminOrdersController : AdminControllerBase
{
    private readonly ICheckoutService _checkout;
    private readonly IFileStorageService _storage;

    public AdminOrdersController(RgGadgetDbContext db, IAuditService audit, ICheckoutService checkout, IFileStorageService storage)
        : base(db, audit)
    {
        _checkout = checkout;
        _storage = storage;
    }

    [HttpGet]
    public async Task<ActionResult<object>> List(
        [FromQuery] string? status, [FromQuery] string? q, [FromQuery] int page = 1, [FromQuery] int pageSize = 25,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = Db.Orders.AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && status != "All")
            query = query.Where(o => o.Status == status);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToLower();
            query = query.Where(o => o.OrderNumber.ToLower().Contains(term) || o.CustomerEmail.ToLower().Contains(term));
        }

        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(o => new
            {
                o.Id, o.OrderNumber, o.CustomerEmail, o.CustomerMobile, o.CourierMethod, o.Status, o.TotalPhp, o.CreatedAt,
                ItemCount = o.Items.Sum(i => i.Quantity),
                Payment = o.Payments.OrderByDescending(p => p.CreatedAt).Select(p => new { p.Channel, p.Status }).FirstOrDefault()
            })
            .ToListAsync(ct);

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<object>> Get(Guid id, CancellationToken ct)
    {
        var order = await Db.Orders
            .Include(o => o.Items).Include(o => o.StatusHistory).Include(o => o.Payments).Include(o => o.Shipments)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order == null) return NotFound();

        PsgcAddressDto? address = null;
        try { address = JsonSerializer.Deserialize<PsgcAddressDto>(order.ShippingAddressJson); }
        catch (JsonException) { /* legacy / malformed address: show none */ }

        return Ok(new
        {
            order.Id, order.OrderNumber, order.Status, order.CustomerEmail, order.CustomerMobile, order.CourierMethod,
            order.SubtotalPhp, order.DiscountPhp, order.ShippingFeePhp, order.TaxPhp, order.TotalPhp, order.CouponCode,
            order.CreatedAt, order.UpdatedAt,
            ShippingAddress = address,
            Items = order.Items.Select(i => new { i.ProductName, i.VariantTitle, i.Sku, i.Quantity, i.UnitPricePhp, i.LineTotalPhp }),
            History = order.StatusHistory.OrderBy(h => h.CreatedAt).Select(h => new { h.FromStatus, h.ToStatus, h.Note, h.CreatedAt }),
            Payments = order.Payments.OrderBy(p => p.CreatedAt).Select(p => new
            {
                p.Id, p.Gateway, p.Channel, p.Status, p.AmountPhp, p.PaidAt,
                ProofUrl = p.ProofImageUrl == null ? null
                    : p.ProofImageUrl.StartsWith("/uploads/", StringComparison.Ordinal)
                        ? $"/api/v1/admin/orders/uploads/{Path.GetFileName(p.ProofImageUrl)}"
                        : p.ProofImageUrl
            }),
            Shipments = order.Shipments.Select(s => new { s.Id, s.Courier, s.TrackingNumber, s.EstimatedDelivery, s.ShippedAt, s.DeliveredAt })
        });
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<IActionResult> UpdateStatus(Guid id, [FromBody] UpdateOrderStatusDto dto, CancellationToken ct)
    {
        if (!OrderStatuses.All.Contains(dto.Status))
            return Invalid($"Unknown status. Allowed: {string.Join(", ", OrderStatuses.All)}.");
        if (dto.Note is { Length: > 1000 })
            return Invalid("Note must be 1000 characters or fewer.");

        var order = await Db.Orders.FindAsync([id], ct);
        if (order == null) return NotFound();
        if (order.Status == dto.Status) return Ok(new { order.Id, order.Status });

        var prev = order.Status;
        order.Status = dto.Status;
        order.UpdatedAt = DateTimeOffset.UtcNow;
        if (dto.Status == OrderStatuses.Cancelled)
            await _checkout.ReleaseReservationsAsync(order.Id, ct);

        Db.OrderStatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id, FromStatus = prev, ToStatus = dto.Status, Note = dto.Note, ActorUserId = ActorId
        });
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Order.StatusChanged", "Order", order.Id.ToString(), new { status = prev }, new { status = dto.Status }, ct);
        return Ok(new { order.Id, order.Status });
    }

    /// <summary>Assigns a courier tracking number and moves a paid/packing order to Shipped.</summary>
    [HttpPost("{id:guid}/shipments")]
    public async Task<IActionResult> AddShipment(Guid id, [FromBody] AddShipmentDto dto, CancellationToken ct)
    {
        if (!Validation.Input.IsText(dto.Courier, 60) || !Validation.Input.IsText(dto.TrackingNumber, 80)
            || !Validation.Input.IsOptionalText(dto.EstimatedDelivery, 80))
            return Invalid("Courier and tracking number are required (max 60 / 80 characters).");

        var order = await Db.Orders.FindAsync([id], ct);
        if (order == null) return NotFound();
        if (order.Status is OrderStatuses.Cancelled or OrderStatuses.Returned)
            return Invalid($"Cannot ship an order that is {order.Status}.");

        var shipment = new Shipment
        {
            OrderId = order.Id, Courier = dto.Courier.Trim(), TrackingNumber = dto.TrackingNumber.Trim(),
            EstimatedDelivery = dto.EstimatedDelivery?.Trim(), ShippedAt = DateTimeOffset.UtcNow
        };
        Db.Shipments.Add(shipment);

        if (order.Status is OrderStatuses.Pending or OrderStatuses.Paid or OrderStatuses.Packing)
        {
            Db.OrderStatusHistory.Add(new OrderStatusHistory
            {
                OrderId = order.Id, FromStatus = order.Status, ToStatus = OrderStatuses.Shipped,
                Note = $"Shipped via {shipment.Courier} ({shipment.TrackingNumber}).", ActorUserId = ActorId
            });
            order.Status = OrderStatuses.Shipped;
            order.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Order.Shipped", "Order", order.Id.ToString(), null, new { shipment.Courier, shipment.TrackingNumber }, ct);
        return Ok(new { shipment.Id, order.Status });
    }

    /// <summary>Manually confirms a bank-transfer or COD payment after staff verification.</summary>
    [HttpPost("{id:guid}/payments/{paymentId:guid}/verify")]
    public async Task<IActionResult> VerifyPayment(Guid id, Guid paymentId, CancellationToken ct)
    {
        var payment = await Db.Payments.FirstOrDefaultAsync(p => p.Id == paymentId && p.OrderId == id, ct);
        if (payment == null) return NotFound();
        if (payment.Status == "Paid") return Ok(new { payment.Id, payment.Status });

        await _checkout.ConfirmPaymentAsync(payment, $"{payment.Channel} payment verified by staff.", ActorId, ct);
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Payment.Verified", "Payment", payment.Id.ToString(), null, new { payment.Channel, payment.AmountPhp }, ct);
        return Ok(new { payment.Id, payment.Status });
    }

    /// <summary>Serves an uploaded bank-transfer proof to order staff only.</summary>
    [HttpGet("uploads/{fileName}")]
    public IActionResult GetUpload(string fileName)
    {
        var stream = _storage.OpenRead(fileName);
        if (stream == null) return NotFound();
        var contentType = Path.GetExtension(fileName).ToLowerInvariant() switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".gif" => "image/gif",
            ".pdf" => "application/pdf",
            _ => "image/jpeg"
        };
        return File(stream, contentType);
    }
}

public record UpdateOrderStatusDto(string Status, string? Note);
public record AddShipmentDto(string Courier, string TrackingNumber, string? EstimatedDelivery);
