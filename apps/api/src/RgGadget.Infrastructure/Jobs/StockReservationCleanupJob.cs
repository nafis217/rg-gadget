using Microsoft.EntityFrameworkCore;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Infrastructure.Jobs;

public class StockReservationCleanupJob
{
    private readonly RgGadgetDbContext _db;

    public StockReservationCleanupJob(RgGadgetDbContext db) => _db = db;

    public async Task ReleaseExpiredAsync(CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        var expired = await _db.StockReservations
            .Include(r => r.InventoryItem)
            .Where(r => r.Status == "Active" && r.ExpiresAt <= now)
            .ToListAsync(ct);

        foreach (var res in expired)
        {
            res.Status = "Expired";
            res.InventoryItem.QuantityReserved = Math.Max(0, res.InventoryItem.QuantityReserved - res.Quantity);
        }

        if (expired.Count > 0)
        {
            await _db.SaveChangesAsync(ct);
        }
    }
}

