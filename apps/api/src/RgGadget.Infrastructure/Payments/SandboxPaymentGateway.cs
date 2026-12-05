using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using RgGadget.Application.DTOs;
using RgGadget.Application.Interfaces;

namespace RgGadget.Infrastructure.Payments;

/// <summary>
/// Unified Sandbox Payment Gateway supporting PayMongo, Xendit, and HitPay interfaces.
/// </summary>
public class SandboxPaymentGateway : IPaymentGateway
{
    private readonly string _webhookSecret;
    public string ProviderName { get; }

    /// <param name="allowSandboxSecret">
    /// When false (non-Development), a missing webhook secret is an error instead of silently using the
    /// public sandbox secret, which would let anyone forge "payment.paid" webhooks.
    /// </param>
    public SandboxPaymentGateway(string providerName, IConfiguration config, bool allowSandboxSecret = true)
    {
        ProviderName = providerName;
        var configured = config[$"Payments:{providerName}:WebhookSecret"];
        if (string.IsNullOrWhiteSpace(configured) && !allowSandboxSecret)
            throw new InvalidOperationException($"Payments:{providerName}:WebhookSecret is not configured.");
        _webhookSecret = string.IsNullOrWhiteSpace(configured) ? "SANDBOX_WEBHOOK_SECRET_RG_GADGET" : configured;
    }

    public Task<PaymentSessionResult> CreateCheckoutSessionAsync(PaymentSessionRequest request, CancellationToken ct = default)
    {
        var sessionId = $"{ProviderName.ToLowerInvariant()}_sbx_{Guid.NewGuid():N}"[..28];
        var checkoutUrl = $"{request.SuccessUrl}?order={Uri.EscapeDataString(request.OrderNumber)}&session={sessionId}&sandbox=1";
        return Task.FromResult(new PaymentSessionResult(
            ProviderName,
            sessionId,
            checkoutUrl,
            "Pending"
        ));
    }

    public bool VerifyWebhookSignature(string rawBody, string? signatureHeader)
    {
        if (string.IsNullOrWhiteSpace(signatureHeader)) return false;
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_webhookSecret));
        var computed = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(rawBody))).ToLowerInvariant();
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(computed),
            Encoding.UTF8.GetBytes(signatureHeader.Trim().ToLowerInvariant())
        );
    }

    public ParsedWebhookEvent ParseWebhookEvent(string rawBody)
    {
        using var doc = JsonDocument.Parse(rawBody);
        var root = doc.RootElement;
        var eventId = root.GetProperty("id").GetString() ?? Guid.NewGuid().ToString("N");
        var eventType = root.GetProperty("type").GetString() ?? "payment.paid";
        var sessionId = root.TryGetProperty("sessionId", out var sEl) ? sEl.GetString() : null;
        Guid? orderId = root.TryGetProperty("orderId", out var oEl) && Guid.TryParse(oEl.GetString(), out var gid)
            ? gid : null;
        decimal? amount = root.TryGetProperty("amountPhp", out var aEl) && aEl.TryGetDecimal(out var dec)
            ? dec : null;

        return new ParsedWebhookEvent(
            ProviderName,
            eventId,
            eventType,
            sessionId,
            orderId,
            amount,
            eventType.Contains("paid", StringComparison.OrdinalIgnoreCase)
        );
    }
}

