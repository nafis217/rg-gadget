using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.Interfaces;
using RgGadget.Domain;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;
using RgGadget.Infrastructure.Services;

namespace RgGadget.Api.Controllers.Admin;

[Route("api/v1/admin")]
public class AdminDashboardController : AdminControllerBase
{
    public AdminDashboardController(RgGadgetDbContext db, IAuditService audit) : base(db, audit) { }

    [HttpGet("dashboard")]
    public async Task<ActionResult<object>> GetDashboard([FromQuery] int days = 30, CancellationToken ct = default)
    {
        days = Math.Clamp(days, 1, 365);
        var since = DateTimeOffset.UtcNow.AddDays(-days);

        var orders = Db.Orders.Where(o => o.CreatedAt >= since);
        var counted = orders.Where(o => o.Status != OrderStatuses.Cancelled);
        var totalSales = await counted.SumAsync(o => (decimal?)o.TotalPhp, ct) ?? 0m;
        var orderCount = await counted.CountAsync(ct);

        var byStatus = await orders.GroupBy(o => o.Status)
            .Select(g => new { status = g.Key, count = g.Count() })
            .ToListAsync(ct);

        var pendingVerifications = await Db.Payments.CountAsync(p => p.Status == "AwaitingVerification", ct);

        var lowStock = await Db.InventoryItems
            .Where(i => (i.QuantityOnHand - i.QuantityReserved) <= i.ReorderLevel)
            .Select(i => new
            {
                i.Variant.Sku,
                product = i.Variant.Product.Name,
                variant = i.Variant.Title,
                available = i.QuantityOnHand - i.QuantityReserved,
                i.ReorderLevel
            })
            .OrderBy(i => i.available)
            .ToListAsync(ct);

        var recentOrders = await Db.Orders.OrderByDescending(o => o.CreatedAt).Take(5)
            .Select(o => new { o.Id, o.OrderNumber, o.Status, o.TotalPhp, o.CreatedAt })
            .ToListAsync(ct);

        return Ok(new
        {
            days,
            totalSalesPhp = totalSales,
            orderCount,
            averageOrderPhp = orderCount > 0 ? Math.Round(totalSales / orderCount, 2) : 0m,
            ordersByStatus = byStatus,
            pendingVerifications,
            lowStock,
            recentOrders
        });
    }

    // Contains customer PII: restricted to order-handling roles, not every admin role.
    [Authorize(Policy = "ManageOrders")]
    [HttpGet("reports/orders.csv")]
    public async Task<IActionResult> ExportOrdersCsv([FromQuery] int days = 365, CancellationToken ct = default)
    {
        var since = DateTimeOffset.UtcNow.AddDays(-Math.Clamp(days, 1, 3650));
        var orders = await Db.Orders.Where(o => o.CreatedAt >= since).OrderByDescending(o => o.CreatedAt).ToListAsync(ct);
        var sb = new StringBuilder();
        sb.AppendLine("OrderNumber,Email,Mobile,Courier,Status,TotalPhp,CreatedAt");
        foreach (var o in orders)
        {
            sb.AppendLine(string.Join(',',
                Csv(o.OrderNumber), Csv(o.CustomerEmail), Csv(o.CustomerMobile), Csv(o.CourierMethod),
                Csv(o.Status), o.TotalPhp.ToString("F2", CultureInfo.InvariantCulture), o.CreatedAt.ToString("O")));
        }
        await AuditAsync("Report.OrdersExported", "Order", "*", null, new { days, count = orders.Count }, ct);
        return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", "rg-gadget-orders.csv");
    }

    [Authorize(Policy = "ManageSettings")]
    [HttpGet("audit-logs")]
    public async Task<ActionResult<IEnumerable<AuditLog>>> GetAuditLogs(CancellationToken ct)
        => Ok(await Db.AuditLogs.OrderByDescending(a => a.CreatedAt).Take(100).ToListAsync(ct));

    [Authorize(Policy = "ManageSettings")]
    [HttpGet("settings/store")]
    public async Task<ActionResult<StoreSettingsDto>> GetStoreSettings(CancellationToken ct)
        => Ok(await LoadStoreSettingsAsync(ct));

