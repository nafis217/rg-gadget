using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Infrastructure.Services;

/// <summary>
/// Typed access to StoreSettings rows, whose values are small JSON documents:
/// {"value":"text"}, {"amount":123} or {"enabled":true}.
/// </summary>
public static class StoreSettingsReader
{
    public static async Task<decimal> GetAmountAsync(RgGadgetDbContext db, string key, decimal fallback, CancellationToken ct = default)
    {
        var json = await GetJsonAsync(db, key, ct);
        return TryRead(json, "amount", el => el.TryGetDecimal(out var d) ? d : (decimal?)null) ?? fallback;
    }

    public static async Task<bool> GetEnabledAsync(RgGadgetDbContext db, string key, bool fallback = false, CancellationToken ct = default)
    {
        var json = await GetJsonAsync(db, key, ct);
        return TryRead(json, "enabled", el => el.ValueKind is JsonValueKind.True or JsonValueKind.False ? el.GetBoolean() : (bool?)null) ?? fallback;
    }

    public static string? ReadValue(string? json) =>
        TryRead(json, "value", el => el.ValueKind == JsonValueKind.String ? el.GetString() : null);

    public static string ValueJson(string value) => JsonSerializer.Serialize(new { value });
    public static string AmountJson(decimal amount) => JsonSerializer.Serialize(new { amount });
    public static string EnabledJson(bool enabled) => JsonSerializer.Serialize(new { enabled });

    private static async Task<string?> GetJsonAsync(RgGadgetDbContext db, string key, CancellationToken ct) =>
        await db.StoreSettings.Where(s => s.Key == key).Select(s => s.ValueJson).FirstOrDefaultAsync(ct);

    private static T? TryRead<T>(string? json, string property, Func<JsonElement, T?> read)
    {
        if (string.IsNullOrWhiteSpace(json)) return default;
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.TryGetProperty(property, out var el)
                ? read(el)
                : default;
        }
        catch (JsonException)
        {
            return default;
        }
    }
}
