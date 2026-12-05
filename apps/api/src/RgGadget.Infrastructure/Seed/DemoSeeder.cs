using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Security;

namespace RgGadget.Infrastructure.Seed;

/// <summary>
/// Seeds the database on first run.
/// <list type="bullet">
/// <item><b>Essentials</b> (always): roles, categories, brands, the main location, store settings,
/// storefront sections, the default theme and spin-wheel prizes. Unknown business details are
/// seeded as [PLACEHOLDER - SET IN ADMIN].</item>
/// <item><b>Demo catalog</b> (opt-in): clearly-labelled demo products, stock, a coupon, a flash sale
/// and announcements, for local development and evaluation.</item>
/// </list>
/// </summary>
public static class DemoSeeder
{
    /// <summary>Well-known demo admin password. Only ever seeded in Development.</summary>
    public const string DemoAdminPassword = "OrbitAdmin!2026";
    public const string DemoAdminEmail = "admin@rggadget.ph";

    /// <param name="adminPassword">
    /// Password for the seeded SuperAdmin. When null or empty, no admin account is seeded
    /// (production must supply one explicitly via configuration, never the demo password).
    /// </param>
    /// <param name="seedDemoCatalog">Seed demo products, stock and promotions.</param>
    public static async Task SeedAsync(
        RgGadgetDbContext db,
        string? adminPassword = DemoAdminPassword,
        bool seedDemoCatalog = true,
        CancellationToken ct = default,
        string adminEmail = DemoAdminEmail)
    {
        if (await db.Roles.AnyAsync(ct))
        {
            // Already initialised: still create the first SuperAdmin if none exists yet, so an admin
            // can be added on a later start by setting Seed__AdminPassword.
            await EnsureSuperAdminAsync(db, adminEmail, adminPassword, ct);
            return;
        }

        var roles = new[]
        {
            RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.Inventory,
            RoleNames.OrderStaff, RoleNames.Support, RoleNames.Marketing, RoleNames.Customer
        }.Select(name => new Role { Name = name, Description = $"{name} role" }).ToList();
        db.Roles.AddRange(roles);

        if (!string.IsNullOrEmpty(adminPassword))
        {
            var adminUser = new User
            {
                Email = adminEmail,
                NormalizedEmail = adminEmail.ToUpperInvariant(),
                PasswordHash = PasswordHasher.Hash(adminPassword),
                FullName = "RG SuperAdmin",
                IsAdmin = true
            };
            db.Users.Add(adminUser);
            db.UserRoles.Add(new UserRole { UserId = adminUser.Id, RoleId = roles.First(r => r.Name == RoleNames.SuperAdmin).Id });
        }

        var categories = new Dictionary<string, Category>
        {
            ["apple"] = new() { Name = "iPhone & Apple", Slug = "apple", ZoneTheme = "apple", FromPricePhp = 14990m, SortOrder = 1 },
            ["dji"] = new() { Name = "DJI Drones & Cams", Slug = "dji", ZoneTheme = "dji", FromPricePhp = 21990m, SortOrder = 2 },
            ["fitness"] = new() { Name = "Fitness & Wearables", Slug = "fitness", ZoneTheme = "fitness", FromPricePhp = 8990m, SortOrder = 3 },
            ["accessories"] = new() { Name = "Action & Accessories", Slug = "accessories", ZoneTheme = "default", FromPricePhp = 1490m, SortOrder = 4 },
        };
        db.Categories.AddRange(categories.Values);

        var brands = new Dictionary<string, Brand>
        {
            ["apple"] = new() { Name = "Apple", Slug = "apple", IsFeatured = true },
            ["dji"] = new() { Name = "DJI", Slug = "dji", IsFeatured = true },
            ["garmin"] = new() { Name = "Garmin", Slug = "garmin", IsFeatured = true },
            ["insta360"] = new() { Name = "Insta360", Slug = "insta360", IsFeatured = true },
        };
        db.Brands.AddRange(brands.Values);

        var location = new InventoryLocation
        {
            Name = "Metro Manila Flagship Hub",
            Code = "MNL-MAIN",
            AllowsPickup = true,
            AddressJson = "{\"note\":\"[PLACEHOLDER - SET IN ADMIN]\"}"
        };
        db.InventoryLocations.Add(location);

        const string placeholder = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}";
        db.StoreSettings.AddRange(StoreSettingKeys.BusinessKeys
            .Select(k => new StoreSetting { Key = k, GroupName = "Business", ValueJson = placeholder }));
        db.StoreSettings.AddRange(
            new StoreSetting { Key = StoreSettingKeys.CodMaxPhp, GroupName = "Payments", ValueJson = "{\"amount\":25000}" },
            new StoreSetting { Key = StoreSettingKeys.FreeShippingThresholdPhp, GroupName = "Shipping", ValueJson = "{\"amount\":5000}" },
            new StoreSetting { Key = StoreSettingKeys.SpinWheelEnabled, GroupName = "Marketing", ValueJson = "{\"enabled\":false}" },
            new StoreSetting { Key = StoreSettingKeys.RecentOrderToastEnabled, GroupName = "Marketing", ValueJson = "{\"enabled\":false}" }
        );

