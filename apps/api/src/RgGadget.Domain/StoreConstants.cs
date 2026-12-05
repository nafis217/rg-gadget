namespace RgGadget.Domain;

/// <summary>Keys of rows in the StoreSettings table. Values are JSON documents.</summary>
public static class StoreSettingKeys
{
    // {"value":"..."}
    public const string LegalName = "Business.LegalName";
    public const string DtiNumber = "Business.DtiNumber";
    public const string StoreAddress = "Business.StoreAddress";
    public const string Phone = "Business.Phone";
    public const string Email = "Business.Email";
    public const string WarrantyTerms = "Business.WarrantyTerms";
    public const string BankTransferInstructions = "Payments.BankTransferInstructions";

    // {"amount":12345}
    public const string CodMaxPhp = "Payments.CodMaxPhp";
    public const string FreeShippingThresholdPhp = "Shipping.FreeThresholdPhp";

    // {"enabled":true}
    public const string SpinWheelEnabled = "Marketing.SpinWheelEnabled";
    public const string RecentOrderToastEnabled = "Marketing.RecentOrderToastEnabled";

    public static readonly string[] BusinessKeys = [LegalName, DtiNumber, StoreAddress, Phone, Email, WarrantyTerms, BankTransferInstructions];
}

public static class OrderStatuses
{
    public const string Pending = "Pending";
    public const string Paid = "Paid";
    public const string Packing = "Packing";
    public const string Shipped = "Shipped";
    public const string Delivered = "Delivered";
    public const string Cancelled = "Cancelled";
    public const string Returned = "Returned";

    public static readonly string[] All = [Pending, Paid, Packing, Shipped, Delivered, Cancelled, Returned];
}

public static class PublishStatuses
{
    public static readonly string[] All = ["Draft", "Scheduled", "Published", "Archived"];
}

public static class ProductConditions
{
    public static readonly string[] All = ["BrandNew", "OpenBox", "PreOwned"];
}

/// <summary>Homepage sections the storefront knows how to render, in default order.</summary>
public static class StorefrontSectionKeys
{
    public static readonly (string Key, string Title)[] Defaults =
    [
        ("hero_orbit", "Orbit Hero"),
        ("category_bento", "Category Bento Grid"),
        ("trust_strip", "Trust Strip"),
        ("flash_deals", "Flash Deals"),
        ("new_arrivals", "New Arrivals & Pre-Orders"),
        ("dji_story", "DJI Cinematic Scroll Story"),
        ("fitness_zone", "Fitness Zone"),
        ("gadget_quiz", "Find My Gadget Quiz"),
        ("reviews_faq", "Compare, Trade-In, Reviews & FAQ"),
    ];
}

/// <summary>
/// Whether online payment channels (GCash, Maya, cards, ...) are offered. Off outside Development unless
/// Payments:OnlineEnabled=true, because the gateways are sandbox adapters until real integrations are added.
/// </summary>
public sealed record PaymentOptions(bool OnlineEnabled)
{
    public static readonly string[] OfflineChannels = ["COD", "BankTransfer"];
}
