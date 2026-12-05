using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Api.Validation;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Security;

namespace RgGadget.Api.Controllers.Admin;

/// <summary>Back-office accounts and roles. SuperAdmin only.</summary>
[Route("api/v1/admin/staff")]
[Authorize(Policy = "ManageStaff")]
public class AdminStaffController : AdminControllerBase
{
    public AdminStaffController(RgGadgetDbContext db, IAuditService audit) : base(db, audit) { }

    [HttpGet]
    public async Task<ActionResult<object>> List(CancellationToken ct)
    {
        var staff = await Db.Users
            .Where(u => u.UserRoles.Any(ur => RoleNames.AllAdminRoles.Contains(ur.Role.Name)))
            .OrderBy(u => u.Email)
            .Select(u => new
            {
                u.Id, u.Email, u.FullName, u.IsActive, u.TwoFactorEnabled, u.LastLoginAt,
                Roles = u.UserRoles.Select(ur => ur.Role.Name)
            })
            .ToListAsync(ct);
        return Ok(new { roles = RoleNames.AllAdminRoles, staff });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStaffDto dto, CancellationToken ct)
    {
        var email = dto.Email?.Trim() ?? "";
        if (!Input.IsEmail(email)) return Invalid("A valid email address is required.");
        if (!Input.IsText(dto.FullName, 120)) return Invalid("Full name is required (max 120 characters).");
        if (dto.Password.Length < PasswordHasher.MinPasswordLength || dto.Password.Length > PasswordHasher.MaxPasswordLength)
            return Invalid($"Password must be {PasswordHasher.MinPasswordLength}-{PasswordHasher.MaxPasswordLength} characters.");
        if (!RoleNames.AllAdminRoles.Contains(dto.Role)) return Invalid("Unknown role.");

        var norm = email.ToUpperInvariant();
        if (await Db.Users.AnyAsync(u => u.NormalizedEmail == norm, ct))
            return Conflict(new { message = "An account with this email already exists." });

        var role = await Db.Roles.FirstAsync(r => r.Name == dto.Role, ct);
        var user = new User
        {
            Email = email, NormalizedEmail = norm, FullName = dto.FullName.Trim(),
            PasswordHash = PasswordHasher.Hash(dto.Password), IsAdmin = true
        };
        Db.Users.Add(user);
        Db.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Staff.Created", "User", user.Id.ToString(), null, new { user.Email, dto.Role }, ct);
        return Ok(new { user.Id });
    }

    [HttpPatch("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateStaffDto dto, CancellationToken ct)
    {
        if (id == ActorId && (dto.IsActive == false || (dto.Role != null && dto.Role != RoleNames.SuperAdmin)))
            return Invalid("You cannot deactivate or demote your own account.");
        if (dto.Role != null && !RoleNames.AllAdminRoles.Contains(dto.Role)) return Invalid("Unknown role.");

        var user = await Db.Users.Include(u => u.UserRoles).ThenInclude(ur => ur.Role).FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user == null) return NotFound();
        var before = new { user.IsActive, Roles = user.UserRoles.Select(r => r.Role.Name).ToArray() };

        if (dto.IsActive.HasValue)
        {
            user.IsActive = dto.IsActive.Value;
            if (!dto.IsActive.Value)
            {
                // Kill existing sessions immediately rather than waiting for refresh tokens to expire.
                var tokens = await Db.RefreshTokens.Where(t => t.UserId == user.Id && t.RevokedAt == null).ToListAsync(ct);
                foreach (var t in tokens) t.RevokedAt = DateTimeOffset.UtcNow;
            }
        }
        if (dto.Role != null)
        {
            var adminLinks = user.UserRoles.Where(ur => RoleNames.AllAdminRoles.Contains(ur.Role.Name)).ToList();
            Db.UserRoles.RemoveRange(adminLinks);
            var role = await Db.Roles.FirstAsync(r => r.Name == dto.Role, ct);
            Db.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });
        }
        user.UpdatedAt = DateTimeOffset.UtcNow;
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Staff.Updated", "User", user.Id.ToString(), before, dto, ct);
        return NoContent();
    }
}

public record CreateStaffDto(string Email, string FullName, string Password, string Role);
public record UpdateStaffDto(bool? IsActive, string? Role);
