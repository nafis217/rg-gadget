using System.Net.Mail;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;
using RgGadget.Application.Validation;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Infrastructure.Services;

public class CheckoutService : ICheckoutService
{
    private readonly RgGadgetDbContext _db;
    private readonly IPricingService _pricing;
    private readonly IEnumerable<IPaymentGateway> _gateways;

    public CheckoutService(
        RgGadgetDbContext db,
        IPricingService pricing,
        IEnumerable<IPaymentGateway> gateways)
    {
        _db = db;
        _pricing = pricing;
        _gateways = gateways;
    }

    public async Task<CheckoutResponse> PlaceOrderAsync(CheckoutRequest request, Guid? userId, CancellationToken ct = default)
    {
        if (!PhilippinesValidation.IsValidMobile(request.CustomerMobile))
            throw new InvalidOperationException("Mobile number must be a valid Philippine number (+63 9XX XXX XXXX).");
        if (!IsValidEmail(request.CustomerEmail))
            throw new InvalidOperationException("A valid email address is required.");
        if (!IsSafeProofUrl(request.BankProofUrl))
            throw new InvalidOperationException("Bank transfer proof must be an uploaded file or an https URL.");

        var pricing = await _pricing.CalculateAsync(
            request.Items,
            request.CourierMethod,
            request.ShippingAddress.RegionCode,
            request.CouponCode,
            ct);

        if (string.Equals(request.PaymentChannel, "COD", StringComparison.OrdinalIgnoreCase))
        {
            var codMax = await GetCodMaxAsync(ct);
            if (pricing.TotalPhp > codMax)
                throw new InvalidOperationException($"COD is limited to orders up to ₱{codMax:N0}. Please choose GCash, Maya, QR Ph, or Card.");
        }

        // Note: InMemory provider does not support relational transactions; SQL Server does.
        var useTransaction = _db.Database.IsRelational();
        await using var tx = useTransaction ? await _db.Database.BeginTransactionAsync(ct) : null;

        // Crypto-random suffix: order numbers are used (with email) to look up orders, so they must
        // not be guessable, and 4 digits collided against the unique index after ~100 orders/day.
        var suffix = RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 8);
        var orderNumber = $"RG-{DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(8)):yyyyMMdd}-{suffix}";
        var order = new Order
        {
            OrderNumber = orderNumber,
            UserId = userId,
            CustomerEmail = request.CustomerEmail.Trim(),
            CustomerMobile = PhilippinesValidation.NormalizeMobile(request.CustomerMobile),
            ShippingAddressJson = JsonSerializer.Serialize(request.ShippingAddress),
            CourierMethod = request.CourierMethod,
            PickupLocationId = request.PickupLocationId,
            SubtotalPhp = pricing.SubtotalPhp,
            DiscountPhp = pricing.DiscountPhp,
            ShippingFeePhp = pricing.ShippingFeePhp,
            TaxPhp = pricing.TaxPhp,
            TotalPhp = pricing.TotalPhp,
            CouponCode = pricing.AppliedCouponCode,
            Status = OrderStatuses.Pending
        };

        foreach (var line in pricing.Items)
        {
            var invItem = await _db.InventoryItems
                .FirstOrDefaultAsync(i => i.VariantId == line.VariantId, ct);

            if (invItem == null || invItem.AvailableQuantity < line.Quantity)
                throw new InvalidOperationException($"Insufficient stock for {line.ProductName} ({line.VariantTitle}).");

            invItem.QuantityReserved += line.Quantity;

            _db.StockReservations.Add(new StockReservation
            {
                InventoryItemId = invItem.Id,
                OrderId = order.Id,
                Quantity = line.Quantity,
                Status = "Active",
                ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(15)
            });

            order.Items.Add(new OrderItem
            {
                OrderId = order.Id,
                VariantId = line.VariantId,
                ProductName = line.ProductName,
                VariantTitle = line.VariantTitle,
                Sku = line.Sku,
                Quantity = line.Quantity,
                UnitPricePhp = line.UnitPricePhp,
                LineTotalPhp = line.LineTotalPhp
            });
        }

