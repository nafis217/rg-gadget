using RgGadget.Application.DTOs;
using RgGadget.Domain.Entities;

namespace RgGadget.Application.Interfaces;

public interface IFileStorageService
{
    Task<string> UploadAsync(Stream content, string fileName, string contentType, CancellationToken ct = default);
    Task DeleteAsync(string fileUrl, CancellationToken ct = default);
    /// <summary>Opens a previously uploaded file by its URL, or returns null if it does not exist.</summary>
    Stream? OpenRead(string fileUrl);
}

public interface IPaymentGateway
{
    string ProviderName { get; }
    Task<PaymentSessionResult> CreateCheckoutSessionAsync(PaymentSessionRequest request, CancellationToken ct = default);
    bool VerifyWebhookSignature(string rawBody, string? signatureHeader);
    ParsedWebhookEvent ParseWebhookEvent(string rawBody);
}

public interface ITokenService
{
    string GenerateAccessToken(User user, IEnumerable<string> roles);
    (string RawToken, string TokenHash) GenerateRefreshToken();
    string HashToken(string rawToken);
}

public interface ITotpService
{
    string GenerateSecret();
    string GenerateCode(string base32Secret, DateTimeOffset? utcNow = null);
    bool VerifyCode(string base32Secret, string code);
}

public interface IAuditService
{
    Task LogAsync(Guid? actorUserId, string? actorEmail, string action, string entityType, string entityId, object? before = null, object? after = null, string? ipAddress = null, CancellationToken ct = default);
}

public interface IPricingService
{
    Task<PricingCalculationResult> CalculateAsync(
        IEnumerable<CheckoutItemRequest> items,
        string courierMethod,
        string? regionCode,
        string? couponCode,
        CancellationToken ct = default);
}

public interface ICheckoutService
{
    Task<CheckoutResponse> PlaceOrderAsync(CheckoutRequest request, Guid? userId, CancellationToken ct = default);
    Task<bool> ProcessWebhookAsync(string gateway, string rawBody, string? signatureHeader, CancellationToken ct = default);
    Task<bool> ConfirmPaymentAsync(Payment payment, string note, Guid? actorUserId, CancellationToken ct = default);
    Task ReleaseReservationsAsync(Guid orderId, CancellationToken ct = default);
}

