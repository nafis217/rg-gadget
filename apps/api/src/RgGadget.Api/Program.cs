using System.Text;
using System.Threading.RateLimiting;
using Hangfire;
using Microsoft.AspNetCore.Authentication.JwtBearer;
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
if (!isDev)
{
    if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret == DevJwtSecret || jwtSecret.StartsWith("CHANGE_ME", StringComparison.Ordinal) || Encoding.UTF8.GetByteCount(jwtSecret) < 32)
        throw new InvalidOperationException("Jwt:AccessTokenSecret must be set to a unique random value of at least 32 bytes outside Development.");
    foreach (var gw in new[] { "PayMongo", "Xendit", "HitPay" })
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
    builder.Services.AddDbContext<RgGadgetDbContext>(opt => opt.UseInMemoryDatabase("RgGadgetDevDb"));
}

// Application & Infrastructure Services
builder.Services.AddScoped<ITokenService, JwtTokenService>();
builder.Services.AddScoped<ITotpService, TotpService>();
builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<IFileStorageService>(_ => new LocalFileStorageService());
builder.Services.AddScoped<IPricingService, PricingService>();
builder.Services.AddScoped<ICheckoutService, CheckoutService>();
builder.Services.AddScoped<StockReservationCleanupJob>();

// Payment Gateways behind IPaymentGateway
builder.Services.AddSingleton<IPaymentGateway>(sp => new SandboxPaymentGateway("PayMongo", sp.GetRequiredService<IConfiguration>(), allowSandboxSecret: isDev));
builder.Services.AddSingleton<IPaymentGateway>(sp => new SandboxPaymentGateway("Xendit", sp.GetRequiredService<IConfiguration>(), allowSandboxSecret: isDev));
builder.Services.AddSingleton<IPaymentGateway>(sp => new SandboxPaymentGateway("HitPay", sp.GetRequiredService<IConfiguration>(), allowSandboxSecret: isDev));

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
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx => PerIp(ctx, 120));
    options.AddPolicy("sensitive", ctx => PerIp(ctx, 30)); // checkout, spin wheel, privacy requests
    options.AddPolicy("auth", ctx => PerIp(ctx, 10));      // login / register / refresh / 2FA brute force
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("WebApp", policy =>
    {
        var origin = builder.Configuration["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000";
        policy.WithOrigins(origin).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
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
    // The well-known demo admin password is only ever seeded in Development.
    var adminPassword = isDev ? DemoSeeder.DemoAdminPassword : app.Configuration["Seed:AdminPassword"];
    await DemoSeeder.SeedAsync(db, adminPassword);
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