        db.StorefrontSections.AddRange(StorefrontSectionKeys.Defaults.Select((s, i) =>
            new StorefrontSection { SectionKey = s.Key, Title = s.Title, SortOrder = i + 1, IsVisible = true }));

        db.ThemeConfigs.Add(new ThemeConfig
        {
            Name = "Default ORBIT",
            PresetKey = "default",
            Version = 1,
            Status = "Published",
            TokensJson = "{\"violet\":\"#5B3DF5\"}",
            AnimationIntensity = "Full",
            PublishedAt = DateTimeOffset.UtcNow
        });

        // Spin wheel prizes exist but the wheel itself is OFF by default (Marketing.SpinWheelEnabled).
        db.SpinWheelPrizes.AddRange(
            new SpinWheelPrize { Label = "₱500 Off Voucher", CouponCode = "SULIT500", Weight = 15, OddsDisplay = "15%", Terms = "Min. spend ₱10,000" },
            new SpinWheelPrize { Label = "Free Screen Protector", Weight = 25, OddsDisplay = "25%", Terms = "Valid with any phone order" },
            new SpinWheelPrize { Label = "Better Luck Next Orbit", Weight = 60, OddsDisplay = "60%", Terms = "One spin per visit" }
        );
        // The voucher prize must be redeemable, so its coupon is seeded alongside the prizes.
        db.Coupons.Add(new Coupon
        {
            Code = "SULIT500",
            DiscountType = "FixedPhp",
            DiscountValue = 500m,
            MinSpendPhp = 10000m,
            IsActive = true
        });

        if (seedDemoCatalog)
            SeedDemoCatalog(db, categories, brands, location);

