namespace RgGadget.Domain.Entities;

public class Coupon
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string DiscountType { get; set; } = "Percentage"; // Percentage, FixedPhp
    public decimal DiscountValue { get; set; }
    public decimal MinSpendPhp { get; set; }
    public int? MaxUses { get; set; }
    public int UsedCount { get; set; }
    public DateTimeOffset? StartsAt { get; set; }
    public DateTimeOffset? EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
}

public class FlashSale
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
    public ICollection<FlashSaleItem> Items { get; set; } = new List<FlashSaleItem>();
}

public class FlashSaleItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FlashSaleId { get; set; }
    public Guid VariantId { get; set; }
    public decimal SalePricePhp { get; set; }
    public int? StockCap { get; set; }
    public int SoldCount { get; set; }
}

public class Popup
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string PopupType { get; set; } = "Welcome";
    public string Title { get; set; } = string.Empty;
    public string? Body { get; set; }
    public string? ImageUrl { get; set; }
    public string? CtaText { get; set; }
    public string? CtaUrl { get; set; }
    public string TriggerType { get; set; } = "Delay8sOrScroll40";
    public string? PagesJson { get; set; }
    public DateTimeOffset? StartsAt { get; set; }
    public DateTimeOffset? EndsAt { get; set; }
    public int CooldownDays { get; set; } = 7;
    public bool IsEnabled { get; set; }
}

public class Announcement
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Text { get; set; } = string.Empty;
    public string? LinkUrl { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class NewsletterSubscriber
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Email { get; set; } = string.Empty;
    public bool ConsentGiven { get; set; } = true;
    public DateTimeOffset SubscribedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class SpinWheelPrize
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Label { get; set; } = string.Empty;
    public string? CouponCode { get; set; }
    public int Weight { get; set; }
    public string OddsDisplay { get; set; } = string.Empty;
    public string? Terms { get; set; }
    public bool IsActive { get; set; } = true;
}

public class SpinWheelLog
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string SessionKey { get; set; } = string.Empty;
    public Guid PrizeId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Review
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public Guid? UserId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string? Title { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsVerifiedPurchase { get; set; }
    public string ModerationStatus { get; set; } = "Pending";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class TradeInRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string CustomerMobile { get; set; } = string.Empty;
    public string DeviceModel { get; set; } = string.Empty;
    public string? Storage { get; set; }
    public string ConditionNotes { get; set; } = string.Empty;
    public decimal? EstimatedPhp { get; set; }
    public string Status { get; set; } = "Submitted";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class WarrantyClaim
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string OrderNumber { get; set; } = string.Empty;
    public string? SerialOrImei { get; set; }
    public string CustomerEmail { get; set; } = string.Empty;
    public string CustomerMobile { get; set; } = string.Empty;
    public string IssueSummary { get; set; } = string.Empty;
    public string Status { get; set; } = "Open";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class BackInStockSubscription
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid VariantId { get; set; }
    public string Email { get; set; } = string.Empty;
    public bool IsPreOrder { get; set; }
    public DateTimeOffset? NotifiedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class StorefrontSection
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string SectionKey { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public bool IsVisible { get; set; } = true;
    public string? ConfigJson { get; set; }
}

public class HeroOrbitItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public string Headline { get; set; } = string.Empty;
    public string InstallmentLine { get; set; } = string.Empty;
    public string AccentToken { get; set; } = "--violet";
    public int SortOrder { get; set; }
    public bool IsFeaturedCenter { get; set; }
}

public class ThemeConfig
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string? PresetKey { get; set; }
    public int Version { get; set; } = 1;
    public string Status { get; set; } = "Draft";
    public string TokensJson { get; set; } = "{}";
    public string FontsJson { get; set; } = "{}";
    public string RadiusJson { get; set; } = "{}";
    public string AnimationIntensity { get; set; } = "Full";
    public string? ContrastWarnings { get; set; }
    public DateTimeOffset? PublishedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class StoreSetting
{
    public string Key { get; set; } = string.Empty;
    public string GroupName { get; set; } = "Business";
    public string ValueJson { get; set; } = "{}";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

