using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using RgGadget.Api.Validation;
using RgGadget.Application.Validation;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Api.Controllers;

/// <summary>Public customer-service forms. Each is reviewed by staff in Admin → Customer Requests.</summary>
[ApiController]
[Route("api/v1")]
[EnableRateLimiting("sensitive")]
public class SupportController : ControllerBase
{
    private static readonly string[] PrivacyRequestTypes = ["Export", "Deletion", "ConsentWithdraw"];
    private readonly RgGadgetDbContext _db;

    public SupportController(RgGadgetDbContext db) => _db = db;

    [HttpPost("privacy/requests")]
    public async Task<IActionResult> SubmitPrivacyRequest([FromBody] DpaRequestDto dto, CancellationToken ct)
    {
        var email = dto.Email.Trim();
        if (!Input.IsEmail(email)) return Bad("A valid email address is required.");
        if (!PrivacyRequestTypes.Contains(dto.RequestType))
            return Bad($"RequestType must be one of: {string.Join(", ", PrivacyRequestTypes)}.");
        if (!Input.IsOptionalText(dto.Notes, 2000)) return Bad("Notes must be 2000 characters or fewer.");

        var req = new DataPrivacyRequest { Email = email, RequestType = dto.RequestType, Notes = dto.Notes?.Trim() };
        _db.DataPrivacyRequests.Add(req);
        await _db.SaveChangesAsync(ct);
        return Ok(new { req.Id, req.Status, message = "Your Data Privacy Act of 2012 request has been logged." });
    }

    [HttpPost("support/trade-in")]
    public async Task<IActionResult> SubmitTradeIn([FromBody] TradeInDto dto, CancellationToken ct)
    {
        if (!Input.IsText(dto.CustomerName, 120)) return Bad("Full name is required (max 120 characters).");
        if (!Input.IsEmail(dto.CustomerEmail)) return Bad("A valid email address is required.");
        if (!Input.IsPhMobile(dto.CustomerMobile)) return Bad("Mobile must be a valid Philippine number (+63 9XX XXX XXXX).");
        if (!Input.IsText(dto.DeviceModel, 120)) return Bad("Device model is required (max 120 characters).");
        if (!Input.IsText(dto.ConditionNotes, 2000)) return Bad("Condition notes are required (max 2000 characters).");

        var req = new TradeInRequest
        {
            CustomerName = dto.CustomerName.Trim(), CustomerEmail = dto.CustomerEmail.Trim(),
            CustomerMobile = PhilippinesValidation.NormalizeMobile(dto.CustomerMobile),
            DeviceModel = dto.DeviceModel.Trim(), ConditionNotes = dto.ConditionNotes.Trim()
        };
        _db.TradeInRequests.Add(req);
        await _db.SaveChangesAsync(ct);
        return Ok(new { req.Id, req.Status });
    }

    [HttpPost("support/warranty")]
    public async Task<IActionResult> SubmitWarrantyClaim([FromBody] WarrantyClaimDto dto, CancellationToken ct)
    {
        if (!Input.IsText(dto.OrderNumber, 40)) return Bad("Order number is required.");
        if (!Input.IsOptionalText(dto.SerialOrImei, 64)) return Bad("Serial / IMEI is too long.");
        if (!Input.IsEmail(dto.CustomerEmail)) return Bad("A valid email address is required.");
        if (!Input.IsPhMobile(dto.CustomerMobile)) return Bad("Mobile must be a valid Philippine number (+63 9XX XXX XXXX).");
        if (!Input.IsText(dto.IssueSummary, 2000)) return Bad("Please describe the issue (max 2000 characters).");

        var claim = new WarrantyClaim
        {
            OrderNumber = dto.OrderNumber.Trim().ToUpperInvariant(), SerialOrImei = dto.SerialOrImei?.Trim(),
            CustomerEmail = dto.CustomerEmail.Trim(), CustomerMobile = PhilippinesValidation.NormalizeMobile(dto.CustomerMobile),
            IssueSummary = dto.IssueSummary.Trim()
        };
        _db.WarrantyClaims.Add(claim);
        await _db.SaveChangesAsync(ct);
        return Ok(new { claim.Id, claim.Status });
    }

    private BadRequestObjectResult Bad(string message) => BadRequest(new { message });
}

public record DpaRequestDto(string Email, string RequestType, string? Notes);
public record TradeInDto(string CustomerName, string CustomerEmail, string CustomerMobile, string DeviceModel, string ConditionNotes);
public record WarrantyClaimDto(string OrderNumber, string? SerialOrImei, string CustomerEmail, string CustomerMobile, string IssueSummary);
