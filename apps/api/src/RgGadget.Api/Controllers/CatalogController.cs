using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers;

[ApiController]
[Route("api/v1/catalog")]
public class CatalogController : ControllerBase
{
    private readonly RgGadgetDbContext _db;

    public CatalogController(RgGadgetDbContext db) => _db = db;

    [HttpGet("products")]
    public async Task<ActionResult<object>> GetProducts(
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

        if (minPrice.HasValue)
            products = products.Where(p => p.Variants.Any(v => v.PricePhp >= minPrice.Value)).ToList();
        if (maxPrice.HasValue)
            products = products.Where(p => p.Variants.Any(v => v.PricePhp <= maxPrice.Value)).ToList();

        products = sort switch
        {
            "price_asc" => products.OrderBy(p => p.Variants.Min(v => v.PricePhp)).ToList(),
            "price_desc" => products.OrderByDescending(p => p.Variants.Min(v => v.PricePhp)).ToList(),
            _ => products.OrderByDescending(p => p.CreatedAt).ToList()
        };

        return Ok(products.Select(p => new
        {
            p.Id,
            p.Name,
            p.Slug,
            p.Tagline,
            p.Condition,
            p.IsPreOrder,
            p.IsDjiDrone,
            Category = new { p.Category.Name, p.Category.Slug, p.Category.ZoneTheme },
            Brand = new { p.Brand.Name, p.Brand.Slug },
            Variants = p.Variants.Select(v => new
            {
                v.Id, v.Sku, v.Title, v.ColorName, v.ColorHex, v.BackdropHex,
                v.Storage, v.Ram, v.PricePhp, v.CompareAtPhp, v.IsDefault
            })
        }));
    }

    [HttpGet("announcements")]
    public async Task<ActionResult<IEnumerable<Announcement>>> GetAnnouncements(CancellationToken ct)
        => Ok(await _db.Announcements.Where(a => a.IsActive).OrderBy(a => a.SortOrder).ToListAsync(ct));

    [EnableRateLimiting("sensitive")]
    [HttpPost("spin-wheel/draw")]
    public async Task<ActionResult<object>> DrawSpinWheel([FromHeader(Name = "X-Session-Key")] string? sessionKey, CancellationToken ct)
    {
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
                return Ok(new { previous.Id, previous.Label, previous.CouponCode, previous.OddsDisplay, previous.Terms });
        }

        var prizes = await _db.SpinWheelPrizes.Where(p => p.IsActive).ToListAsync(ct);
        if (prizes.Count == 0) return BadRequest(new { message = "Spin wheel is not active." });

        var totalWeight = prizes.Sum(p => p.Weight);
        var roll = Random.Shared.Next(0, totalWeight);
        int cumulative = 0;
        var chosen = prizes.First();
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
            SessionKey = sessionKey ?? Guid.NewGuid().ToString("N"),
            PrizeId = chosen.Id
        });
        await _db.SaveChangesAsync(ct);

        return Ok(new { chosen.Id, chosen.Label, chosen.CouponCode, chosen.OddsDisplay, chosen.Terms });
    }
}

