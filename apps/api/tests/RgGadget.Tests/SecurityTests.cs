using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using RgGadget.Application.DTOs;
using RgGadget.Infrastructure.Payments;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Security;
using RgGadget.Infrastructure.Seed;
using RgGadget.Infrastructure.Services;
using Xunit;

namespace RgGadget.Tests;

public class SecurityTests
{
    [Fact]
    public void PasswordHasher_RoundTripsAndUsesUniqueSalts()
    {
        var a = PasswordHasher.Hash("correct horse battery");
        var b = PasswordHasher.Hash("correct horse battery");

        Assert.NotEqual(a, b);
        Assert.True(PasswordHasher.Verify("correct horse battery", a));
        Assert.False(PasswordHasher.Verify("wrong password", a));
        Assert.False(PasswordHasher.NeedsRehash(a));
    }

    [Fact]
    public void PasswordHasher_VerifiesLegacyHashAndFlagsRehash()
    {
        var legacy = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes("RG_SALT_2026:hunter22")));

        Assert.True(PasswordHasher.Verify("hunter22", legacy));
        Assert.False(PasswordHasher.Verify("hunter23", legacy));
        Assert.True(PasswordHasher.NeedsRehash(legacy));
    }

    [Fact]
    public async Task Seeder_SkipsAdminWhenNoPasswordGiven()
    {
        var options = new DbContextOptionsBuilder<RgGadgetDbContext>()
            .UseInMemoryDatabase($"RgSec_{Guid.NewGuid():N}").Options;
        await using var db = new RgGadgetDbContext(options);

        await DemoSeeder.SeedAsync(db, adminPassword: null);

        Assert.False(await db.Users.AnyAsync());
        Assert.True(await db.Roles.AnyAsync());
    }

    [Fact]
    public void Totp_SecretIsFullEntropyBase32AndVerifies()
    {
        var totp = new TotpService();
        var secret = totp.GenerateSecret();

        Assert.Equal(32, secret.Length);
        Assert.Matches("^[A-Z2-7]{32}$", secret);
        Assert.NotEqual(secret[..12], secret[20..]); // old implementation repeated bytes 0-11 here
        Assert.True(totp.VerifyCode(secret, totp.GenerateCode(secret)));
        Assert.False(totp.VerifyCode(secret, "12345"));
    }

    [Fact]
    public void Gateway_RefusesMissingSecretWhenSandboxNotAllowed()
    {
        var config = new ConfigurationBuilder().Build();
        Assert.Throws<InvalidOperationException>(() => new SandboxPaymentGateway("PayMongo", config, allowSandboxSecret: false));
    }

    [Fact]
    public async Task Webhook_DoesNotMarkPaidWhenAmountMismatches()
    {
        var options = new DbContextOptionsBuilder<RgGadgetDbContext>()
            .UseInMemoryDatabase($"RgSec_{Guid.NewGuid():N}").Options;
        await using var db = new RgGadgetDbContext(options);
        await DemoSeeder.SeedAsync(db);

        var gw = new SandboxPaymentGateway("PayMongo", new ConfigurationBuilder().Build());
        var checkout = new CheckoutService(db, new PricingService(db), [gw]);
        var variant = await db.ProductVariants.FirstAsync(v => v.Sku == "MBA13-M3-16-512");
        var address = new PsgcAddressDto(
            "Juan Dela Cruz", "+63 917 555 0199",
            "130000000", "NCR", "133900000", "Metro Manila",
            "137404000", "Quezon City", "137404001", "Bagumbayan",
            "123 Orbit St", null, "1100");

        var order = await checkout.PlaceOrderAsync(new CheckoutRequest(
            "juan@example.com", "+63 917 555 0199", address,
            "J&T", null, "PayMongo", "GCash", null,
            [new CheckoutItemRequest(variant.Id, 1)]), null);

        Assert.Matches("^RG-\\d{8}-[A-Z2-9]{8}$", order.OrderNumber);

        var payload = $"{{\"id\":\"evt_low\",\"type\":\"payment.paid\",\"orderId\":\"{order.OrderId}\",\"amountPhp\":1}}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes("SANDBOX_WEBHOOK_SECRET_RG_GADGET"));
        var sig = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();

        Assert.True(await checkout.ProcessWebhookAsync("PayMongo", payload, sig));
        var saved = await db.Orders.FirstAsync(o => o.Id == order.OrderId);
        Assert.Equal("Pending", saved.Status);
    }

    [Fact]
    public async Task Checkout_RejectsUnsafeBankProofUrl()
    {
        var options = new DbContextOptionsBuilder<RgGadgetDbContext>()
            .UseInMemoryDatabase($"RgSec_{Guid.NewGuid():N}").Options;
        await using var db = new RgGadgetDbContext(options);
        await DemoSeeder.SeedAsync(db);

        var checkout = new CheckoutService(db, new PricingService(db), [new SandboxPaymentGateway("PayMongo", new ConfigurationBuilder().Build())]);
        var variant = await db.ProductVariants.FirstAsync(v => v.Sku == "MBA13-M3-16-512");
        var address = new PsgcAddressDto(
            "Juan Dela Cruz", "+63 917 555 0199",
            "130000000", "NCR", "133900000", "Metro Manila",
            "137404000", "Quezon City", "137404001", "Bagumbayan",
            "123 Orbit St", null, "1100");

        await Assert.ThrowsAsync<InvalidOperationException>(() => checkout.PlaceOrderAsync(new CheckoutRequest(
            "juan@example.com", "+63 917 555 0199", address,
            "J&T", null, "PayMongo", "BankTransfer", null,
            [new CheckoutItemRequest(variant.Id, 1)], BankProofUrl: "javascript:alert(1)"), null));
    }
}