    private async Task<StoreSettingsDto> LoadStoreSettingsAsync(CancellationToken ct)
    {
        var rows = await Db.StoreSettings.ToDictionaryAsync(s => s.Key, s => s.ValueJson, ct);
        string Text(string key) => StoreSettingsReader.ReadValue(rows.GetValueOrDefault(key)) ?? "";
        return new StoreSettingsDto(
            Text(StoreSettingKeys.LegalName), Text(StoreSettingKeys.DtiNumber), Text(StoreSettingKeys.StoreAddress),
            Text(StoreSettingKeys.Phone), Text(StoreSettingKeys.Email), Text(StoreSettingKeys.WarrantyTerms),
            await StoreSettingsReader.GetAmountAsync(Db, StoreSettingKeys.CodMaxPhp, 25000m, ct),
            await StoreSettingsReader.GetAmountAsync(Db, StoreSettingKeys.FreeShippingThresholdPhp, 5000m, ct),
            Text(StoreSettingKeys.BankTransferInstructions));
    }

    [Authorize(Policy = "ManageSettings")]
    [HttpPut("settings/store")]
    public async Task<IActionResult> UpdateStoreSettings([FromBody] StoreSettingsDto dto, CancellationToken ct)
    {
        var texts = new Dictionary<string, string>
        {
            [StoreSettingKeys.LegalName] = dto.LegalName,
            [StoreSettingKeys.DtiNumber] = dto.DtiNumber,
            [StoreSettingKeys.StoreAddress] = dto.StoreAddress,
            [StoreSettingKeys.Phone] = dto.Phone,
            [StoreSettingKeys.Email] = dto.Email,
            [StoreSettingKeys.WarrantyTerms] = dto.WarrantyTerms,
            [StoreSettingKeys.BankTransferInstructions] = dto.BankTransferInstructions ?? "",
        };
        if (texts.Values.Any(v => v.Length > 2000))
            return Invalid("Each text setting must be 2000 characters or fewer.");
        if (dto.CodMaxPhp < 0 || dto.CodMaxPhp > 10_000_000 || dto.FreeShippingThresholdPhp < 0 || dto.FreeShippingThresholdPhp > 10_000_000)
            return Invalid("Amounts must be between 0 and 10,000,000.");

        var before = await LoadStoreSettingsAsync(ct);
        foreach (var (key, value) in texts)
            await UpsertAsync(key, key.Split('.')[0], StoreSettingsReader.ValueJson(value.Trim()), ct);
        await UpsertAsync(StoreSettingKeys.CodMaxPhp, "Payments", StoreSettingsReader.AmountJson(dto.CodMaxPhp), ct);
        await UpsertAsync(StoreSettingKeys.FreeShippingThresholdPhp, "Shipping", StoreSettingsReader.AmountJson(dto.FreeShippingThresholdPhp), ct);
        await Db.SaveChangesAsync(ct);

        await AuditAsync("Settings.StoreUpdated", "StoreSetting", "store", before, dto, ct);
        return NoContent();
    }

    private async Task UpsertAsync(string key, string group, string valueJson, CancellationToken ct)
    {
        var setting = await Db.StoreSettings.FindAsync([key], ct);
        if (setting == null)
        {
            Db.StoreSettings.Add(new StoreSetting { Key = key, GroupName = group, ValueJson = valueJson });
            return;
        }
        setting.ValueJson = valueJson;
        setting.UpdatedAt = DateTimeOffset.UtcNow;
    }

    /// <summary>
    /// RFC 4180 quoting plus spreadsheet formula-injection defence: customer-controlled values
    /// starting with = + - @ (or tab/CR) are prefixed with ' so Excel/Sheets treat them as text.
    /// </summary>
    private static string Csv(string? value)
    {
        var v = value ?? string.Empty;
        if (v.Length > 0 && "=+-@\t\r".Contains(v[0])) v = "'" + v;
        return "\"" + v.Replace("\"", "\"\"") + "\"";
    }
}

public record StoreSettingsDto(
    string LegalName, string DtiNumber, string StoreAddress, string Phone, string Email, string WarrantyTerms,
    decimal CodMaxPhp, decimal FreeShippingThresholdPhp, string? BankTransferInstructions = "");
