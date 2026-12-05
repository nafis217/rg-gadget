using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Api.Validation;
using RgGadget.Application.Interfaces;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers.Admin;

[Route("api/v1/admin/inventory")]
[Authorize(Policy = "ManageInventory")]
public class AdminInventoryController : AdminControllerBase
{
    public AdminInventoryController(RgGadgetDbContext db, IAuditService audit) : base(db, audit) { }

    [HttpGet]
    public async Task<ActionResult<object>> List(CancellationToken ct)
    {
        var items = await Db.InventoryItems
            .OrderBy(i => i.Variant.Product.Name).ThenBy(i => i.Variant.Sku)
            .Select(i => new
            {
                i.Id, i.Variant.Sku, Product = i.Variant.Product.Name, Variant = i.Variant.Title, Location = i.Location.Code,
                i.QuantityOnHand, i.QuantityReserved, Available = i.QuantityOnHand - i.QuantityReserved, i.ReorderLevel
            })
            .ToListAsync(ct);
        return Ok(items);
    }

    /// <summary>Adjusts on-hand stock (received goods, damage, count corrections). Never below what is reserved.</summary>
    [HttpPost("{id:guid}/adjust")]
    public async Task<IActionResult> Adjust(Guid id, [FromBody] AdjustStockDto dto, CancellationToken ct)
    {
        if (dto.Delta == 0 || Math.Abs(dto.Delta) > 10_000) return Invalid("Delta must be between -10,000 and 10,000 and not zero.");
        if (!Input.IsText(dto.Reason, 200)) return Invalid("A reason is required (max 200 characters).");

        var item = await Db.InventoryItems.FindAsync([id], ct);
        if (item == null) return NotFound();
        if (item.QuantityOnHand + dto.Delta < item.QuantityReserved)
            return Invalid($"On-hand stock cannot drop below the {item.QuantityReserved} unit(s) reserved for open orders.");

        var before = item.QuantityOnHand;
        item.QuantityOnHand += dto.Delta;
        Db.InventoryAdjustments.Add(new InventoryAdjustment
        {
            InventoryItemId = item.Id, Delta = dto.Delta, Reason = dto.Reason.Trim(), ActorUserId = ActorId
        });

        try
        {
            await Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(new { message = "Stock changed while you were editing. Refresh and try again." });
        }

        await AuditAsync("Inventory.Adjusted", "InventoryItem", item.Id.ToString(),
            new { quantityOnHand = before }, new { quantityOnHand = item.QuantityOnHand, dto.Delta, dto.Reason }, ct);
        return Ok(new { item.Id, item.QuantityOnHand, item.QuantityReserved, Available = item.AvailableQuantity });
    }

    [HttpPatch("{id:guid}")]
    public async Task<IActionResult> UpdateReorderLevel(Guid id, [FromBody] UpdateReorderLevelDto dto, CancellationToken ct)
    {
        if (dto.ReorderLevel is < 0 or > 10_000) return Invalid("Reorder level must be between 0 and 10,000.");
        var item = await Db.InventoryItems.FindAsync([id], ct);
        if (item == null) return NotFound();
        var before = item.ReorderLevel;
        item.ReorderLevel = dto.ReorderLevel;
        await Db.SaveChangesAsync(ct);
        await AuditAsync("Inventory.ReorderLevelChanged", "InventoryItem", item.Id.ToString(), new { reorderLevel = before }, new { dto.ReorderLevel }, ct);
        return NoContent();
    }
}

public record AdjustStockDto(int Delta, string Reason);
public record UpdateReorderLevelDto(int ReorderLevel);
