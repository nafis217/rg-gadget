using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Api.Controllers.Admin;
using RgGadget.Application.DTOs;
using RgGadget.Domain;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Services;

namespace RgGadget.Api.Controllers;

/// <summary>Public, read-only configuration the storefront needs to render.</summary>
[ApiController]
[Route("api/v1/storefront")]
public class StorefrontController : ControllerBase
{
    private readonly RgGadgetDbContext _db;
    private readonly PaymentOptions _payments;

    public StorefrontController(RgGadgetDbContext db, PaymentOptions payments)
    {
        _db = db;
        _payments = payments;
    }

    [HttpGet("config")]
    public async Task<ActionResult<object>> GetConfig(CancellationToken ct)
    {
        var rows = await _db.StoreSettings
            .Where(s => StoreSettingKeys.BusinessKeys.Contains(s.Key))
            .ToDictionaryAsync(s => s.Key, s => s.ValueJson, ct);
        string Text(string key) => StoreSettingsReader.ReadValue(rows.GetValueOrDefault(key)) ?? "";

        var sections = await _db.StorefrontSections.OrderBy(s => s.SortOrder)
            .Select(s => new { key = s.SectionKey, s.Title, visible = s.IsVisible }).ToListAsync(ct);
        var theme = await _db.ThemeConfigs.Where(t => t.Status == "Published")
            .OrderByDescending(t => t.Version).FirstOrDefaultAsync(ct);

        return Ok(new
        {
            business = new
            {
                legalName = Text(StoreSettingKeys.LegalName),
                dtiNumber = Text(StoreSettingKeys.DtiNumber),
                storeAddress = Text(StoreSettingKeys.StoreAddress),
                phone = Text(StoreSettingKeys.Phone),
                email = Text(StoreSettingKeys.Email),
                warrantyTerms = Text(StoreSettingKeys.WarrantyTerms),
            },
            onlinePaymentsEnabled = _payments.OnlineEnabled,
            bankTransferInstructions = Text(StoreSettingKeys.BankTransferInstructions),
            codMaxPhp = await StoreSettingsReader.GetAmountAsync(_db, StoreSettingKeys.CodMaxPhp, 25000m, ct),
            freeShippingThresholdPhp = await StoreSettingsReader.GetAmountAsync(_db, StoreSettingKeys.FreeShippingThresholdPhp, 5000m, ct),
            spinWheelEnabled = await StoreSettingsReader.GetEnabledAsync(_db, StoreSettingKeys.SpinWheelEnabled, false, ct),
            recentOrderToastEnabled = await StoreSettingsReader.GetEnabledAsync(_db, StoreSettingKeys.RecentOrderToastEnabled, false, ct),
            sections,
            announcements = await _db.Announcements.Where(a => a.IsActive).OrderBy(a => a.SortOrder)
                .Select(a => a.Text).ToListAsync(ct),
            theme = theme == null ? null : new
            {
                theme.PresetKey,
                violet = AdminMarketingController.ReadViolet(theme.TokensJson),
                theme.AnimationIntensity
            }
        });
    }

    /// <summary>
    /// Anonymised recent purchases for the social-proof toast: product and city only, never names,
    /// emails or exact times. Real orders only; empty when the toast is disabled.
    /// </summary>
    [HttpGet("recent-orders")]
    public async Task<ActionResult<object>> GetRecentOrders(CancellationToken ct)
    {
        if (!await StoreSettingsReader.GetEnabledAsync(_db, StoreSettingKeys.RecentOrderToastEnabled, false, ct))
            return Ok(Array.Empty<object>());

        var since = DateTimeOffset.UtcNow.AddHours(-48);
        var paidStatuses = new[] { OrderStatuses.Paid, OrderStatuses.Packing, OrderStatuses.Shipped, OrderStatuses.Delivered };
        var recent = await _db.Orders
            .Where(o => o.CreatedAt >= since && paidStatuses.Contains(o.Status))
            .OrderByDescending(o => o.CreatedAt).Take(5)
            .Select(o => new { o.ShippingAddressJson, o.CreatedAt, Product = o.Items.Select(i => i.ProductName).FirstOrDefault() })
            .ToListAsync(ct);

        var now = DateTimeOffset.UtcNow;
        return Ok(recent.Where(r => r.Product != null).Select(r => new
        {
            product = r.Product,
            city = CityOf(r.ShippingAddressJson),
            // Rounded to the hour so a toast cannot be matched to an individual order.
            hoursAgo = Math.Max(1, (int)Math.Round((now - r.CreatedAt).TotalHours))
        }));
    }

    private static string? CityOf(string addressJson)
    {
        try { return JsonSerializer.Deserialize<PsgcAddressDto>(addressJson)?.CityMunName; }
        catch (JsonException) { return null; }
    }
}
