using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Api.Validation;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers.Admin;

[Route("api/v1/admin")]
[Authorize(Policy = "ManageCatalog")]
public class AdminCatalogController : AdminControllerBase
{
    public AdminCatalogController(RgGadgetDbContext db, IAuditService audit) : base(db, audit) { }

    [HttpGet("catalog/lookups")]
    public async Task<ActionResult<object>> Lookups(CancellationToken ct) => Ok(new
    {
        categories = await Db.Categories.OrderBy(c => c.SortOrder).Select(c => new { c.Slug, c.Name }).ToListAsync(ct),
        brands = await Db.Brands.OrderBy(b => b.Name).Select(b => new { b.Slug, b.Name }).ToListAsync(ct),
        conditions = ProductConditions.All,
        publishStatuses = PublishStatuses.All
    });

    [HttpGet("products")]
    public async Task<ActionResult<object>> List(CancellationToken ct)
    {
        var products = await Db.Products
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new
            {
                p.Id, p.Name, p.Slug, p.Tagline, p.Description, p.Condition, p.PublishStatus, p.IsPreOrder, p.PreOrderEta,
                Category = p.Category.Slug, Brand = p.Brand.Slug,
                Variants = p.Variants.OrderByDescending(v => v.IsDefault).ThenBy(v => v.Sku).Select(v => new
                {
                    v.Id, v.Sku, v.Title, v.ColorName, v.ColorHex, v.BackdropHex, v.PricePhp, v.CompareAtPhp, v.IsActive,
                    Stock = Db.InventoryItems.Where(i => i.VariantId == v.Id).Sum(i => (int?)(i.QuantityOnHand - i.QuantityReserved)) ?? 0
                })
            })
            .ToListAsync(ct);
        return Ok(products);
    }

    [HttpPost("products")]
    public async Task<IActionResult> Create([FromBody] CreateProductDto dto, CancellationToken ct)
    {
        if (!Input.IsText(dto.Name, 160)) return Invalid("Product name is required (max 160 characters).");
        if (!Input.IsOptionalText(dto.Tagline, 200) || !Input.IsOptionalText(dto.Description, 4000))
            return Invalid("Tagline (200) or description (4000) is too long.");
        if (!ProductConditions.All.Contains(dto.Condition)) return Invalid("Unknown condition.");
        if (!PublishStatuses.All.Contains(dto.PublishStatus)) return Invalid("Unknown publish status.");
        var variantError = ValidateVariant(dto.Variant);
        if (variantError != null) return Invalid(variantError);
        if (dto.Variant.InitialStock is < 0 or > 100_000) return Invalid("Initial stock must be between 0 and 100,000.");

        var category = await Db.Categories.FirstOrDefaultAsync(c => c.Slug == dto.CategorySlug, ct);
        var brand = await Db.Brands.FirstOrDefaultAsync(b => b.Slug == dto.BrandSlug, ct);
        if (category == null || brand == null) return Invalid("Unknown category or brand.");

        var slug = Slugify(dto.Name);
        if (slug.Length == 0) return Invalid("Product name must contain letters or numbers.");
        if (await Db.Products.AnyAsync(p => p.Slug == slug, ct)) return Conflict(new { message = $"A product with slug '{slug}' already exists." });
        var sku = dto.Variant.Sku.Trim().ToUpperInvariant();
        if (await Db.ProductVariants.AnyAsync(v => v.Sku == sku, ct)) return Conflict(new { message = $"SKU '{sku}' already exists." });

        var location = await Db.InventoryLocations.Where(l => l.IsActive).OrderBy(l => l.Code).FirstOrDefaultAsync(ct);
        if (location == null) return Invalid("Create an inventory location first.");

        var product = new Product
        {
            CategoryId = category.Id, BrandId = brand.Id, Name = dto.Name.Trim(), Slug = slug,
            Tagline = dto.Tagline?.Trim(), Description = dto.Description?.Trim(), Condition = dto.Condition,
            PublishStatus = dto.PublishStatus, PublishedAt = dto.PublishStatus == "Published" ? DateTimeOffset.UtcNow : null,
            WhatsInTheBoxJson = JsonSerializer.Serialize(Array.Empty<string>())
        };
        var variant = new ProductVariant
        {
            ProductId = product.Id, Sku = sku, Title = dto.Variant.Title.Trim(), ColorName = dto.Variant.ColorName?.Trim(),
            ColorHex = dto.Variant.ColorHex, BackdropHex = dto.Variant.BackdropHex, PricePhp = dto.Variant.PricePhp,
            CompareAtPhp = dto.Variant.CompareAtPhp, IsDefault = true
        };
        Db.Products.Add(product);
        Db.ProductVariants.Add(variant);
        Db.InventoryItems.Add(new InventoryItem { VariantId = variant.Id, LocationId = location.Id, QuantityOnHand = dto.Variant.InitialStock });
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Product.Created", "Product", product.Id.ToString(), null, new { product.Name, product.Slug, variant.Sku, variant.PricePhp }, ct);
        return Ok(new { product.Id, product.Slug });
    }

    [HttpPatch("products/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateProductDto dto, CancellationToken ct)
    {
        var product = await Db.Products.FindAsync([id], ct);
        if (product == null) return NotFound();
        if (dto.Name != null && !Input.IsText(dto.Name, 160)) return Invalid("Product name must be 1–160 characters.");
        if (!Input.IsOptionalText(dto.Tagline, 200) || !Input.IsOptionalText(dto.Description, 4000) || !Input.IsOptionalText(dto.PreOrderEta, 120))
            return Invalid("A text field is too long.");
        if (dto.PublishStatus != null && !PublishStatuses.All.Contains(dto.PublishStatus)) return Invalid("Unknown publish status.");
        if (dto.Condition != null && !ProductConditions.All.Contains(dto.Condition)) return Invalid("Unknown condition.");

        var before = new { product.Name, product.Tagline, product.PublishStatus, product.Condition, product.IsPreOrder };
        if (dto.Name != null) product.Name = dto.Name.Trim();
        if (dto.Tagline != null) product.Tagline = dto.Tagline.Trim();
        if (dto.Description != null) product.Description = dto.Description.Trim();
        if (dto.Condition != null) product.Condition = dto.Condition;
        if (dto.IsPreOrder.HasValue) product.IsPreOrder = dto.IsPreOrder.Value;
        if (dto.PreOrderEta != null) product.PreOrderEta = dto.PreOrderEta.Trim();
        if (dto.PublishStatus != null)
        {
            if (dto.PublishStatus == "Published" && product.PublishStatus != "Published") product.PublishedAt = DateTimeOffset.UtcNow;
            product.PublishStatus = dto.PublishStatus;
        }
        product.UpdatedAt = DateTimeOffset.UtcNow;
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Product.Updated", "Product", product.Id.ToString(), before,
            new { product.Name, product.Tagline, product.PublishStatus, product.Condition, product.IsPreOrder }, ct);
        return NoContent();
    }

    [HttpPatch("variants/{id:guid}")]
    public async Task<IActionResult> UpdateVariant(Guid id, [FromBody] UpdateVariantDto dto, CancellationToken ct)
    {
        var variant = await Db.ProductVariants.FindAsync([id], ct);
        if (variant == null) return NotFound();
        if (dto.PricePhp is <= 0 or > 10_000_000) return Invalid("Price must be between ₱1 and ₱10,000,000.");
        if (dto.CompareAtPhp is < 0 or > 10_000_000) return Invalid("Compare-at price must be between ₱0 and ₱10,000,000.");
        if (dto.BackdropHex != null && !IsHexColor(dto.BackdropHex)) return Invalid("Backdrop must be a #RRGGBB colour.");
        if (dto.Title != null && !Input.IsText(dto.Title, 120)) return Invalid("Variant title must be 1–120 characters.");

        var before = new { variant.PricePhp, variant.CompareAtPhp, variant.BackdropHex, variant.IsActive, variant.Title };
        if (dto.PricePhp.HasValue) variant.PricePhp = dto.PricePhp.Value;
        if (dto.CompareAtPhp.HasValue) variant.CompareAtPhp = dto.CompareAtPhp.Value == 0 ? null : dto.CompareAtPhp;
        if (dto.BackdropHex != null) variant.BackdropHex = dto.BackdropHex;
        if (dto.IsActive.HasValue) variant.IsActive = dto.IsActive.Value;
        if (dto.Title != null) variant.Title = dto.Title.Trim();
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Variant.Updated", "ProductVariant", variant.Id.ToString(), before,
            new { variant.PricePhp, variant.CompareAtPhp, variant.BackdropHex, variant.IsActive, variant.Title }, ct);
        return NoContent();
    }

    [HttpGet("serials")]
    public async Task<ActionResult<object>> ListSerials([FromQuery] string? q, CancellationToken ct)
    {
        var query = Db.ProductSerials.AsQueryable();
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToUpper();
            query = query.Where(s => s.SerialOrImei.Contains(term));
        }
        var serials = await query.OrderByDescending(s => s.CreatedAt).Take(100)
            .Join(Db.ProductVariants, s => s.VariantId, v => v.Id, (s, v) => new
            {
                s.Id, s.SerialOrImei, s.Status, s.CreatedAt, v.Sku, Product = v.Product.Name
            })
            .ToListAsync(ct);
        return Ok(serials);
    }

    [HttpPost("serials")]
    public async Task<IActionResult> AddSerial([FromBody] AddSerialDto dto, CancellationToken ct)
    {
        var serial = dto.SerialOrImei?.Trim().ToUpperInvariant();
        if (!Input.IsText(serial, 64)) return Invalid("Serial / IMEI is required (max 64 characters).");
        var variant = await Db.ProductVariants.FindAsync([dto.VariantId], ct);
        if (variant == null) return Invalid("Unknown variant.");
        if (await Db.ProductSerials.AnyAsync(s => s.SerialOrImei == serial, ct))
            return Conflict(new { message = "This serial / IMEI is already registered." });
        var location = await Db.InventoryItems.Where(i => i.VariantId == variant.Id).Select(i => (Guid?)i.LocationId).FirstOrDefaultAsync(ct)
            ?? await Db.InventoryLocations.Select(l => l.Id).FirstAsync(ct);

        var entity = new ProductSerial { VariantId = variant.Id, LocationId = location, SerialOrImei = serial! };
        Db.ProductSerials.Add(entity);
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Serial.Registered", "ProductSerial", entity.Id.ToString(), null, new { entity.SerialOrImei, variant.Sku }, ct);
        return Ok(new { entity.Id });
    }

    private static string? ValidateVariant(NewVariantDto v)
    {
        if (!Input.IsText(v.Sku, 64)) return "SKU is required (max 64 characters).";
        if (!Input.IsText(v.Title, 120)) return "Variant title is required (max 120 characters).";
        if (!Input.IsOptionalText(v.ColorName, 60)) return "Colour name is too long.";
        if (v.PricePhp is <= 0 or > 10_000_000) return "Price must be between ₱1 and ₱10,000,000.";
        if (v.CompareAtPhp is < 0 or > 10_000_000) return "Compare-at price must be between ₱0 and ₱10,000,000.";
        if ((v.ColorHex != null && !IsHexColor(v.ColorHex)) || (v.BackdropHex != null && !IsHexColor(v.BackdropHex)))
            return "Colours must be #RRGGBB.";
        return null;
    }
}

public record NewVariantDto(string Sku, string Title, string? ColorName, string? ColorHex, string? BackdropHex,
    decimal PricePhp, decimal? CompareAtPhp, int InitialStock);
public record CreateProductDto(string Name, string CategorySlug, string BrandSlug, string? Tagline, string? Description,
    string Condition, string PublishStatus, NewVariantDto Variant);
public record UpdateProductDto(string? Name, string? Tagline, string? Description, string? Condition, string? PublishStatus,
    bool? IsPreOrder, string? PreOrderEta);
public record UpdateVariantDto(decimal? PricePhp, decimal? CompareAtPhp, string? BackdropHex, bool? IsActive, string? Title);
public record AddSerialDto(Guid VariantId, string SerialOrImei);