        await db.SaveChangesAsync(ct);
    }

    private sealed record SeedVariant(
        string Sku, string Title, string ColorName, string ColorHex, string BackdropHex,
        decimal PricePhp, decimal? CompareAtPhp, int Stock, string? Storage = null, string? Ram = null,
        (decimal SalePrice, int Cap, int Sold)? Flash = null);

    private sealed record SeedProduct(
        string Slug, string Name, string Tagline, string Description, string Category, string Brand,
        string[] Box, (string Group, string Key, string Value)[] Specs, SeedVariant[] Variants,
        bool IsDjiDrone = false, string? PreOrderEta = null);

    private static readonly SeedProduct[] DemoProducts =
    [
        new("iphone-16-pro-max", "iPhone 16 Pro Max", "Titanium power, A18 Pro, Camera Control.",
            "Engineered in Grade 5 titanium with a 6.9-inch Super Retina XDR display and 4K 120 fps Dolby Vision.",
            "apple", "apple",
            ["iPhone 16 Pro Max", "USB-C Charge Cable (1 m)", "Documentation"],
            [("Display", "Size", "6.9-inch Super Retina XDR OLED"), ("Chip", "Processor", "A18 Pro (6-core GPU)"), ("Camera", "Main", "48MP Fusion + 5x Telephoto")],
            [
                new("IP16PM-256-DES", "256GB / Desert Titanium", "Desert Titanium", "#C4A484", "#C4A484", 84990m, 89990m, 12, "256GB", "8GB", Flash: (81990m, 10, 7)),
                new("IP16PM-512-NAT", "512GB / Natural Titanium", "Natural Titanium", "#9B9A96", "#5B3DF5", 94990m, 99990m, 8, "512GB", "8GB"),
            ]),
        new("macbook-air-13-m3", "MacBook Air 13 M3", "Lean. Mean. M3 machine.",
            "Supercharged by the M3 chip with up to 18 hours of battery life in a fanless aluminum enclosure.",
            "apple", "apple",
            ["MacBook Air 13-inch", "35W Dual USB-C Power Adapter", "USB-C to MagSafe 3 Cable"],
            [("Display", "Panel", "13.6-inch Liquid Retina"), ("Memory", "Unified RAM", "16GB"), ("Battery", "Runtime", "Up to 18 hours")],
            [
                new("MBA13-M3-16-512", "16GB / 512GB Midnight", "Midnight", "#1E2538", "#5B3DF5", 74990m, null, 25, "512GB", "16GB"),
                new("MBA13-M3-16-256", "16GB / 256GB Starlight", "Starlight", "#E8E2D5", "#A08CFF", 64990m, null, 14, "256GB", "16GB"),
            ]),
        new("dji-mini-4-pro", "DJI Mini 4 Pro Fly More Combo", "4K/60fps HDR with omnidirectional obstacle sensing.",
            "Under 249g foldable camera drone with True Vertical Shooting and 20km FHD video transmission.",
            "dji", "dji",
            ["DJI Mini 4 Pro Aircraft", "DJI RC 2 Controller", "3x Intelligent Flight Batteries", "Two-Way Charging Hub", "Shoulder Bag"],
            [("Flight", "Takeoff Weight", "< 249 g"), ("Camera", "Sensor", "1/1.3-inch CMOS, 4K/60fps HDR"), ("Sensing", "Obstacle Avoidance", "Omnidirectional Binocular Vision")],
            [new("DJI-M4P-FMC", "Fly More Combo (DJI RC 2)", "Light Gray", "#C7CBD1", "#2EE6C5", 62990m, 66990m, 6, Flash: (59990m, 8, 5))],
            IsDjiDrone: true),
        new("dji-osmo-pocket-3", "DJI Osmo Pocket 3 Creator Combo", "1-inch CMOS pocket gimbal camera.",
            "Capture crisp 4K/120fps footage with 3-axis mechanical stabilization and a 2-inch rotatable OLED touchscreen.",
            "dji", "dji",
            ["Osmo Pocket 3", "DJI Mic 2 Transmitter", "Battery Handle", "Mini Tripod", "Carrying Bag"],
            [("Sensor", "Size", "1-inch CMOS"), ("Video", "Max Frame Rate", "4K / 120fps")],
            [new("DJI-OP3-CC", "Creator Combo", "Matte Black", "#181C28", "#2EE6C5", 38990m, null, 0)],
            PreOrderEta: "Ships in 7–10 business days"),
        new("garmin-forerunner-265", "Garmin Forerunner 265", "Bright AMOLED GPS running smartwatch.",
            "Train smarter with training readiness, HRV status, multi-band GPS, and up to 13 days of battery life.",
            "fitness", "garmin",
            ["Forerunner 265 Watch", "USB-C Charging/Data Cable", "Quick Start Manual"],
            [("Display", "Type", "1.3-inch AMOLED Touchscreen"), ("Battery", "Smartwatch Mode", "Up to 13 days"), ("Water", "Rating", "5 ATM")],
            [new("GAR-FR265-BLK", "46mm / Black & Aqua", "Black", "#111622", "#C6F432", 26990m, null, 11)]),
        new("apple-watch-ultra-2", "Apple Watch Ultra 2", "Rugged 49mm titanium GPS + Cellular.",
            "Built for endurance athletes, divers, and outdoor explorers with a 3000-nit display.",
            "apple", "apple",
            ["Apple Watch Ultra 2", "Trail Loop Band", "Magnetic Fast Charger to USB-C"],
            [("Case", "Material", "49mm Grade 5 Titanium"), ("Water", "Depth", "100m / EN13319")],
            [new("AWU2-49-BLK", "49mm / Black Titanium", "Black Titanium", "#1B1E24", "#5B3DF5", 54990m, null, 5)]),
        new("airpods-pro-2", "AirPods Pro (2nd Gen, USB-C)", "Adaptive Audio & H2 Active Noise Cancellation.",
            "Up to 2x more Active Noise Cancellation with MagSafe Charging Case (USB-C).",
            "accessories", "apple",
            ["AirPods Pro 2", "MagSafe Charging Case (USB-C)", "Silicone Ear Tips (XS, S, M, L)", "USB-C Cable"],
            [("Chip", "Audio", "Apple H2"), ("Battery", "Listening Time", "Up to 6 hrs (30 hrs with case)")],
            [new("APP2-USBC-WHT", "USB-C / White", "White", "#F2F4F8", "#A08CFF", 14990m, null, 22)]),
        new("insta360-x4", "Insta360 X4 8K Action Camera", "8K 360° action capture with invisible selfie stick.",
            "Waterproof to 10m with FlowState stabilization and removable lens guards.",
            "accessories", "insta360",
            ["Insta360 X4", "Standard Lens Guards", "2290mAh Battery", "USB-C Cable"],
            [("Video", "360 Resolution", "8K at 30fps"), ("Waterproof", "Depth", "10m (50m with Dive Case)")],
            [new("INSTA-X4-8K", "Standard Bundle", "Graphite", "#20242E", "#2EE6C5", 31990m, null, 7)]),
    ];

    private static void SeedDemoCatalog(
        RgGadgetDbContext db,
        IReadOnlyDictionary<string, Category> categories,
        IReadOnlyDictionary<string, Brand> brands,
        InventoryLocation location)
    {
        var flashSale = new FlashSale
        {
            Title = "Payday Orbit Flash Deals",
            StartsAt = DateTimeOffset.UtcNow.AddHours(-1),
            EndsAt = DateTimeOffset.UtcNow.AddDays(3),
            IsActive = true
        };
        db.FlashSales.Add(flashSale);

        var now = DateTimeOffset.UtcNow;
        for (var i = 0; i < DemoProducts.Length; i++)
        {
            var sp = DemoProducts[i];
            var product = new Product
            {
                CategoryId = categories[sp.Category].Id,
                BrandId = brands[sp.Brand].Id,
                Name = sp.Name,
                Slug = sp.Slug,
                Tagline = sp.Tagline,
                Description = sp.Description,
                WhatsInTheBoxJson = JsonSerializer.Serialize(sp.Box),
                Condition = "BrandNew",
                IsDjiDrone = sp.IsDjiDrone,
                IsPreOrder = sp.PreOrderEta != null,
                PreOrderEta = sp.PreOrderEta,
                PublishStatus = "Published",
                PublishedAt = now,
                // Newest-first listing keeps the catalogue order above.
                CreatedAt = now.AddMinutes(-i)
            };
            db.Products.Add(product);

            db.ProductSpecs.AddRange(sp.Specs.Select((s, idx) => new ProductSpec
            {
                ProductId = product.Id, SpecGroup = s.Group, SpecKey = s.Key, SpecValue = s.Value, SortOrder = idx
            }));

            for (var v = 0; v < sp.Variants.Length; v++)
            {
                var sv = sp.Variants[v];
                var variant = new ProductVariant
                {
                    ProductId = product.Id, Sku = sv.Sku, Title = sv.Title, ColorName = sv.ColorName,
                    ColorHex = sv.ColorHex, BackdropHex = sv.BackdropHex, Storage = sv.Storage, Ram = sv.Ram,
                    PricePhp = sv.PricePhp, CompareAtPhp = sv.CompareAtPhp, IsDefault = v == 0
                };
                db.ProductVariants.Add(variant);
                db.InventoryItems.Add(new InventoryItem
                {
                    VariantId = variant.Id, LocationId = location.Id, QuantityOnHand = sv.Stock, ReorderLevel = 5
                });
                if (sv.Flash is { } f)
                {
                    db.FlashSaleItems.Add(new FlashSaleItem
                    {
                        FlashSaleId = flashSale.Id, VariantId = variant.Id, SalePricePhp = f.SalePrice, StockCap = f.Cap, SoldCount = f.Sold
                    });
                }
            }
        }

        db.Announcements.AddRange(
            new Announcement { Text = "Free nationwide shipping on orders ₱5,000+ · Sulit deals daily!", SortOrder = 1 },
            new Announcement { Text = "GCash, Maya, QR Ph, Cards & COD (up to ₱25,000) accepted", SortOrder = 2 }
        );
    }

    private static async Task EnsureSuperAdminAsync(RgGadgetDbContext db, string adminEmail, string? adminPassword, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(adminPassword)) return;
        var superAdminRole = await db.Roles.FirstOrDefaultAsync(r => r.Name == RoleNames.SuperAdmin, ct);
        if (superAdminRole == null || await db.UserRoles.AnyAsync(ur => ur.RoleId == superAdminRole.Id, ct)) return;

        var normalized = adminEmail.ToUpperInvariant();
        if (await db.Users.AnyAsync(u => u.NormalizedEmail == normalized, ct)) return; // never take over an existing account

        var adminUser = new User
        {
            Email = adminEmail,
            NormalizedEmail = normalized,
            PasswordHash = PasswordHasher.Hash(adminPassword),
            FullName = "RG SuperAdmin",
            IsAdmin = true
        };
        db.Users.Add(adminUser);
        db.UserRoles.Add(new UserRole { UserId = adminUser.Id, RoleId = superAdminRole.Id });
        await db.SaveChangesAsync(ct);
    }
}
