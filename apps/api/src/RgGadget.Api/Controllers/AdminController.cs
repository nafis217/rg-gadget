using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RgGadget.Application.Interfaces;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers;

[ApiController]
[Route("api/v1/admin")]
[Authorize(Policy = "AdminAny")]
public class AdminController : ControllerBase
{
    private readonly RgGadgetDbContext _db;
    private readonly IAuditService _audit;

    public AdminController(RgGadgetDbContext db, IAuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<object>> GetDashboard(CancellationToken ct)
    {
        var totalSales = await _db.Orders.Where(o => o.Status != "Cancelled").SumAsync(o => (decimal?)o.TotalPhp, ct) ?? 0m;
        var orderCount = await _db.Orders.CountAsync(ct);
        var avgOrder = orderCount > 0 ? Math.Round(totalSales / orderCount, 2) : 0m;
        var lowStock = await _db.InventoryItems
            .Include(i => i.Variant).ThenInclude(v => v.Product)
            .Where(i => (i.QuantityOnHand - i.QuantityReserved) <= i.ReorderLevel)
            .Select(i => new { i.Variant.Sku, Product = i.Variant.Product.Name, Available = i.QuantityOnHand - i.QuantityReserved, i.ReorderLevel })
            .ToListAsync(ct);

        return Ok(new { totalSalesPhp = totalSales, orderCount, averageOrderPhp = avgOrder, lowStock });
    }

    [Authorize(Policy = "ManageOrders")]
    [HttpPatch("orders/{id:guid}/status")]
    public async Task<IActionResult> UpdateOrderStatus(Guid id, [FromBody] UpdateOrderStatusDto dto, CancellationToken ct)
    {
        if (!OrderStatuses.All.Contains(dto.Status))
            return BadRequest(new { message = $"Unknown status. Allowed: {string.Join(", ", OrderStatuses.All)}." });

        var order = await _db.Orders.FindAsync([id], ct);
        if (order == null) return NotFound();

        var prev = order.Status;
        order.Status = dto.Status;
        order.UpdatedAt = DateTimeOffset.UtcNow;

        var actorId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : (Guid?)null;
        _db.OrderStatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = prev,
            ToStatus = dto.Status,
            Note = dto.Note,
            ActorUserId = actorId
        });
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(actorId, User.FindFirstValue(ClaimTypes.Email), "Order.StatusChanged", "Order", order.Id.ToString(), new { status = prev }, new { status = dto.Status }, ct: ct);
        return Ok(new { order.Id, order.Status });
    }

    [Authorize(Policy = "ManageSettings")]
    [HttpGet("settings")]
    public async Task<ActionResult<IEnumerable<StoreSetting>>> GetSettings(CancellationToken ct)
        => Ok(await _db.StoreSettings.OrderBy(s => s.GroupName).ThenBy(s => s.Key).ToListAsync(ct));

    [Authorize(Policy = "ManageSettings")]
    [HttpPut("settings/{key}")]
    public async Task<IActionResult> UpsertSetting(string key, [FromBody] UpsertSettingDto dto, CancellationToken ct)
    {
        try
        {
            using var _ = System.Text.Json.JsonDocument.Parse(dto.ValueJson);
        }
        catch (System.Text.Json.JsonException)
        {
            return BadRequest(new { message = "ValueJson must be valid JSON." });
        }

        var setting = await _db.StoreSettings.FindAsync([key], ct);
        if (setting == null)
        {
            setting = new StoreSetting { Key = key, GroupName = dto.GroupName, ValueJson = dto.ValueJson };
            _db.StoreSettings.Add(setting);
        }
        else
        {
            setting.GroupName = dto.GroupName;
            setting.ValueJson = dto.ValueJson;
            setting.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await _db.SaveChangesAsync(ct);

        var actorId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : (Guid?)null;
        await _audit.LogAsync(actorId, User.FindFirstValue(ClaimTypes.Email), "Setting.Upserted", "StoreSetting", key, after: new { dto.GroupName, dto.ValueJson }, ct: ct);
        return Ok(setting);
    }

    [Authorize(Policy = "ManageSettings")]
    [HttpGet("audit-logs")]
    public async Task<ActionResult<IEnumerable<AuditLog>>> GetAuditLogs(CancellationToken ct)
        => Ok(await _db.AuditLogs.OrderByDescending(a => a.CreatedAt).Take(100).ToListAsync(ct));

    // Contains customer PII: restrict to order-handling roles, not every admin role.
    [Authorize(Policy = "ManageOrders")]
    [HttpGet("reports/orders.csv")]
    public async Task<IActionResult> ExportOrdersCsv(CancellationToken ct)
    {
        var orders = await _db.Orders.OrderByDescending(o => o.CreatedAt).ToListAsync(ct);
        var sb = new StringBuilder();
        sb.AppendLine("OrderNumber,Email,Mobile,Courier,Status,TotalPhp,CreatedAt");
        foreach (var o in orders)
        {
            sb.AppendLine(string.Join(',',
                Csv(o.OrderNumber), Csv(o.CustomerEmail), Csv(o.CustomerMobile), Csv(o.CourierMethod),
                Csv(o.Status), o.TotalPhp.ToString("F2", System.Globalization.CultureInfo.InvariantCulture), o.CreatedAt.ToString("O")));
        }
        return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", "rg-gadget-orders.csv");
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

public static class OrderStatuses
{
    public static readonly string[] All = ["Pending", "Paid", "Packing", "Shipped", "Delivered", "Cancelled", "Returned"];
}

public record UpdateOrderStatusDto(string Status, string? Note);
public record UpsertSettingDto(string GroupName, string ValueJson);

[ApiController]
[Route("api/v1/privacy")]
public class PrivacyController : ControllerBase
{
    private readonly RgGadgetDbContext _db;

    public PrivacyController(RgGadgetDbContext db) => _db = db;

    private static readonly string[] RequestTypes = ["Export", "Deletion", "ConsentWithdraw"];

    [EnableRateLimiting("sensitive")]
    [HttpPost("requests")]
    public async Task<IActionResult> SubmitDpaRequest([FromBody] DpaRequestDto dto, CancellationToken ct)
    {
        var email = dto.Email.Trim();
        if (email.Length > 254 || !System.Net.Mail.MailAddress.TryCreate(email, out _))
            return BadRequest(new { message = "A valid email address is required." });
        if (!RequestTypes.Contains(dto.RequestType))
            return BadRequest(new { message = $"RequestType must be one of: {string.Join(", ", RequestTypes)}." });
        if (dto.Notes is { Length: > 2000 })
            return BadRequest(new { message = "Notes must be 2000 characters or fewer." });

        var req = new DataPrivacyRequest
        {
            Email = email,
            RequestType = dto.RequestType,
            Notes = dto.Notes
        };
        _db.DataPrivacyRequests.Add(req);
        await _db.SaveChangesAsync(ct);
        return Ok(new { req.Id, req.Status, message = "Your Data Privacy Act of 2012 request has been logged." });
    }
}

public record DpaRequestDto(string Email, string RequestType, string? Notes);

