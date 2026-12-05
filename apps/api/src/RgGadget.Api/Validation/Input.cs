using System.Net.Mail;
using RgGadget.Application.Validation;

namespace RgGadget.Api.Validation;

/// <summary>Small, shared request-field checks for controllers.</summary>
public static class Input
{
    public static bool IsEmail(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 254) return false;
        var trimmed = value.Trim();
        return MailAddress.TryCreate(trimmed, out var addr) && addr.Address == trimmed;
    }

    public static bool IsPhMobile(string? value) => PhilippinesValidation.IsValidMobile(value);

    /// <summary>True when the value is present and no longer than <paramref name="max"/> after trimming.</summary>
    public static bool IsText(string? value, int max) => !string.IsNullOrWhiteSpace(value) && value.Trim().Length <= max;

    /// <summary>True when the value is absent, or no longer than <paramref name="max"/>.</summary>
    public static bool IsOptionalText(string? value, int max) => value == null || value.Trim().Length <= max;
}
