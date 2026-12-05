using System.Security.Cryptography;
using RgGadget.Application.Interfaces;

namespace RgGadget.Infrastructure.Services;

/// <summary>
/// RFC 6238 TOTP generator/verifier for admin 2FA.
/// </summary>
public class TotpService : ITotpService
{
    private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    public string GenerateSecret()
    {
        // 160-bit secret (RFC 4226 recommendation), Base32-encoded to exactly 32 chars.
        var bytes = RandomNumberGenerator.GetBytes(20);
        var sb = new System.Text.StringBuilder(32);
        int buffer = 0, bitsLeft = 0;
        foreach (var b in bytes)
        {
            buffer = (buffer << 8) | b;
            bitsLeft += 8;
            while (bitsLeft >= 5)
            {
                sb.Append(Base32Alphabet[(buffer >> (bitsLeft - 5)) & 0x1F]);
                bitsLeft -= 5;
            }
        }
        return sb.ToString();
    }

    public string GenerateCode(string base32Secret, DateTimeOffset? utcNow = null)
    {
        var key = DecodeBase32(base32Secret);
        var timestep = (utcNow ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds() / 30;
        var data = BitConverter.GetBytes(timestep);
        if (BitConverter.IsLittleEndian) Array.Reverse(data);

        using var hmac = new HMACSHA1(key);
        var hash = hmac.ComputeHash(data);
        var offset = hash[^1] & 0x0F;
        var binary = ((hash[offset] & 0x7F) << 24)
                   | ((hash[offset + 1] & 0xFF) << 16)
                   | ((hash[offset + 2] & 0xFF) << 8)
                   | (hash[offset + 3] & 0xFF);
        return (binary % 1_000_000).ToString("D6");
    }

    public bool VerifyCode(string base32Secret, string code)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length != 6) return false;
        var now = DateTimeOffset.UtcNow;
        for (int drift = -1; drift <= 1; drift++)
        {
            var expected = GenerateCode(base32Secret, now.AddSeconds(drift * 30));
            if (CryptographicOperations.FixedTimeEquals(
                    System.Text.Encoding.ASCII.GetBytes(expected),
                    System.Text.Encoding.ASCII.GetBytes(code)))
                return true;
        }
        return false;
    }

    private static byte[] DecodeBase32(string input)
    {
        var clean = input.TrimEnd('=').ToUpperInvariant();
        var bytes = new List<byte>();
        int buffer = 0, bitsLeft = 0;
        foreach (char c in clean)
        {
            int val = Base32Alphabet.IndexOf(c);
            if (val < 0) continue;
            buffer = (buffer << 5) | val;
            bitsLeft += 5;
            if (bitsLeft >= 8)
            {
                bytes.Add((byte)((buffer >> (bitsLeft - 8)) & 0xFF));
                bitsLeft -= 8;
            }
        }
        return bytes.ToArray();
    }
}

