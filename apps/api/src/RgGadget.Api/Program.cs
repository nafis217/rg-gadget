using System.Text;
using System.Threading.RateLimiting;
using Hangfire;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Infrastructure.Jobs;
using RgGadget.Infrastructure.Payments;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Seed;
using RgGadget.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);
var isDev = builder.Environment.IsDevelopment();

// Fail fast outside Development if secrets are missing or still the public demo values.
// The dev placeholders live in source control, so anyone could forge JWTs or payment webhooks with them.
const string DevJwtSecret = "DEV_FALLBACK_ACCESS_SECRET_AT_LEAST_32_CHARS_LONG";
var jwtSecret = builder.Configuration["Jwt:AccessTokenSecret"];
var onlinePaymentsEnabled = builder.Configuration.GetValue("Payments:OnlineEnabled", isDev);
if (!isDev)
{
    if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret == DevJwtSecret || jwtSecret.StartsWith("CHANGE_ME", StringComparison.Ordinal) || Encoding.UTF8.GetByteCount(jwtSecret) < 32)
        throw new InvalidOperationException("Jwt:AccessTokenSecret must be set to a unique random value of at least 32 bytes outside Development.");
    // Webhooks only matter when online payments are offered (otherwise they are rejected outright).
    foreach (var gw in onlinePaymentsEnabled ? new[] { "PayMongo", "Xendit", "HitPay" } : [])
    {
        if (string.IsNullOrWhiteSpace(builder.Configuration[$"Payments:{gw}:WebhookSecret"]))
            throw new InvalidOperationException($"Payments:{gw}:WebhookSecret must be configured outside Development.");
    }
}
else
{
    jwtSecret ??= DevJwtSecret;
    builder.Configuration["Jwt:AccessTokenSecret"] = jwtSecret;
}

// Database: SQL Server when ConnectionStrings:DefaultConnection is configured, otherwise InMemory for instant local dev
var connStr = builder.Configuration.GetConnectionString("DefaultConnection");
if (!string.IsNullOrWhiteSpace(connStr) && !builder.Configuration.GetValue<bool>("UseInMemoryDb"))
{
    builder.Services.AddDbContext<RgGadgetDbContext>(opt => opt.UseSqlServer(connStr));
}
else
{
    builder.Services.AddDbContext<RgGadgetDbContext>(opt => opt.UseInMemoryDatabase(builder.Configuration["InMemoryDbName"] ?? "RgGadgetDevDb"));
}

// Application & Infrastructure Services
builder.Services.AddScoped<ITokenService, JwtTokenService>();
builder.Services.AddScoped<ITotpService, TotpService>();
builder.Services.AddScoped<IAuditService, AuditService>();
var storagePath = builder.Configuration["Storage:LocalPath"];
builder.Services.AddScoped<IFileStorageService>(_ => new LocalFileStorageService(
    string.IsNullOrWhiteSpace(storagePath) ? null : Path.GetFullPath(storagePath)));
builder.Services.AddScoped<IPricingService, PricingService>();
builder.Services.AddScoped<ICheckoutService, CheckoutService>();
builder.Services.AddScoped<StockReservationCleanupJob>();

// Payment Gateways behind IPaymentGateway
builder.Services.AddSingleton(new PaymentOptions(onlinePaymentsEnabled));
var allowSandboxSecret = isDev || !onlinePaymentsEnabled;
builder.Services.AddSingleton<IPaymentGateway>(sp => new SandboxPaymentGateway("PayMongo", sp.GetRequiredService<IConfiguration>(), allowSandboxSecret));
builder.Services.AddSingleton<IPaymentGateway>(sp => new SandboxPaymentGateway("Xendit", sp.GetRequiredService<IConfiguration>(), allowSandboxSecret));
builder.Services.AddSingleton<IPaymentGateway>(sp => new SandboxPaymentGateway("HitPay", sp.GetRequiredService<IConfiguration>(), allowSandboxSecret));

// Hangfire
builder.Services.AddHangfire(cfg => cfg.UseInMemoryStorage());
builder.Services.AddHangfireServer();

// JWT Auth (reads from httpOnly cookie 'rg_access' or Authorization Bearer header)
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "https://api.rggadget.ph",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "https://rggadget.ph",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret!))
        };
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if (string.IsNullOrEmpty(ctx.Token) && ctx.Request.Cookies.TryGetValue("rg_access", out var cookieToken))
                {
                    ctx.Token = cookieToken;
                }
                return Task.CompletedTask;
            }
        };
    });

