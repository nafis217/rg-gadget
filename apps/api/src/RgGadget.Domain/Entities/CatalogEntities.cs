namespace RgGadget.Domain.Entities;

public class Category
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? ParentId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string ZoneTheme { get; set; } = "default"; // default, apple, dji, fitness
    public string? ImageUrl { get; set; }
    public decimal? FromPricePhp { get; set; }
    public int SortOrder { get; set; }
    public bool IsVisible { get; set; } = true;
}

public class Brand
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? LogoUrl { get; set; }
    public bool IsFeatured { get; set; }
}

public class Product
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public Guid BrandId { get; set; }
    public Brand Brand { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Tagline { get; set; }
    public string? Description { get; set; }
    public string? WhatsInTheBoxJson { get; set; }
    public string Condition { get; set; } = "BrandNew"; // BrandNew, OpenBox, PreOwned
    public bool IsPreOrder { get; set; }
    public string? PreOrderEta { get; set; }
    public bool IsDjiDrone { get; set; }
    public string PublishStatus { get; set; } = "Published"; // Draft, Scheduled, Published, Archived
    public DateTimeOffset? PublishedAt { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<ProductVariant> Variants { get; set; } = new List<ProductVariant>();
    public ICollection<ProductImage> Images { get; set; } = new List<ProductImage>();
    public ICollection<ProductSpec> Specs { get; set; } = new List<ProductSpec>();
}

public class ProductVariant
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string Sku { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? ColorName { get; set; }
    public string? ColorHex { get; set; }
    public string? BackdropHex { get; set; } // Admin-editable backdrop glow tint
    public string? Storage { get; set; }
    public string? Ram { get; set; }
    public decimal PricePhp { get; set; }
    public decimal? CompareAtPhp { get; set; }
    public decimal? CostPhp { get; set; }
    public int WeightGrams { get; set; } = 500;
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;
}

public class ProductImage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public Guid? VariantId { get; set; }
    public string Url { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Image";
    public string? AltText { get; set; }
    public int SortOrder { get; set; }
}

public class ProductSpec
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public string SpecGroup { get; set; } = string.Empty;
    public string SpecKey { get; set; } = string.Empty;
    public string SpecValue { get; set; } = string.Empty;
    public int SortOrder { get; set; }
}

