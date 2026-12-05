using System.Security.Cryptography;
using System.Text;

namespace RgGadget.Infrastructure.Security;

/// <summary>
/// Salted PBKDF2-SHA256 password hashing.
/// Format: "pbkdf2$&lt;iterations&gt;$&lt;base64 salt&gt;$&lt;base64 hash&gt;".
/// Legacy unsalted SHA-256 hashes are still verified so existing accounts can sign in
/// and be upgraded (see <see cref="NeedsRehash"/>).
/// </summary>
public static class PasswordHasher
{
    private const string Prefix = "pbkdf2";
    private const int Iterations = 210_000;
    private const int SaltSize = 16;
    private const int HashSize = 32;

    public const int MinPasswordLength = 8;
    public const int MaxPasswordLength = 128;

    public static string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, HashSize);
        return $"{Prefix}${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public static bool Verify(string password, string storedHash)
    {
        if (string.IsNullOrEmpty(password) || string.IsNullOrEmpty(storedHash)) return false;

        var parts = storedHash.Split('$');
        if (parts.Length == 4 && parts[0] == Prefix && int.TryParse(parts[1], out var iterations) && iterations > 0)
        {
            try
            {
                var salt = Convert.FromBase64String(parts[2]);
                var expected = Convert.FromBase64String(parts[3]);
                var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
                return CryptographicOperations.FixedTimeEquals(actual, expected);
            }
            catch (FormatException)
            {
                return false;
            }
        }

        // Legacy format (pre-PBKDF2): hex SHA-256 of a static salt + password.
        var legacy = Encoding.UTF8.GetBytes(LegacyHash(password));
        return CryptographicOperations.FixedTimeEquals(legacy, Encoding.UTF8.GetBytes(storedHash));
    }

    public static bool NeedsRehash(string storedHash) =>
        !storedHash.StartsWith(Prefix + "$" + Iterations + "$", StringComparison.Ordinal);

    private static string LegacyHash(string password) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"RG_SALT_2026:{password}")));
}