// RBAC Policies
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminAny", p => p.RequireRole(RoleNames.AllAdminRoles));
    options.AddPolicy("ManageCatalog", p => p.RequireRole(RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.Inventory));
    options.AddPolicy("ManageInventory", p => p.RequireRole(RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.Inventory));
    options.AddPolicy("ManageOrders", p => p.RequireRole(RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.OrderStaff));
    options.AddPolicy("ManageSupport", p => p.RequireRole(RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.Support));
    options.AddPolicy("ManageMarketing", p => p.RequireRole(RoleNames.SuperAdmin, RoleNames.Manager, RoleNames.Marketing));
    options.AddPolicy("ManageSettings", p => p.RequireRole(RoleNames.SuperAdmin, RoleNames.Manager));
    options.AddPolicy("ManageStaff", p => p.RequireRole(RoleNames.SuperAdmin));
});

// Rate Limiting: partitioned per client IP (a single shared bucket let one client lock out everyone).
// NOTE: behind a reverse proxy, configure ForwardedHeaders with KnownProxies so RemoteIpAddress is the real client.
static RateLimitPartition<string> PerIp(HttpContext ctx, int permitsPerMinute) =>
    RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { Window = TimeSpan.FromMinutes(1), PermitLimit = permitsPerMinute, QueueLimit = 0 });

builder.Services.AddRateLimiter(options =>
{
    // Baseline for every request; stricter named policies below stack on top via [EnableRateLimiting].
    var limits = builder.Configuration.GetSection("RateLimits");
    var globalPermits = limits.GetValue("Global", 120);
    var sensitivePermits = limits.GetValue("Sensitive", 30);
    var authPermits = limits.GetValue("Auth", 10);
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx => PerIp(ctx, globalPermits));
    options.AddPolicy("sensitive", ctx => PerIp(ctx, sensitivePermits)); // checkout, spin wheel, privacy requests
    options.AddPolicy("auth", ctx => PerIp(ctx, authPermits));      // login / register / refresh / 2FA brute force
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("WebApp", policy =>
    {
        // Comma-separated list, e.g. "https://rggadget.ph,https://www.rggadget.ph".
        var origins = (builder.Configuration["Cors:AllowedOrigins"] ?? builder.Configuration["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    });
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "RG Gadget API", Version = "v1" });
});

var app = builder.Build();

// Seed Demo Data
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<RgGadgetDbContext>();
    // SQL Server: create/upgrade the schema from the EF Core migrations before seeding.
    if (db.Database.IsRelational())
        await db.Database.MigrateAsync();
    // The well-known demo admin password is only ever seeded in Development.
    var adminPassword = isDev ? DemoSeeder.DemoAdminPassword : app.Configuration["Seed:AdminPassword"];
    // Demo products are for evaluation; production starts with an empty catalogue unless opted in.
    var seedDemoCatalog = app.Configuration.GetValue("Seed:DemoCatalog", isDev);
    var adminEmail = isDev ? DemoSeeder.DemoAdminEmail : app.Configuration["Seed:AdminEmail"] ?? DemoSeeder.DemoAdminEmail;
    await DemoSeeder.SeedAsync(db, adminPassword, seedDemoCatalog, adminEmail: adminEmail);
}

if (isDev)
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
}

app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    ctx.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    ctx.Response.Headers["Content-Security-Policy"] = isDev ? "frame-ancestors 'none'" : "default-src 'none'; frame-ancestors 'none'";
    await next();
});

// Behind a reverse proxy / load balancer, trust X-Forwarded-For only from the listed proxy IPs so
// per-IP rate limits and audit IPs see the real client (an empty list means: do not trust the header).
var knownProxies = (app.Configuration["ForwardedHeaders:KnownProxies"] ?? "")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
if (knownProxies.Length > 0)
{
    var fwd = new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto };
    fwd.KnownIPNetworks.Clear();
    fwd.KnownProxies.Clear();
    foreach (var ip in knownProxies) fwd.KnownProxies.Add(System.Net.IPAddress.Parse(ip));
    app.UseForwardedHeaders(fwd);
}

app.UseCors("WebApp");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok", timezone = "Asia/Manila" }));

// Use the DI-registered manager: the static RecurringJob API throws here because
// JobStorage.Current is not initialised until the Hangfire server starts.
app.Services.GetRequiredService<IRecurringJobManager>().AddOrUpdate<StockReservationCleanupJob>(
    "release-expired-reservations",
    job => job.ReleaseExpiredAsync(CancellationToken.None),
    "*/5 * * * *"
);

app.Run();

public partial class Program { }

