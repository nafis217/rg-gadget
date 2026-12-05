> **Note:** historical design document. The live system now runs on Cloudflare Pages Functions (TypeScript/Hono) + D1; see the README and `apps/web/migrations/` for the current schema.

# RG Gadget — Database Schema Overview

The database uses **SQL Server 2022** organized into 6 schemas (`core`, `catalog`, `inventory`, `sales`, `marketing`, `cms`). Full DDL is in [`schema.sql`](file:///Users/nafisalsafayet/Desktop/projects/RG-Gadget/docs/schema.sql).

## Entity Relationship Summary

```mermaid
erDiagram
    Users ||--o{ UserRoles : has
    Roles ||--o{ UserRoles : assigned
    Users ||--o{ RefreshTokens : holds
    Users ||--o{ CustomerAddresses : saves
    Users ||--o{ Orders : places

    Categories ||--o{ Products : groups
    Brands ||--o{ Products : manufactures
    Products ||--o{ ProductVariants : has
    ProductVariants ||--o{ InventoryItems : stocked_at
    Locations ||--o{ InventoryItems : holds
    InventoryItems ||--o{ StockReservations : reserves
    ProductVariants ||--o{ ProductSerials : tracks_imei

    Orders ||--o{ OrderItems : contains
    Orders ||--o{ Payments : paid_via
    Orders ||--o{ Shipments : shipped_via
    Orders ||--o{ OrderStatusHistory : logs
```

## Key Design Guarantees
- **Money**: All PHP amounts use `DECIMAL(18,2)`.
- **Anti-Overselling**: `inventory.InventoryItems` uses `ROWVERSION` optimistic concurrency + `CK_InventoryItems_NonNegative` check constraints + `inventory.StockReservations` with `ExpiresAt` cleanup via Hangfire.
- **Idempotent Webhooks**: `sales.PaymentWebhookEvents` enforces `UNIQUE (Gateway, ProviderEventId)` so duplicate PayMongo/Xendit/HitPay callbacks never double-credit an order.
- **Variant Backdrop Glow**: `catalog.ProductVariants.BackdropHex` is admin-editable per variant and drives the product page backdrop glow.
- **Zone Themes**: `catalog.Categories.ZoneTheme` (`default`, `apple`, `dji`, `fitness`) drives the smooth 500ms zone theme transition.
- **Unknown Business Details**: Stored in `cms.StoreSettings` (DTI number, address, phone, warranty terms, courier rates, COD max, bank account details) rather than hardcoded.

