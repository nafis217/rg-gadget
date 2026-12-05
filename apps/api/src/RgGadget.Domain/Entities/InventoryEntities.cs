using System.ComponentModel.DataAnnotations;

namespace RgGadget.Domain.Entities;

public class InventoryLocation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public bool AllowsPickup { get; set; }
    public string? AddressJson { get; set; }
    public bool IsActive { get; set; } = true;
}

public class InventoryItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid VariantId { get; set; }
    public ProductVariant Variant { get; set; } = null!;
    public Guid LocationId { get; set; }
    public InventoryLocation Location { get; set; } = null!;
    public int QuantityOnHand { get; set; }
    public int QuantityReserved { get; set; }
    public int ReorderLevel { get; set; } = 3;
    [Timestamp]
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public int AvailableQuantity => Math.Max(0, QuantityOnHand - QuantityReserved);
}

public class InventoryAdjustment
{
    public long Id { get; set; }
    public Guid InventoryItemId { get; set; }
    public int Delta { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid? ActorUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class StockReservation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InventoryItemId { get; set; }
    public InventoryItem InventoryItem { get; set; } = null!;
    public Guid OrderId { get; set; }
    public int Quantity { get; set; }
    public string Status { get; set; } = "Active"; // Active, Committed, Released, Expired
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class ProductSerial
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid VariantId { get; set; }
    public Guid LocationId { get; set; }
    public string SerialOrImei { get; set; } = string.Empty;
    public string Status { get; set; } = "InStock"; // InStock, Reserved, Sold, Returned, Defective
    public Guid? OrderItemId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

