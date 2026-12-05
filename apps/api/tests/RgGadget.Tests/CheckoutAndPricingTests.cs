using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Infrastructure.Payments;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Seed;
using RgGadget.Infrastructure.Services;
using Xunit;

namespace RgGadget.Tests;

public class CheckoutAndPricingTests
{
    private static async Task<RgGadgetDbContext> CreateSeededDbAsync()
    {
        var options = new DbContextOptionsBuilder<RgGadgetDbContext>()
            .UseInMemoryDatabase($"RgTest_{Guid.NewGuid():N}")
            .Options;
        var db = new RgGadgetDbContext(options);
        await DemoSeeder.SeedAsync(db);
        return db;
    }

    [Fact]
    public async Task PricingService_AppliesCouponAndFreeShipping_NeverTrustsClient()
    {
        await using var db = await CreateSeededDbAsync();
        var pricing = new PricingService(db);
        var variant = await db.ProductVariants.FirstAsync(v => v.Sku == "MBA13-M3-16-512");

        var result = await pricing.CalculateAsync(
            [new CheckoutItemRequest(variant.Id, 1)],
            "J&T",
            "130000000",
            "SULIT500");

        Assert.Equal(74990m, result.SubtotalPhp);
        Assert.Equal(500m, result.DiscountPhp);
        Assert.Equal(0m, result.ShippingFeePhp);
        Assert.Equal(74490m, result.TotalPhp);
    }

    [Fact]
    public async Task CheckoutService_ReservesStockAndPreventsOverselling()
    {
        await using var db = await CreateSeededDbAsync();
        var config = new ConfigurationBuilder().Build();
        var gateways = new IPaymentGateway[] { new SandboxPaymentGateway("PayMongo", config) };
        var checkout = new CheckoutService(db, new PricingService(db), gateways);

        var variant = await db.ProductVariants.FirstAsync(v => v.Sku == "MBA13-M3-16-512");
        var address = new PsgcAddressDto(
            "Juan Dela Cruz", "+63 917 555 0199",
            "130000000", "NCR", "133900000", "Metro Manila",
            "137404000", "Quezon City", "137404001", "Bagumbayan",
            "123 Orbit St", null, "1100");

        // Attempt to order more than seeded 25 units
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            checkout.PlaceOrderAsync(new CheckoutRequest(
                "juan@example.com", "+63 917 555 0199", address,
                "J&T", null, "PayMongo", "GCash", null,
                [new CheckoutItemRequest(variant.Id, 999)]
            ), null));
    }

    [Fact]
    public async Task Webhook_IsIdempotentAndVerifiesSignature()
    {
        await using var db = await CreateSeededDbAsync();
        var config = new ConfigurationBuilder().Build();
        var gw = new SandboxPaymentGateway("PayMongo", config);
        var checkout = new CheckoutService(db, new PricingService(db), [gw]);

        var payload = "{\"id\":\"evt_123\",\"type\":\"payment.paid\"}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes("SANDBOX_WEBHOOK_SECRET_RG_GADGET"));
        var sig = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();

        Assert.False(await checkout.ProcessWebhookAsync("PayMongo", payload, "invalid_sig"));
        Assert.True(await checkout.ProcessWebhookAsync("PayMongo", payload, sig));
        Assert.True(await checkout.ProcessWebhookAsync("PayMongo", payload, sig)); // Idempotent replay
        Assert.Equal(1, await db.PaymentWebhookEvents.CountAsync());
    }

    [Fact]
    public void RbacRoles_IncludeAllSixAdminRoles()
    {
        Assert.Contains(RoleNames.SuperAdmin, RoleNames.AllAdminRoles);
        Assert.Contains(RoleNames.Manager, RoleNames.AllAdminRoles);
        Assert.Contains(RoleNames.Inventory, RoleNames.AllAdminRoles);
        Assert.Contains(RoleNames.OrderStaff, RoleNames.AllAdminRoles);
        Assert.Contains(RoleNames.Support, RoleNames.AllAdminRoles);
        Assert.Contains(RoleNames.Marketing, RoleNames.AllAdminRoles);
    }
}

