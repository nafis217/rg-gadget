using System.Text.RegularExpressions;

namespace RgGadget.Application.Validation;

public static partial class PhilippinesValidation
{
    [GeneratedRegex(@"^\+63\s?9\d{2}\s?\d{3}\s?\d{4}$")]
    private static partial Regex MobileRegex();

    public static bool IsValidMobile(string? mobile)
    {
        if (string.IsNullOrWhiteSpace(mobile)) return false;
        // Accept the common local forms (0917 555 0199, 639175550199) by validating the normalised number.
        return MobileRegex().IsMatch(NormalizeMobile(mobile));
    }

    public static string NormalizeMobile(string mobile)
    {
        var digits = new string(mobile.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("09") && digits.Length == 11)
        {
            digits = "63" + digits[1..];
        }
        if (digits.Length == 12 && digits.StartsWith("639"))
        {
            return $"+{digits[..2]} {digits[2..5]} {digits[5..8]} {digits[8..12]}";
        }
        return mobile.Trim();
    }
}

