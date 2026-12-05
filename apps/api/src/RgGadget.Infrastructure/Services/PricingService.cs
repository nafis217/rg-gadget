using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Infrastructure.Services;

public class PricingService : IPricingService
{
    private readonly RgGadgetDbContext _db;

    public PricingService(RgGadgetDbContext db) => _db = db;

    public async Task<PricingCalculationResult> CalculateAsync(
        IEnumerable<CheckoutItemRequest> items,
        string courierMethod,
        string? regionCode,
        string? couponCode,
        CancellationToken ct = default)
    {
        var reqItems = items.Where(i => i.Quantity > 0).ToList();
        if (reqItems.Count == 0)
            throw new InvalidOperationException("Cart cannot be empty.");

        var variantIds = reqItems.Select(i => i.VariantId).Distinct().ToList();
        var variants = await _db.ProductVariants
            .Include(v => v.Product)
            .Where(v => variantIds.Contains(v.Id) && v.IsActive)
            .ToDictionaryAsync(v => v.Id, ct);

        var now = DateTimeOffset.UtcNow;
        var activeFlashItems = await _db.FlashSaleItems
            .Join(_db.FlashSales.Where(f => f.IsActive && f.StartsAt <= now && f.EndsAt >= now),
                item => item.FlashSaleId,
                sale => sale.Id,
                (item, _) => item)
            .Where(item => variantIds.Contains(item.VariantId))
            .ToDictionaryAsync(item => item.VariantId, ct);

        var lineItems = new List<PricingLineItem>();
        decimal subtotal = 0m;

        foreach (var req in reqItems)
        {
            if (!variants.TryGetValue(req.VariantId, out var variant))
                throw new InvalidOperationException($"Variant {req.VariantId} is unavailable.");

            var unitPrice = variant.PricePhp;
            if (activeFlashItems.TryGetValue(variant.Id, out var flash) &&
                (!flash.StockCap.HasValue || flash.SoldCount + req.Quantity <= flash.StockCap.Value))
            {
                unitPrice = Math.Min(unitPrice, flash.SalePricePhp);
            }

            var lineTotal = unitPrice * req.Quantity;
            subtotal += lineTotal;

            lineItems.Add(new PricingLineItem(
                variant.Id,
                variant.Product.Name,
                variant.Title,
                variant.Sku,
                req.Quantity,
                unitPrice,
                lineTotal
            ));
        }

        decimal discount = 0m;
        string? appliedCoupon = null;

        if (!string.IsNullOrWhiteSpace(couponCode))
        {
            var normalizedCode = couponCode.Trim().ToUpperInvariant();
            var coupon = await _db.Coupons.FirstOrDefaultAsync(
                c => c.Code == normalizedCode && c.IsActive, ct);

            if (coupon != null &&
                (!coupon.StartsAt.HasValue || coupon.StartsAt <= now) &&
                (!coupon.EndsAt.HasValue || coupon.EndsAt >= now) &&
                (!coupon.MaxUses.HasValue || coupon.UsedCount < coupon.MaxUses.Value) &&
                subtotal >= coupon.MinSpendPhp)
            {
                discount = coupon.DiscountType == "Percentage"
                    ? Math.Round(subtotal * (coupon.DiscountValue / 100m), 2)
                    : Math.Min(subtotal, coupon.DiscountValue);
                appliedCoupon = coupon.Code;
            }
        }

        var freeThreshold = await GetDecimalSettingAsync("Shipping.FreeThresholdPhp", 5000m, ct);
        decimal shippingFee = courierMethod switch
        {
            "StorePickup" => 0m,
            "SameDayMetroManila" => 180m,
            _ => (subtotal - discount) >= freeThreshold ? 0m : 120m
        };

        var netAfterDiscount = Math.Max(0m, subtotal - discount);
        var vatInclusive = Math.Round(netAfterDiscount * 12m / 112m, 2);
        var total = netAfterDiscount + shippingFee;

        return new PricingCalculationResult(
            lineItems,
            subtotal,
            discount,
            shippingFee,
            vatInclusive,
            total,
            appliedCoupon
        );
    }

    private async Task<decimal> GetDecimalSettingAsync(string key, decimal fallback, CancellationToken ct)
    {
        var setting = await _db.StoreSettings.FirstOrDefaultAsync(s => s.Key == key, ct);
        if (setting == null) return fallback;
        try
        {
            using var doc = JsonDocument.Parse(setting.ValueJson);
            if (doc.RootElement.TryGetProperty("amount", out var el) && el.TryGetDecimal(out var val))
                return val;
        }
        catch { /* fallback */ }
        return fallback;
    }
}

