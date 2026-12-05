using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RgGadget.Application.Interfaces;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers.Admin;

/// <summary>
/// Shared plumbing for back-office controllers: every route requires an admin role
/// (individual actions narrow this with stricter policies) and every change is audited.
/// </summary>
[ApiController]
[Authorize(Policy = "AdminAny")]
public abstract partial class AdminControllerBase : ControllerBase
{
    protected readonly RgGadgetDbContext Db;
    private readonly IAuditService _audit;

    protected AdminControllerBase(RgGadgetDbContext db, IAuditService audit)
    {
        Db = db;
        _audit = audit;
    }

    protected Guid? ActorId =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    protected string? ActorEmail => User.FindFirstValue(ClaimTypes.Email);

    protected Task AuditAsync(string action, string entityType, string entityId, object? before, object? after, CancellationToken ct) =>
        _audit.LogAsync(ActorId, ActorEmail, action, entityType, entityId, before, after,
            HttpContext.Connection.RemoteIpAddress?.ToString(), ct);

    protected static BadRequestObjectResult Invalid(string message) => new(new { message });

    protected static bool IsHexColor(string? value) => value != null && HexColorRegex().IsMatch(value);

    protected static string Slugify(string value) =>
        SlugRegex().Replace(value.Trim().ToLowerInvariant(), "-").Trim('-');

    [GeneratedRegex("^#[0-9A-Fa-f]{6}$")]
    private static partial Regex HexColorRegex();

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex SlugRegex();
}
