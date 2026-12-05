namespace RgGadget.Application.DTOs;

public record LoginRequest(string Email, string Password, string? TotpCode = null);
public record RegisterRequest(string Email, string Password, string FullName, string? MobileNumber = null);
public record AuthResponse(Guid UserId, string Email, string FullName, string[] Roles, bool RequiresTwoFactor = false);

public record CheckoutItemRequest(Guid VariantId, int Quantity);

public record PsgcAddressDto(
    string RecipientName,
    string MobileNumber,
    string RegionCode,
    string RegionName,
    string ProvinceCode,
    string ProvinceName,
    string CityMunCode,
    string CityMunName,
    string BarangayCode,
    string BarangayName,
    string StreetAddress,
    string? Landmark,
    string ZipCode
);

public record CheckoutRequest(
    string CustomerEmail,
    string CustomerMobile,
    PsgcAddressDto ShippingAddress,
    string CourierMethod,
    Guid? PickupLocationId,
    string PaymentGateway,
    string PaymentChannel,
    string? CouponCode,
    List<CheckoutItemRequest> Items,
    string? BankProofUrl = null
);

public record PricingLineItem(
    Guid VariantId,
    string ProductName,
    string VariantTitle,
    string Sku,
    int Quantity,
    decimal UnitPricePhp,
    decimal LineTotalPhp
);

public record PricingCalculationResult(
    List<PricingLineItem> Items,
    decimal SubtotalPhp,
    decimal DiscountPhp,
    decimal ShippingFeePhp,
    decimal TaxPhp,
    decimal TotalPhp,
    string? AppliedCouponCode
);

public record CheckoutResponse(
    Guid OrderId,
    string OrderNumber,
    decimal TotalPhp,
    string Status,
    string PaymentStatus,
    string? PaymentRedirectUrl,
    string? GatewaySessionId
);

public record PaymentSessionRequest(
    Guid OrderId,
    string OrderNumber,
    decimal AmountPhp,
    string Channel,
    string CustomerEmail,
    string SuccessUrl,
    string CancelUrl
);

public record PaymentSessionResult(
    string Gateway,
    string SessionId,
    string CheckoutUrl,
    string Status
);

public record ParsedWebhookEvent(
    string Gateway,
    string ProviderEventId,
    string EventType,
    string? GatewaySessionId,
    Guid? OrderId,
    decimal? AmountPhp,
    bool IsPaid
);

