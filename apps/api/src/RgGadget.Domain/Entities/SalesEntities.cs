namespace RgGadget.Domain.Entities;

public class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string OrderNumber { get; set; } = string.Empty;
    public Guid? UserId { get; set; }
    public string CustomerEmail { get; set; } = string.Empty;
    public string CustomerMobile { get; set; } = string.Empty;
    public string ShippingAddressJson { get; set; } = string.Empty;
    public string CourierMethod { get; set; } = "J&T";
    public Guid? PickupLocationId { get; set; }
    public decimal SubtotalPhp { get; set; }
    public decimal DiscountPhp { get; set; }
    public decimal ShippingFeePhp { get; set; }
    public decimal TaxPhp { get; set; }
    public decimal TotalPhp { get; set; }
    public string? CouponCode { get; set; }
    public string Status { get; set; } = "Pending"; // Pending, Paid, Packing, Shipped, Delivered, Cancelled, Returned
    public bool CodVerified { get; set; }
    public DateTimeOffset? CodVerifiedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<OrderItem> Items { get; set; } = new List<OrderItem>();
    public ICollection<OrderStatusHistory> StatusHistory { get; set; } = new List<OrderStatusHistory>();
    public ICollection<OrderNote> Notes { get; set; } = new List<OrderNote>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
    public ICollection<Shipment> Shipments { get; set; } = new List<Shipment>();
}

public class OrderItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public Guid VariantId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string VariantTitle { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPricePhp { get; set; }
    public decimal LineTotalPhp { get; set; }
}

public class OrderStatusHistory
{
    public long Id { get; set; }
    public Guid OrderId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string? Note { get; set; }
    public Guid? ActorUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class OrderNote
{
    public long Id { get; set; }
    public Guid OrderId { get; set; }
    public Guid AuthorId { get; set; }
    public string Note { get; set; } = string.Empty;
    public bool IsInternal { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Payment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public string Gateway { get; set; } = "PayMongo";
    public string Channel { get; set; } = "GCash";
    public string? GatewaySessionId { get; set; }
    public decimal AmountPhp { get; set; }
    public string Status { get; set; } = "Pending"; // Pending, AwaitingVerification, Paid, Failed, Refunded
    public string? ProofImageUrl { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class PaymentWebhookEvent
{
    public long Id { get; set; }
    public string Gateway { get; set; } = string.Empty;
    public string ProviderEventId { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string PayloadJson { get; set; } = string.Empty;
    public DateTimeOffset ProcessedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Refund
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public Guid PaymentId { get; set; }
    public decimal AmountPhp { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public Guid? ActorUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Shipment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public string Courier { get; set; } = string.Empty;
    public string? TrackingNumber { get; set; }
    public string? EstimatedDelivery { get; set; }
    public DateTimeOffset? ShippedAt { get; set; }
    public DateTimeOffset? DeliveredAt { get; set; }
}

