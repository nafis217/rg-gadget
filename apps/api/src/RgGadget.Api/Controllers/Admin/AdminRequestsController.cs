using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.Interfaces;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers.Admin;

/// <summary>Customer-submitted requests: trade-ins, warranty claims, privacy (DPA) requests and restock alerts.</summary>
[Route("api/v1/admin/requests")]
[Authorize(Policy = "ManageSupport")]
public class AdminRequestsController : AdminControllerBase
{
    private static readonly Dictionary<string, string[]> Statuses = new()
    {
        ["trade-in"] = ["Submitted", "Quoted", "Accepted", "Rejected", "Completed"],
        ["warranty"] = ["Open", "Inspecting", "Approved", "Rejected", "Resolved"],
        ["privacy"] = ["Pending", "InProgress", "Completed", "Rejected"],
    };

    public AdminRequestsController(RgGadgetDbContext db, IAuditService audit) : base(db, audit) { }

    [HttpGet]
    public async Task<ActionResult<object>> List(CancellationToken ct) => Ok(new
    {
        statuses = Statuses,
        tradeIns = await Db.TradeInRequests.OrderByDescending(r => r.CreatedAt).Take(100).ToListAsync(ct),
        warrantyClaims = await Db.WarrantyClaims.OrderByDescending(r => r.CreatedAt).Take(100).ToListAsync(ct),
        privacyRequests = await Db.DataPrivacyRequests.OrderByDescending(r => r.CreatedAt).Take(100)
            .Select(r => new { r.Id, r.Email, r.RequestType, r.Status, r.Notes, r.CreatedAt, r.CompletedAt }).ToListAsync(ct),
        backInStock = await Db.BackInStockSubscriptions.Where(b => b.NotifiedAt == null)
            .OrderByDescending(b => b.CreatedAt).Take(100)
            .Join(Db.ProductVariants, b => b.VariantId, v => v.Id, (b, v) => new { b.Id, b.Email, v.Sku, Product = v.Product.Name, b.CreatedAt })
            .ToListAsync(ct)
    });

    [HttpPatch("{type}/{id:guid}")]
    public async Task<IActionResult> SetStatus(string type, Guid id, [FromBody] SetRequestStatusDto dto, CancellationToken ct)
    {
        if (!Statuses.TryGetValue(type, out var allowed)) return NotFound();
        if (!allowed.Contains(dto.Status)) return Invalid($"Status must be one of: {string.Join(", ", allowed)}.");

        string? before;
        switch (type)
        {
            case "trade-in":
                var tradeIn = await Db.TradeInRequests.FindAsync([id], ct);
                if (tradeIn == null) return NotFound();
                before = tradeIn.Status;
                tradeIn.Status = dto.Status;
                if (dto.EstimatedPhp is > 0) tradeIn.EstimatedPhp = dto.EstimatedPhp;
                break;
            case "warranty":
                var claim = await Db.WarrantyClaims.FindAsync([id], ct);
                if (claim == null) return NotFound();
                before = claim.Status;
                claim.Status = dto.Status;
                break;
            default:
                var dpa = await Db.DataPrivacyRequests.FindAsync([id], ct);
                if (dpa == null) return NotFound();
                before = dpa.Status;
                dpa.Status = dto.Status;
                dpa.ProcessedById = ActorId;
                dpa.CompletedAt = dto.Status is "Completed" or "Rejected" ? DateTimeOffset.UtcNow : null;
                break;
        }
        await Db.SaveChangesAsync(ct);
        await AuditAsync("Request.StatusChanged", type, id.ToString(), new { status = before }, new { dto.Status, dto.EstimatedPhp }, ct);
        return NoContent();
    }
}

public record SetRequestStatusDto(string Status, decimal? EstimatedPhp);
