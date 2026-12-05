using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers;

/// <summary>The signed-in customer's own data.</summary>
[ApiController]
[Route("api/v1/account")]
[Authorize]
public class AccountController : ControllerBase
{
    private readonly RgGadgetDbContext _db;

    public AccountController(RgGadgetDbContext db) => _db = db;

    /// <summary>Orders placed while signed in. Guest orders are not merged by email, since emails are unverified.</summary>
    [HttpGet("orders")]
    public async Task<ActionResult<object>> GetOrders(CancellationToken ct)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)) return Unauthorized();

        var orders = await _db.Orders
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAt).Take(50)
            .Select(o => new
            {
                o.OrderNumber, o.Status, o.TotalPhp, o.CreatedAt, o.CustomerEmail,
                Items = o.Items.Select(i => new { i.ProductName, i.VariantTitle, i.Quantity })
            })
            .ToListAsync(ct);
        return Ok(orders);
    }
}
