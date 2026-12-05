using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RgGadget.Api.Validation;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Services;

namespace RgGadget.Api.Controllers;

[ApiController]
[Route("api/v1/catalog")]
public class CatalogController : ControllerBase
{
    private readonly RgGadgetDbContext _db;

    public CatalogController(RgGadgetDbContext db) => _db = db;

    /// <summary>Published products in the storefront's shape, with live stock and active flash-sale pricing.</summary>
    [HttpGet("products")]
    public async Task<ActionResult<IEnumerable<StorefrontProductDto>>> GetProducts(
        [FromQuery] string? q,
        [FromQuery] string? brand,
        [FromQuery] string? category,
        [FromQuery] decimal? minPrice,
        [FromQuery] decimal? maxPrice,
        [FromQuery] string? sort,
        CancellationToken ct)
    {
        var query = _db.Products
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Variants)
            .Include(p => p.Specs)
            .AsSplitQuery()
            .Where(p => p.PublishStatus == "Published");

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToLowerInvariant();
            query = query.Where(p => p.Name.ToLower().Contains(term) || (p.Tagline != null && p.Tagline.ToLower().Contains(term)));
        }
        if (!string.IsNullOrWhiteSpace(brand))
            query = query.Where(p => p.Brand.Slug == brand);
        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(p => p.Category.Slug == category);

        var products = await query.ToListAsync(ct);
        var variantIds = products.SelectMany(p => p.Variants).Select(v => v.Id).ToList();

        var stock = await _db.InventoryItems
            .Where(i => variantIds.Contains(i.VariantId))
            .GroupBy(i => i.VariantId)
            .Select(g => new { VariantId = g.Key, Available = g.Sum(i => i.QuantityOnHand - i.QuantityReserved) })
            .ToDictionaryAsync(x => x.VariantId, x => Math.Max(0, x.Available), ct);

        var now = DateTimeOffset.UtcNow;
        var flash = await _db.FlashSaleItems
            .Where(i => variantIds.Contains(i.VariantId))
            .Join(_db.FlashSales.Where(f => f.IsActive && f.StartsAt <= now && f.EndsAt >= now),
                i => i.FlashSaleId, f => f.Id, (i, f) => new { Item = i, f.EndsAt })
            .ToListAsync(ct);
        var flashByVariant = flash
            .Where(x => !x.Item.StockCap.HasValue || x.Item.SoldCount < x.Item.StockCap.Value)
            .GroupBy(x => x.Item.VariantId)
            .ToDictionary(g => g.Key, g =>
            {
                var best = g.OrderBy(x => x.Item.SalePricePhp).First();
                return (best.Item, best.EndsAt);
            });

        var result = products
            .Select(p => ToDto(p, stock, flashByVariant))
            .Where(p => p.Variants.Count > 0)
            .ToList();

        if (minPrice.HasValue) result = result.Where(p => p.Variants.Any(v => v.PricePhp >= minPrice.Value)).ToList();
        if (maxPrice.HasValue) result = result.Where(p => p.Variants.Any(v => v.PricePhp <= maxPrice.Value)).ToList();

        var createdAt = products.ToDictionary(p => p.Id, p => p.CreatedAt);
        result = sort switch
        {
            "price_asc" => result.OrderBy(p => p.Variants.Min(v => v.PricePhp)).ToList(),
            "price_desc" => result.OrderByDescending(p => p.Variants.Min(v => v.PricePhp)).ToList(),
            _ => result.OrderByDescending(p => createdAt[p.Id]).ToList()
        };
        return Ok(result);
    }

    [HttpGet("announcements")]
    public async Task<ActionResult<object>> GetAnnouncements(CancellationToken ct)
        => Ok(await _db.Announcements.Where(a => a.IsActive).OrderBy(a => a.SortOrder)
            .Select(a => new { a.Text, a.LinkUrl }).ToListAsync(ct));

    /// <summary>Prize list with transparent odds, for the spin-wheel pop-up. Empty when the wheel is off.</summary>
    [HttpGet("spin-wheel/prizes")]
    public async Task<ActionResult<object>> GetSpinWheelPrizes(CancellationToken ct)
    {
        if (!await StoreSettingsReader.GetEnabledAsync(_db, StoreSettingKeys.SpinWheelEnabled, false, ct))
            return Ok(Array.Empty<object>());
        return Ok(await _db.SpinWheelPrizes.Where(p => p.IsActive)
            .Select(p => new { p.Label, p.OddsDisplay, p.Terms }).ToListAsync(ct));
    }

    [EnableRateLimiting("sensitive")]
    [HttpPost("spin-wheel/draw")]
    public async Task<ActionResult<object>> DrawSpinWheel([FromHeader(Name = "X-Session-Key")] string? sessionKey, CancellationToken ct)
    {
        if (!await StoreSettingsReader.GetEnabledAsync(_db, StoreSettingKeys.SpinWheelEnabled, false, ct))
            return BadRequest(new { message = "Spin wheel is not active." });

        // One draw per session: re-spinning returns the original prize instead of a fresh roll,
        // so the best coupon cannot be farmed by calling the endpoint in a loop.
        if (!string.IsNullOrWhiteSpace(sessionKey))
        {
            if (sessionKey.Length > 64)
                return BadRequest(new { message = "Invalid session key." });

            var previous = await _db.SpinWheelLogs
                .Where(l => l.SessionKey == sessionKey)
                .Join(_db.SpinWheelPrizes, l => l.PrizeId, p => p.Id, (_, p) => p)
                .FirstOrDefaultAsync(ct);
            if (previous != null)
                return Ok(new { previous.Label, previous.CouponCode, previous.OddsDisplay, previous.Terms });
        }

        var prizes = await _db.SpinWheelPrizes.Where(p => p.IsActive && p.Weight > 0).ToListAsync(ct);
        if (prizes.Count == 0) return BadRequest(new { message = "Spin wheel is not active." });

        var roll = Random.Shared.Next(0, prizes.Sum(p => p.Weight));
        var cumulative = 0;
        var chosen = prizes[^1];
        foreach (var prize in prizes)
        {
            cumulative += prize.Weight;
            if (roll < cumulative)
            {
                chosen = prize;
                break;
            }
        }

        _db.SpinWheelLogs.Add(new SpinWheelLog
        {
            SessionKey = string.IsNullOrWhiteSpace(sessionKey) ? Guid.NewGuid().ToString("N") : sessionKey,
            PrizeId = chosen.Id
        });
        await _db.SaveChangesAsync(ct);

        return Ok(new { chosen.Label, chosen.CouponCode, chosen.OddsDisplay, chosen.Terms });
    }

    /// <summary>Registers an email for a restock / pre-order alert on a variant.</summary>
    [EnableRateLimiting("sensitive")]
    [HttpPost("back-in-stock")]
    public async Task<IActionResult> SubscribeBackInStock([FromBody] BackInStockDto dto, CancellationToken ct)
    {
        var email = dto.Email.Trim();
        if (!Input.IsEmail(email)) return BadRequest(new { message = "A valid email address is required." });

        var variant = await _db.ProductVariants.Include(v => v.Product).FirstOrDefaultAsync(v => v.Id == dto.VariantId && v.IsActive, ct);
        if (variant == null) return BadRequest(new { message = "Unknown product variant." });

        var exists = await _db.BackInStockSubscriptions
            .AnyAsync(b => b.VariantId == variant.Id && b.Email == email && b.NotifiedAt == null, ct);
        if (!exists)
        {
            _db.BackInStockSubscriptions.Add(new BackInStockSubscription
            {
                VariantId = variant.Id, Email = email, IsPreOrder = variant.Product.IsPreOrder
            });
            await _db.SaveChangesAsync(ct);
        }
        return Ok(new { message = "We'll email you when it's ready to ship." });
    }

    private static StorefrontProductDto ToDto(
        Product p,
        IReadOnlyDictionary<Guid, int> stock,
        IReadOnlyDictionary<Guid, (FlashSaleItem Item, DateTimeOffset EndsAt)> flash)
    {
        var variants = p.Variants
            .Where(v => v.IsActive)
            .OrderByDescending(v => v.IsDefault).ThenBy(v => v.PricePhp)
            .Select(v =>
            {
                var hasFlash = flash.TryGetValue(v.Id, out var f);
                var price = hasFlash ? Math.Min(v.PricePhp, f.Item.SalePricePhp) : v.PricePhp;
                // When discounted, show the higher of the list price and the stored compare-at price as "was".
                decimal? compareAt = hasFlash && price < v.PricePhp ? Math.Max(v.PricePhp, v.CompareAtPhp ?? 0) : v.CompareAtPhp;
                return new StorefrontVariantDto(v.Id, v.Sku, v.Title, v.ColorName ?? "", v.ColorHex ?? "#9B9A96",
                    v.BackdropHex ?? "#5B3DF5", v.Storage, v.Ram, price, compareAt, stock.GetValueOrDefault(v.Id));
            })
            .ToList();

        (FlashSaleItem Item, DateTimeOffset EndsAt)? flashLine = p.Variants
            .Where(v => v.IsActive && flash.ContainsKey(v.Id))
            .Select(v => ((FlashSaleItem, DateTimeOffset)?)flash[v.Id])
            .FirstOrDefault();

        return new StorefrontProductDto(
            p.Id, p.Name, p.Slug, p.Tagline ?? "", p.Description ?? "",
            p.Category.Slug, p.Category.Name, p.Category.ZoneTheme, p.Brand.Slug, p.Brand.Name,
            p.Condition, p.IsPreOrder, p.PreOrderEta, p.IsDjiDrone,
            flashLine.HasValue, flashLine?.EndsAt,
            flashLine?.Item.SoldCount, flashLine?.Item.StockCap,
            ParseStringArray(p.WhatsInTheBoxJson),
            p.Specs.OrderBy(s => s.SortOrder).Select(s => new StorefrontSpecDto(s.SpecGroup, s.SpecKey, s.SpecValue)).ToList(),
            variants,
            p.Name);
    }

    private static List<string> ParseStringArray(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch (JsonException) { return []; }
    }
}

public record BackInStockDto(Guid VariantId, string Email);

public record StorefrontVariantDto(Guid Id, string Sku, string Title, string ColorName, string ColorHex, string BackdropHex,
    string? Storage, string? Ram, decimal PricePhp, decimal? CompareAtPhp, int Stock);
public record StorefrontSpecDto(string Group, string Key, string Value);
public record StorefrontProductDto(
    Guid Id, string Name, string Slug, string Tagline, string Description,
    string CategorySlug, string CategoryName, string ZoneTheme, string BrandSlug, string BrandName,
    string Condition, bool IsPreOrder, string? PreOrderEta, bool IsDjiDrone,
    bool IsFlashDeal, DateTimeOffset? FlashEndsAt, int? FlashSold, int? FlashCap,
    List<string> WhatsInTheBox, List<StorefrontSpecDto> Specs, List<StorefrontVariantDto> Variants, string ImageLabel);
