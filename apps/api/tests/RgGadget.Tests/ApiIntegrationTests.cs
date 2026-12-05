using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using RgGadget.Infrastructure.Seed;
using Xunit;

namespace RgGadget.Tests;

/// <summary>Boots the real API (in-memory DB, demo seed) once per test and drives it over HTTP.</summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    private readonly string _dbName = $"RgApi_{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("UseInMemoryDb", "true");
        builder.UseSetting("InMemoryDbName", _dbName);
        builder.UseSetting("RateLimits:Global", "10000");
        builder.UseSetting("RateLimits:Sensitive", "10000");
        builder.UseSetting("RateLimits:Auth", "10000");
        builder.UseSetting("Storage:LocalPath", Path.Combine(Path.GetTempPath(), _dbName));
    }
}

/// <summary>Production-like payments: online channels (sandbox gateways) switched off.</summary>
public sealed class OfflinePaymentsApiFactory : ApiFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("Payments:OnlineEnabled", "false");
    }
}

public class ApiIntegrationTests : IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly ApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    private HttpClient NewClient() => _factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });

    private async Task<HttpClient> AdminClientAsync()
    {
        var client = NewClient();
        var res = await client.PostAsJsonAsync("/api/v1/auth/login",
            new { email = DemoSeeder.DemoAdminEmail, password = DemoSeeder.DemoAdminPassword });
        res.EnsureSuccessStatusCode();
        return client;
    }

    private static async Task<JsonElement> ReadJson(HttpResponseMessage res)
    {
        var body = await res.Content.ReadAsStringAsync();
        Assert.True(res.IsSuccessStatusCode, $"{(int)res.StatusCode}: {body}");
        return JsonDocument.Parse(body).RootElement.Clone();
    }

    private static object CheckoutBody(string variantId, string channel, int qty = 1, string? proofUrl = null) => new
    {
        customerEmail = "juan@example.com",
        customerMobile = "+63 917 555 0199",
        shippingAddress = new
        {
            recipientName = "Juan Dela Cruz", mobileNumber = "+63 917 555 0199",
            regionCode = "130000000", regionName = "NCR", provinceCode = "133900000", provinceName = "Metro Manila",
            cityMunCode = "137404000", cityMunName = "Quezon City", barangayCode = "137404001", barangayName = "Bagumbayan",
            streetAddress = "123 Orbit St", landmark = (string?)null, zipCode = "1100"
        },
        courierMethod = "J&T",
        pickupLocationId = (Guid?)null,
        paymentGateway = "PayMongo",
        paymentChannel = channel,
        couponCode = (string?)null,
        items = new[] { new { variantId, quantity = qty } },
        bankProofUrl = proofUrl
    };

    [Fact]
    public async Task AdminEndpoints_RequireAnAdminRole()
    {
        var anonymous = NewClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/v1/admin/dashboard")).StatusCode);

        var customer = NewClient();
        (await customer.PostAsJsonAsync("/api/v1/auth/register",
            new { email = "shopper@example.com", password = "longenough1", fullName = "Shopper" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.GetAsync("/api/v1/admin/products")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.GetAsync("/api/v1/admin/orders")).StatusCode);

        var admin = await AdminClientAsync();
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/admin/dashboard?days=7")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/admin/staff")).StatusCode);
    }

    [Fact]
    public async Task Catalog_ReturnsStorefrontShapeWithStockAndFlashPricing()
    {
        var products = await ReadJson(await NewClient().GetAsync("/api/v1/catalog/products"));

        Assert.Equal(8, products.GetArrayLength());
        var iphone = products.EnumerateArray().First(p => p.GetProperty("slug").GetString() == "iphone-16-pro-max");
        Assert.True(iphone.GetProperty("isFlashDeal").GetBoolean());
        var v256 = iphone.GetProperty("variants").EnumerateArray().First(v => v.GetProperty("sku").GetString() == "IP16PM-256-DES");
        Assert.Equal(81990m, v256.GetProperty("pricePhp").GetDecimal());
        Assert.Equal(12, v256.GetProperty("stock").GetInt32());
        Assert.Equal(3, iphone.GetProperty("whatsInTheBox").GetArrayLength());
    }

    [Fact]
    public async Task CodOrder_FlowsThroughAdminVerificationAndTracking()
    {
        var shopper = NewClient();
        var products = await ReadJson(await shopper.GetAsync("/api/v1/catalog/products"));
        var airpods = products.EnumerateArray().First(p => p.GetProperty("slug").GetString() == "airpods-pro-2");
        var variantId = airpods.GetProperty("variants")[0].GetProperty("id").GetString()!;

        var order = await ReadJson(await shopper.PostAsJsonAsync("/api/v1/checkout/place-order", CheckoutBody(variantId, "COD")));
        var orderId = order.GetProperty("orderId").GetString()!;
        var orderNumber = order.GetProperty("orderNumber").GetString()!;

        var admin = await AdminClientAsync();
        var list = await ReadJson(await admin.GetAsync("/api/v1/admin/orders?status=Pending"));
        Assert.Contains(list.GetProperty("items").EnumerateArray(), o => o.GetProperty("orderNumber").GetString() == orderNumber);

        var detail = await ReadJson(await admin.GetAsync($"/api/v1/admin/orders/{orderId}"));
        var paymentId = detail.GetProperty("payments")[0].GetProperty("id").GetString();
        await ReadJson(await admin.PostAsync($"/api/v1/admin/orders/{orderId}/payments/{paymentId}/verify", null));
        await ReadJson(await admin.PostAsJsonAsync($"/api/v1/admin/orders/{orderId}/shipments",
            new { courier = "J&T", trackingNumber = "JT123456789", estimatedDelivery = "2-3 days" }));

        var tracked = await ReadJson(await shopper.GetAsync($"/api/v1/checkout/track/{orderNumber}?email=JUAN@example.com"));
        Assert.Equal("Shipped", tracked.GetProperty("status").GetString());
        Assert.Equal("JT123456789", tracked.GetProperty("shipments")[0].GetProperty("trackingNumber").GetString());

        // Stock was committed: 22 seeded - 1 sold.
        var inventory = await ReadJson(await admin.GetAsync("/api/v1/admin/inventory"));
        var row = inventory.EnumerateArray().First(i => i.GetProperty("sku").GetString() == "APP2-USBC-WHT");
        Assert.Equal(21, row.GetProperty("quantityOnHand").GetInt32());
        Assert.Equal(0, row.GetProperty("quantityReserved").GetInt32());
    }

    [Fact]
    public async Task CancellingAnOrder_ReleasesReservedStock()
    {
        var shopper = NewClient();
        var products = await ReadJson(await shopper.GetAsync("/api/v1/catalog/products"));
        var x4 = products.EnumerateArray().First(p => p.GetProperty("slug").GetString() == "insta360-x4");
        var variantId = x4.GetProperty("variants")[0].GetProperty("id").GetString()!;
        var order = await ReadJson(await shopper.PostAsJsonAsync("/api/v1/checkout/place-order", CheckoutBody(variantId, "BankTransfer", qty: 2)));

        var admin = await AdminClientAsync();
        await ReadJson(await admin.PatchAsJsonAsync($"/api/v1/admin/orders/{order.GetProperty("orderId").GetString()}/status",
            new { status = "Cancelled", note = "Customer changed mind" }));

        var inventory = await ReadJson(await admin.GetAsync("/api/v1/admin/inventory"));
        var row = inventory.EnumerateArray().First(i => i.GetProperty("sku").GetString() == "INSTA-X4-8K");
        Assert.Equal(0, row.GetProperty("quantityReserved").GetInt32());
        Assert.Equal(7, row.GetProperty("available").GetInt32());
    }

    [Fact]
    public async Task AdminCanCreateProduct_AndItAppearsInTheStorefront()
    {
        var admin = await AdminClientAsync();
        await ReadJson(await admin.PostAsJsonAsync("/api/v1/admin/products", new
        {
            name = "Anker Nano GaN 65W", categorySlug = "accessories", brandSlug = "apple", tagline = "Tiny charger",
            description = "65W USB-C", condition = "BrandNew", publishStatus = "Published",
            variant = new { sku = "anker-65w", title = "White", colorName = "White", colorHex = "#FFFFFF", backdropHex = "#A08CFF", pricePhp = 2490m, compareAtPhp = (decimal?)null, initialStock = 15 }
        }));

        var products = await ReadJson(await NewClient().GetAsync("/api/v1/catalog/products"));
        var created = products.EnumerateArray().First(p => p.GetProperty("slug").GetString() == "anker-nano-gan-65w");
        Assert.Equal("ANKER-65W", created.GetProperty("variants")[0].GetProperty("sku").GetString());
        Assert.Equal(15, created.GetProperty("variants")[0].GetProperty("stock").GetInt32());

        // Duplicate SKU is rejected.
        var dup = await admin.PostAsJsonAsync("/api/v1/admin/products", new
        {
            name = "Another", categorySlug = "accessories", brandSlug = "apple", condition = "BrandNew", publishStatus = "Draft",
            variant = new { sku = "ANKER-65W", title = "X", pricePhp = 100m, initialStock = 0 }
        });
        Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);
    }

    [Fact]
    public async Task SpinWheel_IsOffUntilMarketingEnablesIt()
    {
        var shopper = NewClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await shopper.PostAsync("/api/v1/catalog/spin-wheel/draw", null)).StatusCode);

        var admin = await AdminClientAsync();
        (await admin.PutAsJsonAsync("/api/v1/admin/marketing/toggles", new { spinWheelEnabled = true, recentOrderToastEnabled = false }))
            .EnsureSuccessStatusCode();

        var config = await ReadJson(await shopper.GetAsync("/api/v1/storefront/config"));
        Assert.True(config.GetProperty("spinWheelEnabled").GetBoolean());

        var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/spin-wheel/draw");
        req.Headers.Add("X-Session-Key", "session-abc");
        var first = await ReadJson(await shopper.SendAsync(req));
        var again = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/spin-wheel/draw");
        again.Headers.Add("X-Session-Key", "session-abc");
        var second = await ReadJson(await shopper.SendAsync(again));
        Assert.Equal(first.GetProperty("label").GetString(), second.GetProperty("label").GetString());
    }

    [Fact]
    public async Task ThemePublishAndRollback_ChangeThePublicConfig()
    {
        var admin = await AdminClientAsync();
        await ReadJson(await admin.PostAsJsonAsync("/api/v1/admin/theme/publish",
            new { name = "12.12 Finale", presetKey = "1212", violet = "#C8243C", animationIntensity = "Reduced" }));
        var config = await ReadJson(await NewClient().GetAsync("/api/v1/storefront/config"));
        Assert.Equal("#C8243C", config.GetProperty("theme").GetProperty("violet").GetString());

        await ReadJson(await admin.PostAsync("/api/v1/admin/theme/rollback", null));
        config = await ReadJson(await NewClient().GetAsync("/api/v1/storefront/config"));
        Assert.Equal("#5B3DF5", config.GetProperty("theme").GetProperty("violet").GetString());

        var bad = await admin.PostAsJsonAsync("/api/v1/admin/theme/publish",
            new { name = "x", violet = "red;}body{display:none", animationIntensity = "Full" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
    }

    [Fact]
    public async Task BankProofUpload_ChecksFileSignature_AndIsOnlyVisibleToStaff()
    {
        var shopper = NewClient();

        var fake = new MultipartFormDataContent();
        var html = new ByteArrayContent("<script>alert(1)</script>"u8.ToArray());
        html.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        fake.Add(html, "file", "receipt.png");
        Assert.Equal(HttpStatusCode.BadRequest, (await shopper.PostAsync("/api/v1/uploads/bank-proof", fake)).StatusCode);

        var real = new MultipartFormDataContent();
        var png = new ByteArrayContent([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0]);
        png.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        real.Add(png, "file", "receipt.png");
        var uploaded = await ReadJson(await shopper.PostAsync("/api/v1/uploads/bank-proof", real));
        var url = uploaded.GetProperty("url").GetString()!;
        Assert.StartsWith("/uploads/", url);

        var fileName = Path.GetFileName(url);
        Assert.Equal(HttpStatusCode.Unauthorized, (await shopper.GetAsync($"/api/v1/admin/orders/uploads/{fileName}")).StatusCode);
        var admin = await AdminClientAsync();
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/admin/orders/uploads/{fileName}")).StatusCode);
    }

    [Fact]
    public async Task SupportForms_AreStoredForStaff()
    {
        var shopper = NewClient();
        await ReadJson(await shopper.PostAsJsonAsync("/api/v1/support/trade-in", new
        {
            customerName = "Ana", customerEmail = "ana@example.com", customerMobile = "09175550199",
            deviceModel = "iPhone 13 128GB", conditionNotes = "Battery 86%"
        }));
        var badMobile = await shopper.PostAsJsonAsync("/api/v1/support/warranty", new
        {
            orderNumber = "RG-1", customerEmail = "ana@example.com", customerMobile = "12345", issueSummary = "Broken"
        });
        Assert.Equal(HttpStatusCode.BadRequest, badMobile.StatusCode);

        var admin = await AdminClientAsync();
        var requests = await ReadJson(await admin.GetAsync("/api/v1/admin/requests"));
        Assert.Equal("+63 917 555 0199", requests.GetProperty("tradeIns")[0].GetProperty("customerMobile").GetString());
    }

    [Fact]
    public async Task OnlinePaymentsOff_RejectsOnlineChannelsAndWebhooks_AllowsCod()
    {
        using var factory = new OfflinePaymentsApiFactory();
        var client = factory.CreateClient();

        var config = await ReadJson(await client.GetAsync("/api/v1/storefront/config"));
        Assert.False(config.GetProperty("onlinePaymentsEnabled").GetBoolean());

        var products = await ReadJson(await client.GetAsync("/api/v1/catalog/products"));
        var airpods = products.EnumerateArray().First(p => p.GetProperty("name").GetString()!.Contains("AirPods"));
        var variantId = airpods.GetProperty("variants")[0].GetProperty("id").GetString()!;

        var gcash = await client.PostAsJsonAsync("/api/v1/checkout/place-order", CheckoutBody(variantId, "GCash"));
        Assert.Equal(HttpStatusCode.BadRequest, gcash.StatusCode);

        var cod = await client.PostAsJsonAsync("/api/v1/checkout/place-order", CheckoutBody(variantId, "COD"));
        Assert.Equal(HttpStatusCode.OK, cod.StatusCode);

        var webhook = await client.PostAsync("/api/v1/webhooks/payments/PayMongo", new StringContent("{}"));
        Assert.Equal(HttpStatusCode.NotFound, webhook.StatusCode);
    }
}