        if (!string.IsNullOrEmpty(pricing.AppliedCouponCode))
            await RedeemCouponAsync(pricing.AppliedCouponCode, ct);

        order.StatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = null,
            ToStatus = "Pending",
            Note = "Order created; stock reserved."
        });

        string? redirectUrl = null;
        string gatewayName = request.PaymentGateway;
        string? sessionId = null;
        string paymentStatus = "Pending";

        if (request.PaymentChannel.Equals("COD", StringComparison.OrdinalIgnoreCase))
        {
            paymentStatus = "Pending";
        }
        else if (request.PaymentChannel.Equals("BankTransfer", StringComparison.OrdinalIgnoreCase))
        {
            paymentStatus = "AwaitingVerification";
        }
        else
        {
            var gateway = _gateways.FirstOrDefault(g =>
                g.ProviderName.Equals(request.PaymentGateway, StringComparison.OrdinalIgnoreCase))
                ?? _gateways.First();

            var session = await gateway.CreateCheckoutSessionAsync(new PaymentSessionRequest(
                order.Id,
                order.OrderNumber,
                order.TotalPhp,
                request.PaymentChannel,
                order.CustomerEmail,
                "/checkout/success",
                "/checkout"
            ), ct);

            gatewayName = gateway.ProviderName;
            sessionId = session.SessionId;
            redirectUrl = session.CheckoutUrl;
        }

        order.Payments.Add(new Payment
        {
            OrderId = order.Id,
            Gateway = gatewayName,
            Channel = request.PaymentChannel,
            GatewaySessionId = sessionId,
            AmountPhp = order.TotalPhp,
            Status = paymentStatus,
            ProofImageUrl = request.BankProofUrl
        });

        _db.Orders.Add(order);
        await _db.SaveChangesAsync(ct);

        if (tx != null) await tx.CommitAsync(ct);

        return new CheckoutResponse(
            order.Id,
            order.OrderNumber,
            order.TotalPhp,
            order.Status,
            paymentStatus,
            redirectUrl,
            sessionId
        );
    }

    public async Task<bool> ProcessWebhookAsync(string gatewayName, string rawBody, string? signatureHeader, CancellationToken ct = default)
    {
        var gateway = _gateways.FirstOrDefault(g =>
            g.ProviderName.Equals(gatewayName, StringComparison.OrdinalIgnoreCase));
        if (gateway == null || !gateway.VerifyWebhookSignature(rawBody, signatureHeader))
            return false;

        var parsed = gateway.ParseWebhookEvent(rawBody);

        // Idempotency check
        var exists = await _db.PaymentWebhookEvents.AnyAsync(
            e => e.Gateway == parsed.Gateway && e.ProviderEventId == parsed.ProviderEventId, ct);
        if (exists) return true;

        _db.PaymentWebhookEvents.Add(new PaymentWebhookEvent
        {
            Gateway = parsed.Gateway,
            ProviderEventId = parsed.ProviderEventId,
            EventType = parsed.EventType,
            PayloadJson = rawBody
        });

        if (parsed.IsPaid)
        {
            var payment = await _db.Payments.FirstOrDefaultAsync(p =>
                (parsed.GatewaySessionId != null && p.GatewaySessionId == parsed.GatewaySessionId) ||
                (parsed.OrderId.HasValue && p.OrderId == parsed.OrderId.Value), ct);

            // Never mark an order paid for less than it costs.
            var amountMatches = !parsed.AmountPhp.HasValue || payment == null || parsed.AmountPhp.Value == payment.AmountPhp;

            if (payment != null && amountMatches)
                await ConfirmPaymentAsync(payment, $"Payment confirmed via {parsed.Gateway}.", null, ct);
        }

        await _db.SaveChangesAsync(ct);
        return true;
    }

    private static bool IsValidEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 254) return false;
        return MailAddress.TryCreate(email.Trim(), out var addr) && addr.Address == email.Trim();
    }

    private static bool IsSafeProofUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return true;
        if (url.StartsWith("/uploads/", StringComparison.Ordinal) && !url.Contains("..")) return true;
        return Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
    }

    private Task<decimal> GetCodMaxAsync(CancellationToken ct) =>
        StoreSettingsReader.GetAmountAsync(_db, StoreSettingKeys.CodMaxPhp, 25000m, ct);

    /// <summary>
    /// Marks a payment and its order as paid and commits the order's stock reservations.
    /// Idempotent: an already-paid payment is left alone. Does not call SaveChanges.
    /// </summary>
    public async Task<bool> ConfirmPaymentAsync(Payment payment, string note, Guid? actorUserId, CancellationToken ct = default)
    {
        if (payment.Status == "Paid") return false;

        payment.Status = "Paid";
        payment.PaidAt = DateTimeOffset.UtcNow;

        var order = await _db.Orders.FirstOrDefaultAsync(o => o.Id == payment.OrderId, ct);
        if (order == null) return true;

        if (order.Status == OrderStatuses.Pending)
        {
            _db.OrderStatusHistory.Add(new OrderStatusHistory
            {
                OrderId = order.Id, FromStatus = order.Status, ToStatus = OrderStatuses.Paid, Note = note, ActorUserId = actorUserId
            });
            order.Status = OrderStatuses.Paid;
        }
        order.UpdatedAt = DateTimeOffset.UtcNow;

        var reservations = await _db.StockReservations
            .Include(r => r.InventoryItem)
            .Where(r => r.OrderId == order.Id && r.Status == "Active")
            .ToListAsync(ct);
        foreach (var res in reservations)
        {
            res.Status = "Committed";
            res.InventoryItem.QuantityOnHand = Math.Max(0, res.InventoryItem.QuantityOnHand - res.Quantity);
            res.InventoryItem.QuantityReserved = Math.Max(0, res.InventoryItem.QuantityReserved - res.Quantity);
        }

        // Count flash-sale units against their cap once the sale is actually paid.
        var variantQty = await _db.OrderItems.Where(i => i.OrderId == order.Id)
            .GroupBy(i => i.VariantId).Select(g => new { VariantId = g.Key, Qty = g.Sum(i => i.Quantity) })
            .ToListAsync(ct);
        var now = DateTimeOffset.UtcNow;
        foreach (var line in variantQty)
        {
            var flashItem = await _db.FlashSaleItems
                .Join(_db.FlashSales.Where(f => f.IsActive && f.StartsAt <= now && f.EndsAt >= now),
                    i => i.FlashSaleId, f => f.Id, (i, _) => i)
                .FirstOrDefaultAsync(i => i.VariantId == line.VariantId, ct);
            if (flashItem != null) flashItem.SoldCount += line.Qty;
        }
        return true;
    }

    /// <summary>Releases an order's still-active stock reservations (e.g. on cancellation). Does not call SaveChanges.</summary>
    public async Task ReleaseReservationsAsync(Guid orderId, CancellationToken ct = default)
    {
        var reservations = await _db.StockReservations
            .Include(r => r.InventoryItem)
            .Where(r => r.OrderId == orderId && r.Status == "Active")
            .ToListAsync(ct);
        foreach (var res in reservations)
        {
            res.Status = "Released";
            res.InventoryItem.QuantityReserved = Math.Max(0, res.InventoryItem.QuantityReserved - res.Quantity);
        }
    }

    /// <summary>
    /// Increments a coupon's use count. On SQL Server this is a single conditional UPDATE, so two
    /// concurrent checkouts cannot both take the last use of a capped coupon.
    /// </summary>
    private async Task RedeemCouponAsync(string code, CancellationToken ct)
    {
        if (_db.Database.IsRelational())
        {
            var updated = await _db.Coupons
                .Where(c => c.Code == code && (c.MaxUses == null || c.UsedCount < c.MaxUses))
                .ExecuteUpdateAsync(u => u.SetProperty(c => c.UsedCount, c => c.UsedCount + 1), ct);
            if (updated == 0)
                throw new InvalidOperationException($"Coupon {code} is no longer available.");
            return;
        }

        var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Code == code, ct);
        if (coupon == null || (coupon.MaxUses.HasValue && coupon.UsedCount >= coupon.MaxUses.Value))
            throw new InvalidOperationException($"Coupon {code} is no longer available.");
        coupon.UsedCount += 1;
    }
}
