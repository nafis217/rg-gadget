using Microsoft.EntityFrameworkCore;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Security;

namespace RgGadget.Infrastructure.Seed;

/// <summary>
/// Clearly labeled DEMO SEED DATA for local development and evaluation.
/// Unknown business details are seeded as [PLACEHOLDER - SET IN ADMIN].
/// </summary>
public static class DemoSeeder
{
    /// <summary>Well-known demo admin password. Only ever seeded in Development.</summary>
    public const string DemoAdminPassword = "OrbitAdmin!2026";

    /// <param name="adminPassword">
    /// Password for the seeded SuperAdmin. When null or empty, no admin account is seeded
    /// (production must supply one explicitly via configuration, never the demo password).
    /// </param>
    public static async Task SeedAsync(RgGadgetDbContext db, string? adminPassword = DemoAdminPassword, CancellationToken ct = default)
    {
        if (await db.Roles.AnyAsync(ct)) return;

        // 1. Roles
        var roles = new[]
        {
            RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.Inventory,
            RoleNames.OrderStaff, RoleNames.Support, RoleNames.Marketing, RoleNames.Customer
        }.Select(name => new Role { Name = name, Description = $"{name} role" }).ToList();
        db.Roles.AddRange(roles);

        // 2. Demo SuperAdmin (for dev/evaluation), only when a password is supplied
        if (!string.IsNullOrEmpty(adminPassword))
        {
            var adminUser = new User
            {
                Email = "admin@rggadget.ph",
                NormalizedEmail = "ADMIN@RGGADGET.PH",
                PasswordHash = PasswordHasher.Hash(adminPassword),
                FullName = "RG Demo SuperAdmin",
                MobileNumber = "+63 917 000 0000",
                IsAdmin = true,
                TwoFactorEnabled = false
            };
            db.Users.Add(adminUser);
            db.UserRoles.Add(new UserRole { UserId = adminUser.Id, RoleId = roles.First(r => r.Name == RoleNames.SuperAdmin).Id });
        }

        // 3. Categories with Zone Themes
        var catApple = new Category { Name = "Apple Ecosystem", Slug = "apple", ZoneTheme = "apple", FromPricePhp = 14990m, SortOrder = 1 };
        var catDji = new Category { Name = "DJI & Action Cams", Slug = "dji", ZoneTheme = "dji", FromPricePhp = 21990m, SortOrder = 2 };
        var catFitness = new Category { Name = "Fitness & Wearables", Slug = "fitness", ZoneTheme = "fitness", FromPricePhp = 8990m, SortOrder = 3 };
        var catAcc = new Category { Name = "Audio & Accessories", Slug = "accessories", ZoneTheme = "default", FromPricePhp = 1490m, SortOrder = 4 };
        db.Categories.AddRange(catApple, catDji, catFitness, catAcc);

        // 4. Brands
        var bApple = new Brand { Name = "Apple", Slug = "apple", IsFeatured = true };
        var bDji = new Brand { Name = "DJI", Slug = "dji", IsFeatured = true };
        var bGarmin = new Brand { Name = "Garmin", Slug = "garmin", IsFeatured = true };
        var bInsta = new Brand { Name = "Insta360", Slug = "insta360", IsFeatured = true };
        db.Brands.AddRange(bApple, bDji, bGarmin, bInsta);

        // 5. Location
        var locMain = new InventoryLocation
        {
            Name = "Metro Manila Flagship Hub",
            Code = "MNL-MAIN",
            AllowsPickup = true,
            AddressJson = "{\"note\":\"[PLACEHOLDER - SET IN ADMIN]\"}"
        };
        db.InventoryLocations.Add(locMain);

        // 6. Demo Products & Variants
        var pIphone = new Product
        {
            CategoryId = catApple.Id, BrandId = bApple.Id, Name = "iPhone 16 Pro Max", Slug = "iphone-16-pro-max",
            Tagline = "Titanium power, A18 Pro.", Condition = "BrandNew", PublishStatus = "Published",
            WhatsInTheBoxJson = "[\"iPhone 16 Pro Max\",\"USB-C Charge Cable (1 m)\",\"Documentation\"]"
        };
        var vIphone256 = new ProductVariant
        {
            ProductId = pIphone.Id, Sku = "IP16PM-256-DES", Title = "256GB / Desert Titanium",
            ColorName = "Desert Titanium", ColorHex = "#C4A484", BackdropHex = "#C4A484",
            Storage = "256GB", Ram = "8GB", PricePhp = 84990m, CompareAtPhp = 89990m, IsDefault = true
        };
        var vIphone512 = new ProductVariant
        {
            ProductId = pIphone.Id, Sku = "IP16PM-512-NAT", Title = "512GB / Natural Titanium",
            ColorName = "Natural Titanium", ColorHex = "#9B9A96", BackdropHex = "#5B3DF5",
            Storage = "512GB", Ram = "8GB", PricePhp = 94990m, CompareAtPhp = 99990m
        };

        var pMacbook = new Product
        {
            CategoryId = catApple.Id, BrandId = bApple.Id, Name = "MacBook Air 13 M3", Slug = "macbook-air-13-m3",
            Tagline = "Lean. Mean. M3 machine.", Condition = "BrandNew", PublishStatus = "Published"
        };
        var vMacbook = new ProductVariant
        {
            ProductId = pMacbook.Id, Sku = "MBA13-M3-16-512", Title = "16GB / 512GB Midnight",
            ColorName = "Midnight", ColorHex = "#1E2538", BackdropHex = "#5B3DF5",
            Storage = "512GB", Ram = "16GB", PricePhp = 74990m, IsDefault = true
        };

        var pDjiMini = new Product
        {
            CategoryId = catDji.Id, BrandId = bDji.Id, Name = "DJI Mini 4 Pro Fly More Combo", Slug = "dji-mini-4-pro",
            Tagline = "4K/60fps HDR omnidirectional vision.", Condition = "BrandNew", IsDjiDrone = true, PublishStatus = "Published"
        };
        var vDjiMini = new ProductVariant
        {
            ProductId = pDjiMini.Id, Sku = "DJI-M4P-FMC", Title = "Fly More Combo (DJI RC 2)",
            ColorName = "Light Gray", ColorHex = "#C7CBD1", BackdropHex = "#2EE6C5",
            PricePhp = 62990m, CompareAtPhp = 66990m, IsDefault = true
        };

        var pGarmin = new Product
        {
            CategoryId = catFitness.Id, BrandId = bGarmin.Id, Name = "Garmin Forerunner 265", Slug = "garmin-forerunner-265",
            Tagline = "AMOLED GPS running smartwatch.", Condition = "BrandNew", PublishStatus = "Published"
        };
        var vGarmin = new ProductVariant
        {
            ProductId = pGarmin.Id, Sku = "GAR-FR265-BLK", Title = "46mm / Black & Aqua",
            ColorName = "Black", ColorHex = "#111622", BackdropHex = "#C6F432",
            PricePhp = 26990m, IsDefault = true
        };

        db.Products.AddRange(pIphone, pMacbook, pDjiMini, pGarmin);
        db.ProductVariants.AddRange(vIphone256, vIphone512, vMacbook, vDjiMini, vGarmin);

        foreach (var v in new[] { vIphone256, vIphone512, vMacbook, vDjiMini, vGarmin })
        {
            db.InventoryItems.Add(new InventoryItem
            {
                VariantId = v.Id,
                LocationId = locMain.Id,
                QuantityOnHand = 25,
                QuantityReserved = 0,
                ReorderLevel = 5
            });
        }

        // 7. Marketing & Storefront
        db.Announcements.AddRange(
            new Announcement { Text = "Free nationwide shipping on orders ₱5,000+ · Sulit deals daily!", SortOrder = 1 },
            new Announcement { Text = "GCash, Maya, QR Ph, Cards & COD (up to ₱25,000) accepted", SortOrder = 2 }
        );
        db.Coupons.Add(new Coupon
        {
            Code = "SULIT500",
            DiscountType = "FixedPhp",
            DiscountValue = 500m,
            MinSpendPhp = 10000m,
            IsActive = true
        });
        db.FlashSales.Add(new FlashSale
        {
            Title = "Payday Orbit Flash Deals",
            StartsAt = DateTimeOffset.UtcNow.AddHours(-1),
            EndsAt = DateTimeOffset.UtcNow.AddDays(3),
            IsActive = true,
            Items = new List<FlashSaleItem>
            {
                new() { VariantId = vIphone256.Id, SalePricePhp = 81990m, StockCap = 10, SoldCount = 3 },
                new() { VariantId = vDjiMini.Id, SalePricePhp = 59990m, StockCap = 8, SoldCount = 2 }
            }
        });

        // Spin Wheel (off by default as required)
        db.SpinWheelPrizes.AddRange(
            new SpinWheelPrize { Label = "₱500 Off Voucher", CouponCode = "SULIT500", Weight = 15, OddsDisplay = "15%", Terms = "Min. spend ₱10,000" },
            new SpinWheelPrize { Label = "Free Screen Protector", Weight = 25, OddsDisplay = "25%", Terms = "Valid with any phone order" },
            new SpinWheelPrize { Label = "Better Luck Next Orbit", Weight = 60, OddsDisplay = "60%", Terms = "One spin per visit" }
        );

        // 8. Unknown Business Details in StoreSettings
        db.StoreSettings.AddRange(
            new StoreSetting { Key = "Business.LegalName", GroupName = "Business", ValueJson = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}" },
            new StoreSetting { Key = "Business.DtiNumber", GroupName = "Business", ValueJson = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}" },
            new StoreSetting { Key = "Business.StoreAddress", GroupName = "Business", ValueJson = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}" },
            new StoreSetting { Key = "Business.Phone", GroupName = "Business", ValueJson = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}" },
            new StoreSetting { Key = "Business.Email", GroupName = "Business", ValueJson = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}" },
            new StoreSetting { Key = "Business.WarrantyTerms", GroupName = "Business", ValueJson = "{\"value\":\"[PLACEHOLDER - SET IN ADMIN]\"}" },
            new StoreSetting { Key = "Payments.CodMaxPhp", GroupName = "Payments", ValueJson = "{\"amount\":25000}" },
            new StoreSetting { Key = "Shipping.FreeThresholdPhp", GroupName = "Shipping", ValueJson = "{\"amount\":5000}" }
        );

        await db.SaveChangesAsync(ct);
    }
}

