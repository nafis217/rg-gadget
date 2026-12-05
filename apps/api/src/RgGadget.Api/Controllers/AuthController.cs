using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using System.Net.Mail;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Security;

namespace RgGadget.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    // Verified against when the email is unknown, so response time does not reveal which emails exist.
    private static readonly string DummyHash = PasswordHasher.Hash(Guid.NewGuid().ToString());

    private readonly RgGadgetDbContext _db;
    private readonly ITokenService _tokens;
    private readonly ITotpService _totp;
    private readonly IAuditService _audit;
    private readonly IConfiguration _config;

    public AuthController(RgGadgetDbContext db, ITokenService tokens, ITotpService totp, IAuditService audit, IConfiguration config)
    {
        _db = db;
        _tokens = tokens;
        _totp = totp;
        _audit = audit;
        _config = config;
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req, CancellationToken ct)
    {
        var norm = req.Email.Trim().ToUpperInvariant();
        var user = await _db.Users
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.NormalizedEmail == norm && u.IsActive, ct);

        var passwordOk = PasswordHasher.Verify(req.Password, user?.PasswordHash ?? DummyHash);
        if (user == null || !passwordOk)
            return Unauthorized(new { message = "Invalid email or password." });

        // Transparently upgrade legacy / weaker hashes on successful login.
        if (PasswordHasher.NeedsRehash(user.PasswordHash))
            user.PasswordHash = PasswordHasher.Hash(req.Password);

        if (user.TwoFactorEnabled)
        {
            if (string.IsNullOrWhiteSpace(req.TotpCode))
                return Ok(new AuthResponse(user.Id, user.Email, user.FullName, Array.Empty<string>(), RequiresTwoFactor: true));

            if (string.IsNullOrEmpty(user.TwoFactorSecret) || !_totp.VerifyCode(user.TwoFactorSecret, req.TotpCode))
                return Unauthorized(new { message = "Invalid 2FA verification code." });
        }

        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToArray();
        await IssueAuthCookiesAsync(user, roles, ct);

        user.LastLoginAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(user.Id, user.Email, "Auth.Login", "User", user.Id.ToString(), ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString(), ct: ct);

        return Ok(new AuthResponse(user.Id, user.Email, user.FullName, roles));
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest req, CancellationToken ct)
    {
        var email = req.Email.Trim();
        if (email.Length > 254 || !MailAddress.TryCreate(email, out var addr) || addr.Address != email)
            return BadRequest(new { message = "A valid email address is required." });
        if (req.Password.Length < PasswordHasher.MinPasswordLength || req.Password.Length > PasswordHasher.MaxPasswordLength)
            return BadRequest(new { message = $"Password must be {PasswordHasher.MinPasswordLength}-{PasswordHasher.MaxPasswordLength} characters." });
        if (string.IsNullOrWhiteSpace(req.FullName) || req.FullName.Trim().Length > 120)
            return BadRequest(new { message = "Full name is required (max 120 characters)." });

        var norm = email.ToUpperInvariant();
        if (await _db.Users.AnyAsync(u => u.NormalizedEmail == norm, ct))
            return Conflict(new { message = "An account with this email already exists." });

        var customerRole = await _db.Roles.FirstAsync(r => r.Name == RoleNames.Customer, ct);
        var user = new User
        {
            Email = email,
            NormalizedEmail = norm,
            PasswordHash = PasswordHasher.Hash(req.Password),
            FullName = req.FullName.Trim(),
            MobileNumber = req.MobileNumber
        };
        _db.Users.Add(user);
        _db.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = customerRole.Id });
        await _db.SaveChangesAsync(ct);

        var roles = new[] { RoleNames.Customer };
        await IssueAuthCookiesAsync(user, roles, ct);

        return Ok(new AuthResponse(user.Id, user.Email, user.FullName, roles));
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponse>> Refresh(CancellationToken ct)
    {
        if (!Request.Cookies.TryGetValue("rg_refresh", out var rawRefresh))
            return Unauthorized();

        var hash = _tokens.HashToken(rawRefresh);
        var token = await _db.RefreshTokens
            .Include(t => t.User).ThenInclude(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (token == null)
            return Unauthorized();

        // A rotated-out token being presented again means it was stolen (or the client is replaying):
        // revoke every live session for that user.
        if (token.RevokedAt != null && token.ReplacedById != null)
        {
            var live = await _db.RefreshTokens
                .Where(t => t.UserId == token.UserId && t.RevokedAt == null)
                .ToListAsync(ct);
            foreach (var t in live) t.RevokedAt = DateTimeOffset.UtcNow;
            await _db.SaveChangesAsync(ct);
            await _audit.LogAsync(token.UserId, token.User.Email, "Auth.RefreshTokenReuse", "User", token.UserId.ToString(),
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString(), ct: ct);
            ClearAuthCookies();
            return Unauthorized();
        }

        if (!token.IsActive || !token.User.IsActive)
            return Unauthorized();

        token.RevokedAt = DateTimeOffset.UtcNow;
        var roles = token.User.UserRoles.Select(ur => ur.Role.Name).ToArray();
        await IssueAuthCookiesAsync(token.User, roles, ct, replacedToken: token);

        return Ok(new AuthResponse(token.User.Id, token.User.Email, token.User.FullName, roles));
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        if (Request.Cookies.TryGetValue("rg_refresh", out var rawRefresh))
        {
            var hash = _tokens.HashToken(rawRefresh);
            var token = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
            if (token != null)
            {
                token.RevokedAt = DateTimeOffset.UtcNow;
                await _db.SaveChangesAsync(ct);
            }
        }
        ClearAuthCookies();
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public ActionResult<object> Me()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var name = User.FindFirstValue(ClaimTypes.Name);
        var roles = User.FindAll(ClaimTypes.Role).Select(c => c.Value).ToArray();
        return Ok(new { userId, email, fullName = name, roles });
    }

    /// <summary>
    /// Step 1: generate a pending secret. 2FA is NOT enabled until /2fa/confirm proves the
    /// authenticator works; an already-enabled secret cannot be overwritten from a bare session.
    /// </summary>
    [Authorize(Policy = "AdminAny")]
    [HttpPost("2fa/setup")]
    public async Task<ActionResult<object>> Setup2Fa(CancellationToken ct)
    {
        var user = await GetCurrentUserAsync(ct);
        if (user == null) return NotFound();
        if (user.TwoFactorEnabled)
            return Conflict(new { message = "Two-factor authentication is already enabled." });

        user.TwoFactorSecret = _totp.GenerateSecret();
        await _db.SaveChangesAsync(ct);

        var label = Uri.EscapeDataString($"RGGadget:{user.Email}");
        return Ok(new { secret = user.TwoFactorSecret, otpAuthUri = $"otpauth://totp/{label}?secret={user.TwoFactorSecret}&issuer=RGGadget" });
    }

    /// <summary>Step 2: verify a code from the authenticator app, then enable 2FA.</summary>
    [Authorize(Policy = "AdminAny")]
    [HttpPost("2fa/confirm")]
    public async Task<IActionResult> Confirm2Fa([FromBody] Confirm2FaRequest req, CancellationToken ct)
    {
        var user = await GetCurrentUserAsync(ct);
        if (user == null) return NotFound();
        if (user.TwoFactorEnabled)
            return Conflict(new { message = "Two-factor authentication is already enabled." });
        if (string.IsNullOrEmpty(user.TwoFactorSecret) || !_totp.VerifyCode(user.TwoFactorSecret, req.Code))
            return BadRequest(new { message = "Invalid verification code." });

        user.TwoFactorEnabled = true;
        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(user.Id, user.Email, "Auth.TwoFactorEnabled", "User", user.Id.ToString(),
            ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString(), ct: ct);
        return NoContent();
    }

    private async Task<User?> GetCurrentUserAsync(CancellationToken ct)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)) return null;
        return await _db.Users.FindAsync([userId], ct);
    }

    private CookieOptions BaseCookieOptions() => new()
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        // Behind a TLS-terminating proxy Request.IsHttps is false, so allow forcing Secure via config.
        Secure = Request.IsHttps || _config.GetValue<bool>("Auth:RequireHttps"),
        Path = "/",
        // Set to the parent domain (e.g. "rggadget.ph") when the API is on a subdomain, so the web app's
        // route guard can see that a session exists. Leave empty for host-only cookies.
        Domain = string.IsNullOrWhiteSpace(_config["Auth:CookieDomain"]) || _config["Auth:CookieDomain"] == "localhost"
            ? null : _config["Auth:CookieDomain"]
    };

    private void ClearAuthCookies()
    {
        Response.Cookies.Delete("rg_access", BaseCookieOptions());
        Response.Cookies.Delete("rg_refresh", BaseCookieOptions());
    }

    private async Task IssueAuthCookiesAsync(User user, string[] roles, CancellationToken ct, RefreshToken? replacedToken = null)
    {
        var access = _tokens.GenerateAccessToken(user, roles);
        var (rawRefresh, refreshHash) = _tokens.GenerateRefreshToken();

        var accessMinutes = _config.GetValue("Jwt:AccessTokenMinutes", 15);
        var refreshDays = _config.GetValue("Jwt:RefreshTokenDays", 14);

        var newRefresh = new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refreshHash,
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(refreshDays),
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
            UserAgent = Request.Headers.UserAgent.ToString()
        };
        _db.RefreshTokens.Add(newRefresh);
        if (replacedToken != null) replacedToken.ReplacedById = newRefresh.Id;
        await _db.SaveChangesAsync(ct);

        var cookieOptions = BaseCookieOptions();
        Response.Cookies.Append("rg_access", access, new CookieOptions(cookieOptions) { Expires = DateTimeOffset.UtcNow.AddMinutes(accessMinutes) });
        Response.Cookies.Append("rg_refresh", rawRefresh, new CookieOptions(cookieOptions) { Expires = newRefresh.ExpiresAt });
    }
}

public record Confirm2FaRequest(string Code);
