using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Api.Validation;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Services;

namespace RgGadget.Api.Controllers.Admin;

/// <summary>Promotions, storefront layout and theme: everything that changes what shoppers see.</summary>
[Route("api/v1/admin")]
[Authorize(Policy = "ManageMarketing")]
public class AdminMarketingController : AdminControllerBase
{
    private static readonly string[] AnimationIntensities = ["Full", "Reduced", "Minimal"];

    public AdminMarketingController(RgGadgetDbContext db, IAuditService audit) : base(db, audit) { }

    // ---- Feature toggles ------------------------------------------------------------------

    [HttpGet("marketing/toggles")]
    public async Task<ActionResult<MarketingTogglesDto>> GetToggles(CancellationToken ct) => Ok(new MarketingTogglesDto(
        await StoreSettingsReader.GetEnabledAsync(Db, StoreSettingKeys.SpinWheelEnabled, false, ct),
        await StoreSettingsReader.GetEnabledAsync(Db, StoreSettingKeys.RecentOrderToastEnabled, false, ct)));

    [HttpPut("marketing/toggles")]
    public async Task<IActionResult> UpdateToggles([FromBody] MarketingTogglesDto dto, CancellationToken ct)
    {
        await SetEnabledAsync(StoreSettingKeys.SpinWheelEnabled, dto.SpinWheelEnabled, ct);
        await SetEnabledAsync(StoreSettingKeys.RecentOrderToastEnabled, dto.RecentOrderToastEnabled, ct);
        await Db.SaveChangesAsync(ct);
        await AuditAsync("Marketing.TogglesUpdated", "StoreSetting", "marketing", null, dto, ct);
        return NoContent();
    }

    // ---- Coupons ---------------------------------------------------------------------------

    [HttpGet("marketing/coupons")]
    public async Task<ActionResult<object>> ListCoupons(CancellationToken ct) =>
        Ok(await Db.Coupons.OrderBy(c => c.Code)
            .Select(c => new { c.Id, c.Code, c.DiscountType, c.DiscountValue, c.MinSpendPhp, c.MaxUses, c.UsedCount, c.StartsAt, c.EndsAt, c.IsActive })
            .ToListAsync(ct));

    [HttpPost("marketing/coupons")]
    public async Task<IActionResult> CreateCoupon([FromBody] CreateCouponDto dto, CancellationToken ct)
    {
        var code = dto.Code?.Trim().ToUpperInvariant() ?? "";
        if (code.Length is < 3 or > 32 || !code.All(c => char.IsAsciiLetterOrDigit(c) || c == '-'))
            return Invalid("Code must be 3–32 letters, digits or dashes.");
        if (dto.DiscountType is not ("Percentage" or "FixedPhp")) return Invalid("DiscountType must be Percentage or FixedPhp.");
        if (dto.DiscountValue <= 0 || (dto.DiscountType == "Percentage" && dto.DiscountValue > 100) || dto.DiscountValue > 1_000_000)
            return Invalid("Discount must be positive (and at most 100 for a percentage).");
        if (dto.MinSpendPhp < 0) return Invalid("Minimum spend cannot be negative.");
        if (dto.MaxUses is <= 0) return Invalid("Max uses must be positive when set.");
        if (dto.StartsAt.HasValue && dto.EndsAt.HasValue && dto.EndsAt <= dto.StartsAt) return Invalid("End must be after start.");
        if (await Db.Coupons.AnyAsync(c => c.Code == code, ct)) return Conflict(new { message = $"Coupon {code} already exists." });

        var coupon = new Coupon
        {
            Code = code, DiscountType = dto.DiscountType, DiscountValue = dto.DiscountValue, MinSpendPhp = dto.MinSpendPhp,
            MaxUses = dto.MaxUses, StartsAt = dto.StartsAt, EndsAt = dto.EndsAt, IsActive = true
        };
        Db.Coupons.Add(coupon);
        await Db.SaveChangesAsync(ct);
        await AuditAsync("Coupon.Created", "Coupon", coupon.Id.ToString(), null, dto with { Code = code }, ct);
        return Ok(new { coupon.Id, coupon.Code });
    }

    [HttpPatch("marketing/coupons/{id:guid}")]
    public async Task<IActionResult> SetCouponActive(Guid id, [FromBody] SetActiveDto dto, CancellationToken ct)
    {
        var coupon = await Db.Coupons.FindAsync([id], ct);
        if (coupon == null) return NotFound();
        coupon.IsActive = dto.IsActive;
        await Db.SaveChangesAsync(ct);
        await AuditAsync("Coupon.ActiveChanged", "Coupon", coupon.Id.ToString(), null, new { coupon.Code, dto.IsActive }, ct);
        return NoContent();
    }

    // ---- Storefront sections ----------------------------------------------------------------

    [HttpGet("storefront/sections")]
    public async Task<ActionResult<object>> GetSections(CancellationToken ct) =>
        Ok(await Db.StorefrontSections.OrderBy(s => s.SortOrder)
            .Select(s => new StorefrontSectionDto(s.SectionKey, s.Title, s.IsVisible)).ToListAsync(ct));

    /// <summary>Replaces section order and visibility. Must list every known section exactly once.</summary>
    [HttpPut("storefront/sections")]
    public async Task<IActionResult> SaveSections([FromBody] List<StorefrontSectionDto> sections, CancellationToken ct)
    {
        var existing = await Db.StorefrontSections.ToDictionaryAsync(s => s.SectionKey, ct);
        if (sections.Count != existing.Count || sections.Select(s => s.Key).Distinct().Count() != sections.Count
            || sections.Any(s => !existing.ContainsKey(s.Key)))
            return Invalid("Send every storefront section exactly once.");

        var before = existing.Values.OrderBy(s => s.SortOrder).Select(s => new { s.SectionKey, s.IsVisible }).ToList();
        for (var i = 0; i < sections.Count; i++)
        {
            var row = existing[sections[i].Key];
            row.SortOrder = i + 1;
            row.IsVisible = sections[i].Visible;
        }
        await Db.SaveChangesAsync(ct);
        await AuditAsync("Storefront.SectionsSaved", "StorefrontSection", "*", before, sections, ct);
        return NoContent();
    }

    // ---- Theme ------------------------------------------------------------------------------

    [HttpGet("theme")]
    public async Task<ActionResult<object>> GetTheme(CancellationToken ct)
    {
        var versions = await Db.ThemeConfigs.OrderByDescending(t => t.Version).Take(10).ToListAsync(ct);
        return Ok(versions.Select(t => new
        {
            t.Id, t.Name, t.PresetKey, t.Version, t.Status, t.AnimationIntensity, t.PublishedAt,
            Violet = ReadViolet(t.TokensJson)
        }));
    }

    [HttpPost("theme/publish")]
    public async Task<IActionResult> PublishTheme([FromBody] PublishThemeDto dto, CancellationToken ct)
    {
        if (!Input.IsText(dto.Name, 80) || !Input.IsOptionalText(dto.PresetKey, 40)) return Invalid("Theme name is required (max 80).");
        if (!IsHexColor(dto.Violet)) return Invalid("Accent colour must be #RRGGBB.");
        if (!AnimationIntensities.Contains(dto.AnimationIntensity)) return Invalid("Unknown animation intensity.");

        var theme = await PublishAsync(dto.Name.Trim(), dto.PresetKey, dto.Violet, dto.AnimationIntensity, ct);
        await AuditAsync("Theme.Published", "ThemeConfig", theme.Id.ToString(), null, new { theme.Version, dto.Violet, dto.AnimationIntensity }, ct);
        return Ok(new { theme.Id, theme.Version });
    }

    /// <summary>Re-publishes the version before the current one as a new version.</summary>
    [HttpPost("theme/rollback")]
    public async Task<IActionResult> RollbackTheme(CancellationToken ct)
    {
        var versions = await Db.ThemeConfigs.OrderByDescending(t => t.Version).Take(2).ToListAsync(ct);
        if (versions.Count < 2) return Invalid("There is no earlier theme version to roll back to.");
        var previous = versions[1];

        var theme = await PublishAsync(previous.Name, previous.PresetKey, ReadViolet(previous.TokensJson), previous.AnimationIntensity, ct);
        await AuditAsync("Theme.RolledBack", "ThemeConfig", theme.Id.ToString(), new { from = versions[0].Version }, new { to = previous.Version }, ct);
        return Ok(new { theme.Id, theme.Version });
    }

    private async Task<ThemeConfig> PublishAsync(string name, string? presetKey, string violet, string intensity, CancellationToken ct)
    {
        var current = await Db.ThemeConfigs.Where(t => t.Status == "Published").ToListAsync(ct);
        foreach (var t in current) t.Status = "Archived";
        var nextVersion = (await Db.ThemeConfigs.MaxAsync(t => (int?)t.Version, ct) ?? 0) + 1;

        var theme = new ThemeConfig
        {
            Name = name, PresetKey = presetKey, Version = nextVersion, Status = "Published",
            TokensJson = JsonSerializer.Serialize(new { violet }), AnimationIntensity = intensity, PublishedAt = DateTimeOffset.UtcNow
        };
        Db.ThemeConfigs.Add(theme);
        await Db.SaveChangesAsync(ct);
        return theme;
    }

    internal static string ReadViolet(string tokensJson)
    {
        try
        {
            using var doc = JsonDocument.Parse(tokensJson);
            if (doc.RootElement.TryGetProperty("violet", out var el) && el.GetString() is { } v && IsHexColor(v)) return v;
        }
        catch (JsonException) { }
        return "#5B3DF5";
    }

    private async Task SetEnabledAsync(string key, bool enabled, CancellationToken ct)
    {
        var setting = await Db.StoreSettings.FindAsync([key], ct);
        if (setting == null)
        {
            Db.StoreSettings.Add(new StoreSetting { Key = key, GroupName = "Marketing", ValueJson = StoreSettingsReader.EnabledJson(enabled) });
            return;
        }
        setting.ValueJson = StoreSettingsReader.EnabledJson(enabled);
        setting.UpdatedAt = DateTimeOffset.UtcNow;
    }
}

public record MarketingTogglesDto(bool SpinWheelEnabled, bool RecentOrderToastEnabled);
public record CreateCouponDto(string Code, string DiscountType, decimal DiscountValue, decimal MinSpendPhp, int? MaxUses,
    DateTimeOffset? StartsAt, DateTimeOffset? EndsAt);
public record SetActiveDto(bool IsActive);
public record StorefrontSectionDto(string Key, string Title, bool Visible);
public record PublishThemeDto(string Name, string? PresetKey, string Violet, string AnimationIntensity);
