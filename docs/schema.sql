-- ==============================================================================
-- RG Gadget — SQL Server 2022 Database Schema
-- Currency: PHP (DECIMAL(18,2)) | Timestamps: DATETIMEOFFSET (UTC stored, Asia/Manila displayed)
-- ==============================================================================

CREATE SCHEMA [core];
GO
CREATE SCHEMA [catalog];
GO
CREATE SCHEMA [inventory];
GO
CREATE SCHEMA [sales];
GO
CREATE SCHEMA [marketing];
GO
CREATE SCHEMA [cms];
GO

-- ==============================================================================
-- 1. IDENTITY, RBAC, 2FA, AUDIT & DATA PRIVACY ACT (2012)
-- ==============================================================================

CREATE TABLE [core].[Users] (
    [Id]                UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Users] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Email]             NVARCHAR(256)    NOT NULL,
    [NormalizedEmail]   NVARCHAR(256)    NOT NULL,
    [PasswordHash]      NVARCHAR(512)    NOT NULL,
    [FullName]          NVARCHAR(200)    NOT NULL,
    [MobileNumber]      NVARCHAR(20)     NULL, -- +63 9XX XXX XXXX
    [IsActive]          BIT              NOT NULL DEFAULT 1,
    [IsAdmin]           BIT              NOT NULL DEFAULT 0,
    [TwoFactorEnabled]  BIT              NOT NULL DEFAULT 0,
    [TwoFactorSecret]   NVARCHAR(256)    NULL, -- Encrypted TOTP secret
    [LastLoginAt]       DATETIMEOFFSET   NULL,
    [CreatedAt]         DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    [UpdatedAt]         DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_Users_NormalizedEmail] UNIQUE ([NormalizedEmail])
);

CREATE TABLE [core].[Roles] (
    [Id]          UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Roles] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Name]        NVARCHAR(64)     NOT NULL, -- SuperAdmin, Manager, Inventory, OrderStaff, Support, Marketing, Customer
    [Description] NVARCHAR(256)    NULL,
    CONSTRAINT [UQ_Roles_Name] UNIQUE ([Name])
);

CREATE TABLE [core].[UserRoles] (
    [UserId] UNIQUEIDENTIFIER NOT NULL,
    [RoleId] UNIQUEIDENTIFIER NOT NULL,
    CONSTRAINT [PK_UserRoles] PRIMARY KEY ([UserId], [RoleId]),
    CONSTRAINT [FK_UserRoles_Users] FOREIGN KEY ([UserId]) REFERENCES [core].[Users]([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_UserRoles_Roles] FOREIGN KEY ([RoleId]) REFERENCES [core].[Roles]([Id]) ON DELETE CASCADE
);

CREATE TABLE [core].[RefreshTokens] (
    [Id]            UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_RefreshTokens] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [UserId]        UNIQUEIDENTIFIER NOT NULL,
    [TokenHash]     NVARCHAR(512)    NOT NULL,
    [ExpiresAt]     DATETIMEOFFSET   NOT NULL,
    [CreatedAt]     DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    [RevokedAt]     DATETIMEOFFSET   NULL,
    [ReplacedById]  UNIQUEIDENTIFIER NULL,
    [IpAddress]     NVARCHAR(64)     NULL,
    [UserAgent]     NVARCHAR(512)    NULL,
    CONSTRAINT [FK_RefreshTokens_Users] FOREIGN KEY ([UserId]) REFERENCES [core].[Users]([Id]) ON DELETE CASCADE
);
CREATE INDEX [IX_RefreshTokens_TokenHash] ON [core].[RefreshTokens]([TokenHash]);

CREATE TABLE [core].[AuditLogs] (
    [Id]          BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT [PK_AuditLogs] PRIMARY KEY,
    [ActorUserId] UNIQUEIDENTIFIER     NULL,
    [ActorEmail]  NVARCHAR(256)        NULL,
    [Action]      NVARCHAR(128)        NOT NULL, -- e.g. Product.Updated, Order.StatusChanged, Theme.Published
    [EntityType]  NVARCHAR(128)        NOT NULL,
    [EntityId]    NVARCHAR(128)        NOT NULL,
    [BeforeJson]  NVARCHAR(MAX)        NULL,
    [AfterJson]   NVARCHAR(MAX)        NULL,
    [IpAddress]   NVARCHAR(64)         NULL,
    [CreatedAt]   DATETIMEOFFSET       NOT NULL DEFAULT SYSDATETIMEOFFSET()
);
CREATE INDEX [IX_AuditLogs_CreatedAt] ON [core].[AuditLogs]([CreatedAt] DESC);

CREATE TABLE [core].[DataPrivacyRequests] (
    [Id]            UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_DataPrivacyRequests] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [UserId]        UNIQUEIDENTIFIER NULL,
    [Email]         NVARCHAR(256)    NOT NULL,
    [RequestType]   NVARCHAR(32)     NOT NULL, -- Export, Deletion, ConsentWithdraw
    [Status]        NVARCHAR(32)     NOT NULL DEFAULT 'Pending', -- Pending, Processing, Completed, Rejected
    [ConsentLogs]   NVARCHAR(MAX)    NULL,
    [ProcessedById] UNIQUEIDENTIFIER NULL,
    [Notes]         NVARCHAR(1000)   NULL,
    [CreatedAt]     DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    [CompletedAt]   DATETIMEOFFSET   NULL
);

-- ==============================================================================
-- 2. CATALOG, VARIANTS, SPECS & SERIAL/IMEI TRACKING
-- ==============================================================================

CREATE TABLE [catalog].[Categories] (
    [Id]            UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Categories] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ParentId]      UNIQUEIDENTIFIER NULL,
    [Name]          NVARCHAR(128)    NOT NULL,
    [Slug]          NVARCHAR(128)    NOT NULL,
    [Description]   NVARCHAR(1000)   NULL,
    [ZoneTheme]     NVARCHAR(32)     NOT NULL DEFAULT 'default', -- default, apple, dji, fitness
    [ImageUrl]      NVARCHAR(512)    NULL,
    [FromPricePhp]  DECIMAL(18,2)    NULL,
    [SortOrder]     INT              NOT NULL DEFAULT 0,
    [IsVisible]     BIT              NOT NULL DEFAULT 1,
    CONSTRAINT [UQ_Categories_Slug] UNIQUE ([Slug]),
    CONSTRAINT [FK_Categories_Parent] FOREIGN KEY ([ParentId]) REFERENCES [catalog].[Categories]([Id])
);

CREATE TABLE [catalog].[Brands] (
    [Id]          UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Brands] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Name]        NVARCHAR(128)    NOT NULL,
    [Slug]        NVARCHAR(128)    NOT NULL,
    [LogoUrl]     NVARCHAR(512)    NULL,
    [IsFeatured]  BIT              NOT NULL DEFAULT 0,
    CONSTRAINT [UQ_Brands_Slug] UNIQUE ([Slug])
);

CREATE TABLE [catalog].[Products] (
    [Id]               UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Products] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [CategoryId]       UNIQUEIDENTIFIER NOT NULL,
    [BrandId]          UNIQUEIDENTIFIER NOT NULL,
    [Name]             NVARCHAR(256)    NOT NULL,
    [Slug]             NVARCHAR(256)    NOT NULL,
    [Tagline]          NVARCHAR(256)    NULL,
    [Description]      NVARCHAR(MAX)    NULL,
    [WhatsInTheBox]    NVARCHAR(MAX)    NULL, -- JSON array of items
    [Condition]        NVARCHAR(32)     NOT NULL DEFAULT 'BrandNew', -- BrandNew, OpenBox, PreOwned
    [IsPreOrder]       BIT              NOT NULL DEFAULT 0,
    [PreOrderEta]      NVARCHAR(128)    NULL,
    [IsDjiDrone]       BIT              NOT NULL DEFAULT 0, -- Triggers CAAP RPAS reminder
    [PublishStatus]    NVARCHAR(32)     NOT NULL DEFAULT 'Draft', -- Draft, Scheduled, Published, Archived
    [PublishedAt]      DATETIMEOFFSET   NULL,
    [MetaTitle]        NVARCHAR(256)    NULL,
    [MetaDescription]  NVARCHAR(512)    NULL,
    [CreatedAt]        DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    [UpdatedAt]        DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_Products_Slug] UNIQUE ([Slug]),
    CONSTRAINT [FK_Products_Categories] FOREIGN KEY ([CategoryId]) REFERENCES [catalog].[Categories]([Id]),
    CONSTRAINT [FK_Products_Brands] FOREIGN KEY ([BrandId]) REFERENCES [catalog].[Brands]([Id])
);

CREATE TABLE [catalog].[ProductVariants] (
    [Id]              UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_ProductVariants] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ProductId]       UNIQUEIDENTIFIER NOT NULL,
    [Sku]             NVARCHAR(64)     NOT NULL,
    [Title]           NVARCHAR(200)    NOT NULL, -- e.g. "256GB / Natural Titanium"
    [ColorName]       NVARCHAR(64)     NULL,
    [ColorHex]        NVARCHAR(16)     NULL,
    [BackdropHex]     NVARCHAR(16)     NULL, -- Tints product page backdrop glow
    [Storage]         NVARCHAR(64)     NULL,
    [Ram]             NVARCHAR(64)     NULL,
    [PricePhp]        DECIMAL(18,2)    NOT NULL,
    [CompareAtPhp]    DECIMAL(18,2)    NULL,
    [CostPhp]         DECIMAL(18,2)    NULL,
    [WeightGrams]     INT              NOT NULL DEFAULT 500,
    [IsDefault]       BIT              NOT NULL DEFAULT 0,
    [IsActive]        BIT              NOT NULL DEFAULT 1,
    CONSTRAINT [UQ_ProductVariants_Sku] UNIQUE ([Sku]),
    CONSTRAINT [FK_ProductVariants_Products] FOREIGN KEY ([ProductId]) REFERENCES [catalog].[Products]([Id]) ON DELETE CASCADE
);

CREATE TABLE [catalog].[ProductImages] (
    [Id]         UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_ProductImages] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ProductId]  UNIQUEIDENTIFIER NOT NULL,
    [VariantId]  UNIQUEIDENTIFIER NULL,
    [Url]        NVARCHAR(512)    NOT NULL,
    [MediaType]  NVARCHAR(16)     NOT NULL DEFAULT 'Image', -- Image, Video
    [AltText]    NVARCHAR(256)    NULL,
    [SortOrder]  INT              NOT NULL DEFAULT 0,
    CONSTRAINT [FK_ProductImages_Products] FOREIGN KEY ([ProductId]) REFERENCES [catalog].[Products]([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ProductImages_Variants] FOREIGN KEY ([VariantId]) REFERENCES [catalog].[ProductVariants]([Id])
);

CREATE TABLE [catalog].[ProductSpecs] (
    [Id]         UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_ProductSpecs] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ProductId]  UNIQUEIDENTIFIER NOT NULL,
    [SpecGroup]  NVARCHAR(64)     NOT NULL,
    [SpecKey]    NVARCHAR(128)    NOT NULL,
    [SpecValue]  NVARCHAR(512)    NOT NULL,
    [SortOrder]  INT              NOT NULL DEFAULT 0,
    CONSTRAINT [FK_ProductSpecs_Products] FOREIGN KEY ([ProductId]) REFERENCES [catalog].[Products]([Id]) ON DELETE CASCADE
);

-- ==============================================================================
-- 3. INVENTORY, LOCATIONS, RESERVATIONS & SERIAL/IMEI
-- ==============================================================================

CREATE TABLE [inventory].[Locations] (
    [Id]             UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Locations] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Name]           NVARCHAR(128)    NOT NULL,
    [Code]           NVARCHAR(32)     NOT NULL,
    [AllowsPickup]   BIT              NOT NULL DEFAULT 0,
    [AddressJson]    NVARCHAR(MAX)    NULL,
    [IsActive]       BIT              NOT NULL DEFAULT 1,
    CONSTRAINT [UQ_Locations_Code] UNIQUE ([Code])
);

CREATE TABLE [inventory].[InventoryItems] (
    [Id]                UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_InventoryItems] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [VariantId]         UNIQUEIDENTIFIER NOT NULL,
    [LocationId]        UNIQUEIDENTIFIER NOT NULL,
    [QuantityOnHand]    INT              NOT NULL DEFAULT 0,
    [QuantityReserved]  INT              NOT NULL DEFAULT 0,
    [ReorderLevel]      INT              NOT NULL DEFAULT 3,
    [RowVersion]        ROWVERSION       NOT NULL, -- Optimistic concurrency
    CONSTRAINT [UQ_InventoryItems_VariantLocation] UNIQUE ([VariantId], [LocationId]),
    CONSTRAINT [FK_InventoryItems_Variants] FOREIGN KEY ([VariantId]) REFERENCES [catalog].[ProductVariants]([Id]),
    CONSTRAINT [FK_InventoryItems_Locations] FOREIGN KEY ([LocationId]) REFERENCES [inventory].[Locations]([Id]),
    CONSTRAINT [CK_InventoryItems_NonNegative] CHECK ([QuantityOnHand] >= 0 AND [QuantityReserved] >= 0)
);

CREATE TABLE [inventory].[InventoryAdjustments] (
    [Id]             BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT [PK_InventoryAdjustments] PRIMARY KEY,
    [InventoryItemId] UNIQUEIDENTIFIER    NOT NULL,
    [Delta]          INT                  NOT NULL,
    [Reason]         NVARCHAR(256)        NOT NULL,
    [ActorUserId]    UNIQUEIDENTIFIER     NULL,
    [CreatedAt]      DATETIMEOFFSET       NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_InventoryAdjustments_Item] FOREIGN KEY ([InventoryItemId]) REFERENCES [inventory].[InventoryItems]([Id])
);

CREATE TABLE [inventory].[StockReservations] (
    [Id]              UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_StockReservations] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [InventoryItemId] UNIQUEIDENTIFIER NOT NULL,
    [OrderId]         UNIQUEIDENTIFIER NOT NULL,
    [Quantity]        INT              NOT NULL,
    [Status]          NVARCHAR(32)     NOT NULL DEFAULT 'Active', -- Active, Committed, Released, Expired
    [ExpiresAt]       DATETIMEOFFSET   NOT NULL,
    [CreatedAt]       DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_StockReservations_Item] FOREIGN KEY ([InventoryItemId]) REFERENCES [inventory].[InventoryItems]([Id])
);
CREATE INDEX [IX_StockReservations_ExpiresAt] ON [inventory].[StockReservations]([Status], [ExpiresAt]);

CREATE TABLE [inventory].[ProductSerials] (
    [Id]           UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_ProductSerials] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [VariantId]    UNIQUEIDENTIFIER NOT NULL,
    [LocationId]   UNIQUEIDENTIFIER NOT NULL,
    [SerialOrImei] NVARCHAR(128)    NOT NULL,
    [Status]       NVARCHAR(32)     NOT NULL DEFAULT 'InStock', -- InStock, Reserved, Sold, Returned, Defective
    [OrderItemId]  UNIQUEIDENTIFIER NULL,
    [CreatedAt]    DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_ProductSerials_Serial] UNIQUE ([SerialOrImei]),
    CONSTRAINT [FK_ProductSerials_Variants] FOREIGN KEY ([VariantId]) REFERENCES [catalog].[ProductVariants]([Id]),
    CONSTRAINT [FK_ProductSerials_Locations] FOREIGN KEY ([LocationId]) REFERENCES [inventory].[Locations]([Id])
);

-- ==============================================================================
-- 4. CUSTOMERS, PSGC ADDRESSES, CARTS & WISHLISTS
-- ==============================================================================

CREATE TABLE [sales].[CustomerAddresses] (
    [Id]                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_CustomerAddresses] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [UserId]             UNIQUEIDENTIFIER NOT NULL,
    [RecipientName]      NVARCHAR(200)    NOT NULL,
    [MobileNumber]       NVARCHAR(20)     NOT NULL, -- +63 9XX XXX XXXX
    [RegionCode]         NVARCHAR(16)     NOT NULL,
    [RegionName]         NVARCHAR(128)    NOT NULL,
    [ProvinceCode]       NVARCHAR(16)     NOT NULL,
    [ProvinceName]       NVARCHAR(128)    NOT NULL,
    [CityMunCode]        NVARCHAR(16)     NOT NULL,
    [CityMunName]        NVARCHAR(128)    NOT NULL,
    [BarangayCode]       NVARCHAR(16)     NOT NULL,
    [BarangayName]       NVARCHAR(128)    NOT NULL,
    [StreetAddress]      NVARCHAR(256)    NOT NULL,
    [Landmark]           NVARCHAR(256)    NULL,
    [ZipCode]            NVARCHAR(16)     NOT NULL,
    [IsDefault]          BIT              NOT NULL DEFAULT 0,
    CONSTRAINT [FK_CustomerAddresses_Users] FOREIGN KEY ([UserId]) REFERENCES [core].[Users]([Id]) ON DELETE CASCADE
);

CREATE TABLE [sales].[Carts] (
    [Id]           UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Carts] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [UserId]       UNIQUEIDENTIFIER NULL,
    [GuestToken]   NVARCHAR(128)    NULL,
    [CouponCode]   NVARCHAR(64)     NULL,
    [UpdatedAt]    DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE [sales].[CartItems] (
    [Id]         UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_CartItems] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [CartId]     UNIQUEIDENTIFIER NOT NULL,
    [VariantId]  UNIQUEIDENTIFIER NOT NULL,
    [Quantity]   INT              NOT NULL,
    [AddedAt]    DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_CartItems_Carts] FOREIGN KEY ([CartId]) REFERENCES [sales].[Carts]([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_CartItems_Variants] FOREIGN KEY ([VariantId]) REFERENCES [catalog].[ProductVariants]([Id])
);

CREATE TABLE [sales].[Wishlists] (
    [UserId]     UNIQUEIDENTIFIER NOT NULL,
    [ProductId]  UNIQUEIDENTIFIER NOT NULL,
    [CreatedAt]  DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [PK_Wishlists] PRIMARY KEY ([UserId], [ProductId]),
    CONSTRAINT [FK_Wishlists_Users] FOREIGN KEY ([UserId]) REFERENCES [core].[Users]([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Wishlists_Products] FOREIGN KEY ([ProductId]) REFERENCES [catalog].[Products]([Id]) ON DELETE CASCADE
);

-- ==============================================================================
-- 5. ORDERS, PAYMENTS, WEBHOOK IDEMPOTENCY, REFUNDS & SHIPMENTS
-- ==============================================================================

CREATE TABLE [sales].[Orders] (
    [Id]                  UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Orders] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [OrderNumber]         NVARCHAR(32)     NOT NULL, -- e.g. RG-20261205-0001
    [UserId]              UNIQUEIDENTIFIER NULL,
    [CustomerEmail]       NVARCHAR(256)    NOT NULL,
    [CustomerMobile]      NVARCHAR(20)     NOT NULL,
    [ShippingAddressJson] NVARCHAR(MAX)    NOT NULL, -- Snapshot of PSGC address
    [CourierMethod]       NVARCHAR(64)     NOT NULL, -- J&T, LBC, NinjaVan, SameDayMetroManila, StorePickup
    [PickupLocationId]    UNIQUEIDENTIFIER NULL,
    [SubtotalPhp]         DECIMAL(18,2)    NOT NULL,
    [DiscountPhp]         DECIMAL(18,2)    NOT NULL DEFAULT 0,
    [ShippingFeePhp]      DECIMAL(18,2)    NOT NULL DEFAULT 0,
    [TaxPhp]              DECIMAL(18,2)    NOT NULL DEFAULT 0,
    [TotalPhp]            DECIMAL(18,2)    NOT NULL,
    [CouponCode]          NVARCHAR(64)     NULL,
    [Status]              NVARCHAR(32)     NOT NULL DEFAULT 'Pending', -- Pending, Paid, Packing, Shipped, Delivered, Cancelled, Returned
    [CodVerified]         BIT              NOT NULL DEFAULT 0,
    [CodVerifiedAt]       DATETIMEOFFSET   NULL,
    [CreatedAt]           DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    [UpdatedAt]           DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_Orders_OrderNumber] UNIQUE ([OrderNumber])
);

CREATE TABLE [sales].[OrderItems] (
    [Id]              UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_OrderItems] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [OrderId]         UNIQUEIDENTIFIER NOT NULL,
    [VariantId]       UNIQUEIDENTIFIER NOT NULL,
    [ProductName]     NVARCHAR(256)    NOT NULL,
    [VariantTitle]    NVARCHAR(200)    NOT NULL,
    [Sku]             NVARCHAR(64)     NOT NULL,
    [Quantity]        INT              NOT NULL,
    [UnitPricePhp]    DECIMAL(18,2)    NOT NULL,
    [LineTotalPhp]    DECIMAL(18,2)    NOT NULL,
    CONSTRAINT [FK_OrderItems_Orders] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders]([Id]) ON DELETE CASCADE
);

CREATE TABLE [sales].[OrderStatusHistory] (
    [Id]          BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT [PK_OrderStatusHistory] PRIMARY KEY,
    [OrderId]     UNIQUEIDENTIFIER     NOT NULL,
    [FromStatus]  NVARCHAR(32)         NULL,
    [ToStatus]    NVARCHAR(32)         NOT NULL,
    [Note]        NVARCHAR(512)        NULL,
    [ActorUserId] UNIQUEIDENTIFIER     NULL,
    [CreatedAt]   DATETIMEOFFSET       NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_OrderStatusHistory_Orders] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders]([Id]) ON DELETE CASCADE
);

CREATE TABLE [sales].[OrderNotes] (
    [Id]          BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT [PK_OrderNotes] PRIMARY KEY,
    [OrderId]     UNIQUEIDENTIFIER     NOT NULL,
    [AuthorId]    UNIQUEIDENTIFIER     NOT NULL,
    [Note]        NVARCHAR(2000)       NOT NULL,
    [IsInternal]  BIT                  NOT NULL DEFAULT 1,
    [CreatedAt]   DATETIMEOFFSET       NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_OrderNotes_Orders] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders]([Id]) ON DELETE CASCADE
);

CREATE TABLE [sales].[Payments] (
    [Id]                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Payments] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [OrderId]            UNIQUEIDENTIFIER NOT NULL,
    [Gateway]            NVARCHAR(32)     NOT NULL, -- PayMongo, Xendit, HitPay, BankTransfer, COD
    [Channel]            NVARCHAR(32)     NOT NULL, -- GCash, Maya, QRPh, Card, CardInstallment, BillEase, HomeCredit, BankTransfer, COD
    [GatewaySessionId]   NVARCHAR(256)    NULL,
    [AmountPhp]          DECIMAL(18,2)    NOT NULL,
    [Status]             NVARCHAR(32)     NOT NULL DEFAULT 'Pending', -- Pending, AwaitingVerification, Paid, Failed, Refunded
    [ProofImageUrl]      NVARCHAR(512)    NULL,
    [PaidAt]             DATETIMEOFFSET   NULL,
    [CreatedAt]          DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_Payments_Orders] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders]([Id]) ON DELETE CASCADE
);

CREATE TABLE [sales].[PaymentWebhookEvents] (
    [Id]               BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT [PK_PaymentWebhookEvents] PRIMARY KEY,
    [Gateway]          NVARCHAR(32)         NOT NULL,
    [ProviderEventId]  NVARCHAR(256)        NOT NULL,
    [EventType]        NVARCHAR(128)        NOT NULL,
    [PayloadJson]      NVARCHAR(MAX)        NOT NULL,
    [ProcessedAt]      DATETIMEOFFSET       NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_PaymentWebhookEvents_GatewayEvent] UNIQUE ([Gateway], [ProviderEventId])
);

CREATE TABLE [sales].[Refunds] (
    [Id]          UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Refunds] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [OrderId]     UNIQUEIDENTIFIER NOT NULL,
    [PaymentId]   UNIQUEIDENTIFIER NOT NULL,
    [AmountPhp]   DECIMAL(18,2)    NOT NULL,
    [Reason]      NVARCHAR(512)    NOT NULL,
    [Status]      NVARCHAR(32)     NOT NULL DEFAULT 'Pending',
    [ActorUserId] UNIQUEIDENTIFIER NULL,
    [CreatedAt]   DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_Refunds_Orders] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders]([Id])
);

CREATE TABLE [sales].[Shipments] (
    [Id]                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Shipments] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [OrderId]            UNIQUEIDENTIFIER NOT NULL,
    [Courier]            NVARCHAR(64)     NOT NULL,
    [TrackingNumber]     NVARCHAR(128)    NULL,
    [EstimatedDelivery]  NVARCHAR(128)    NULL,
    [ShippedAt]          DATETIMEOFFSET   NULL,
    [DeliveredAt]        DATETIMEOFFSET   NULL,
    CONSTRAINT [FK_Shipments_Orders] FOREIGN KEY ([OrderId]) REFERENCES [sales].[Orders]([Id]) ON DELETE CASCADE
);

-- ==============================================================================
-- 6. MARKETING, FLASH SALES, BUNDLES, POP-UPS, SPIN WHEEL & AFTER-SALES
-- ==============================================================================

CREATE TABLE [marketing].[Coupons] (
    [Id]                UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Coupons] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Code]              NVARCHAR(64)     NOT NULL,
    [DiscountType]      NVARCHAR(16)     NOT NULL, -- Percentage, FixedPhp
    [DiscountValue]     DECIMAL(18,2)    NOT NULL,
    [MinSpendPhp]       DECIMAL(18,2)    NOT NULL DEFAULT 0,
    [MaxUses]           INT              NULL,
    [UsedCount]         INT              NOT NULL DEFAULT 0,
    [StartsAt]          DATETIMEOFFSET   NULL,
    [EndsAt]            DATETIMEOFFSET   NULL,
    [IsActive]          BIT              NOT NULL DEFAULT 1,
    CONSTRAINT [UQ_Coupons_Code] UNIQUE ([Code])
);

CREATE TABLE [marketing].[FlashSales] (
    [Id]        UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_FlashSales] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Title]     NVARCHAR(200)    NOT NULL,
    [StartsAt]  DATETIMEOFFSET   NOT NULL,
    [EndsAt]    DATETIMEOFFSET   NOT NULL,
    [IsActive]  BIT              NOT NULL DEFAULT 1
);

CREATE TABLE [marketing].[FlashSaleItems] (
    [Id]            UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_FlashSaleItems] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [FlashSaleId]   UNIQUEIDENTIFIER NOT NULL,
    [VariantId]     UNIQUEIDENTIFIER NOT NULL,
    [SalePricePhp]  DECIMAL(18,2)    NOT NULL,
    [StockCap]      INT              NULL,
    [SoldCount]     INT              NOT NULL DEFAULT 0,
    CONSTRAINT [FK_FlashSaleItems_FlashSales] FOREIGN KEY ([FlashSaleId]) REFERENCES [marketing].[FlashSales]([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_FlashSaleItems_Variants] FOREIGN KEY ([VariantId]) REFERENCES [catalog].[ProductVariants]([Id])
);

CREATE TABLE [marketing].[Bundles] (
    [Id]              UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Bundles] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Name]            NVARCHAR(200)    NOT NULL,
    [DiscountPhp]     DECIMAL(18,2)    NOT NULL DEFAULT 0,
    [IsActive]        BIT              NOT NULL DEFAULT 1
);

CREATE TABLE [marketing].[BundleItems] (
    [BundleId]   UNIQUEIDENTIFIER NOT NULL,
    [VariantId]  UNIQUEIDENTIFIER NOT NULL,
    [Quantity]   INT              NOT NULL DEFAULT 1,
    CONSTRAINT [PK_BundleItems] PRIMARY KEY ([BundleId], [VariantId]),
    CONSTRAINT [FK_BundleItems_Bundles] FOREIGN KEY ([BundleId]) REFERENCES [marketing].[Bundles]([Id]) ON DELETE CASCADE
);

CREATE TABLE [marketing].[Popups] (
    [Id]              UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Popups] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Name]            NVARCHAR(128)    NOT NULL,
    [PopupType]       NVARCHAR(32)     NOT NULL, -- Welcome, ExitIntent, FlashSale, SpinWheel, Custom
    [Title]           NVARCHAR(200)    NOT NULL,
    [Body]            NVARCHAR(1000)   NULL,
    [ImageUrl]        NVARCHAR(512)    NULL,
    [CtaText]         NVARCHAR(64)     NULL,
    [CtaUrl]          NVARCHAR(256)    NULL,
    [TriggerType]     NVARCHAR(32)     NOT NULL, -- Delay8sOrScroll40, ExitIntent, Manual
    [PagesJson]       NVARCHAR(MAX)    NULL,
    [StartsAt]        DATETIMEOFFSET   NULL,
    [EndsAt]          DATETIMEOFFSET   NULL,
    [CooldownDays]    INT              NOT NULL DEFAULT 7,
    [IsEnabled]       BIT              NOT NULL DEFAULT 0 -- SpinWheel off by default
);

CREATE TABLE [marketing].[Announcements] (
    [Id]         UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Announcements] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Text]       NVARCHAR(256)    NOT NULL,
    [LinkUrl]    NVARCHAR(256)    NULL,
    [SortOrder]  INT              NOT NULL DEFAULT 0,
    [IsActive]   BIT              NOT NULL DEFAULT 1
);

CREATE TABLE [marketing].[NewsletterSubscribers] (
    [Id]            UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_NewsletterSubscribers] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Email]         NVARCHAR(256)    NOT NULL,
    [ConsentGiven]  BIT              NOT NULL DEFAULT 1,
    [SubscribedAt]  DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_NewsletterSubscribers_Email] UNIQUE ([Email])
);

CREATE TABLE [marketing].[SpinWheelPrizes] (
    [Id]            UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_SpinWheelPrizes] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Label]         NVARCHAR(128)    NOT NULL,
    [CouponId]      UNIQUEIDENTIFIER NULL,
    [Weight]        INT              NOT NULL, -- Server-side probability weight
    [OddsDisplay]   NVARCHAR(32)     NOT NULL, -- Shown transparently to user
    [Terms]         NVARCHAR(512)    NULL,
    [IsActive]      BIT              NOT NULL DEFAULT 1
);

CREATE TABLE [marketing].[SpinWheelLogs] (
    [Id]          UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_SpinWheelLogs] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [SessionKey]  NVARCHAR(128)    NOT NULL,
    [PrizeId]     UNIQUEIDENTIFIER NOT NULL,
    [CreatedAt]   DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE [marketing].[BackInStockSubscriptions] (
    [Id]         UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_BackInStock] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [VariantId]  UNIQUEIDENTIFIER NOT NULL,
    [Email]      NVARCHAR(256)    NOT NULL,
    [IsPreOrder] BIT              NOT NULL DEFAULT 0,
    [NotifiedAt] DATETIMEOFFSET   NULL,
    [CreatedAt]  DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE [marketing].[Reviews] (
    [Id]                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Reviews] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ProductId]          UNIQUEIDENTIFIER NOT NULL,
    [UserId]             UNIQUEIDENTIFIER NULL,
    [AuthorName]         NVARCHAR(128)    NOT NULL,
    [Rating]             INT              NOT NULL,
    [Title]              NVARCHAR(200)    NULL,
    [Body]               NVARCHAR(2000)   NOT NULL,
    [IsVerifiedPurchase] BIT              NOT NULL DEFAULT 0,
    [ModerationStatus]   NVARCHAR(32)     NOT NULL DEFAULT 'Pending', -- Pending, Approved, Rejected
    [CreatedAt]          DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [FK_Reviews_Products] FOREIGN KEY ([ProductId]) REFERENCES [catalog].[Products]([Id]) ON DELETE CASCADE
);

CREATE TABLE [marketing].[ProductQuestions] (
    [Id]          UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_ProductQuestions] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ProductId]   UNIQUEIDENTIFIER NOT NULL,
    [AuthorName]  NVARCHAR(128)    NOT NULL,
    [Question]    NVARCHAR(1000)   NOT NULL,
    [Answer]      NVARCHAR(2000)   NULL,
    [IsPublished] BIT              NOT NULL DEFAULT 0,
    [CreatedAt]   DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE [marketing].[TradeInRequests] (
    [Id]               UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_TradeInRequests] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [CustomerName]     NVARCHAR(200)    NOT NULL,
    [CustomerEmail]    NVARCHAR(256)    NOT NULL,
    [CustomerMobile]   NVARCHAR(20)     NOT NULL,
    [DeviceModel]      NVARCHAR(200)    NOT NULL,
    [Storage]          NVARCHAR(64)     NULL,
    [ConditionNotes]   NVARCHAR(1000)   NOT NULL,
    [EstimatedPhp]     DECIMAL(18,2)    NULL,
    [Status]           NVARCHAR(32)     NOT NULL DEFAULT 'Submitted',
    [CreatedAt]        DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE [marketing].[WarrantyClaims] (
    [Id]              UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_WarrantyClaims] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [OrderNumber]     NVARCHAR(32)     NOT NULL,
    [SerialOrImei]    NVARCHAR(128)    NULL,
    [CustomerEmail]   NVARCHAR(256)    NOT NULL,
    [CustomerMobile]  NVARCHAR(20)     NOT NULL,
    [IssueSummary]    NVARCHAR(2000)   NOT NULL,
    [Status]          NVARCHAR(32)     NOT NULL DEFAULT 'Open',
    [CreatedAt]       DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

-- ==============================================================================
-- 7. STOREFRONT BUILDER, THEME STUDIO & SETTINGS
-- ==============================================================================

CREATE TABLE [cms].[StorefrontSections] (
    [Id]          UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_StorefrontSections] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [SectionKey]  NVARCHAR(64)     NOT NULL, -- hero_orbit, category_bento, trust_strip, flash_deals, etc.
    [Title]       NVARCHAR(128)    NOT NULL,
    [SortOrder]   INT              NOT NULL,
    [IsVisible]   BIT              NOT NULL DEFAULT 1,
    [ConfigJson]  NVARCHAR(MAX)    NULL
);

CREATE TABLE [cms].[HeroOrbitItems] (
    [Id]               UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_HeroOrbitItems] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [ProductId]        UNIQUEIDENTIFIER NOT NULL,
    [Headline]         NVARCHAR(200)    NOT NULL,
    [InstallmentLine]  NVARCHAR(200)    NOT NULL,
    [AccentToken]      NVARCHAR(32)     NOT NULL DEFAULT '--violet',
    [SortOrder]        INT              NOT NULL DEFAULT 0,
    [IsFeaturedCenter] BIT              NOT NULL DEFAULT 0
);

CREATE TABLE [cms].[Pages] (
    [Id]               UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_Pages] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Slug]             NVARCHAR(128)    NOT NULL,
    [Title]            NVARCHAR(200)    NOT NULL,
    [ContentMarkdown]  NVARCHAR(MAX)    NOT NULL,
    [IsPublished]      BIT              NOT NULL DEFAULT 1,
    [UpdatedAt]        DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    CONSTRAINT [UQ_Pages_Slug] UNIQUE ([Slug])
);

CREATE TABLE [cms].[ThemeConfigs] (
    [Id]                  UNIQUEIDENTIFIER NOT NULL CONSTRAINT [PK_ThemeConfigs] PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    [Name]                NVARCHAR(128)    NOT NULL,
    [PresetKey]           NVARCHAR(64)     NULL, -- Default, BerMonths, Sale1111, Sale1212, PaydaySale, Summer
    [Version]             INT              NOT NULL DEFAULT 1,
    [Status]              NVARCHAR(32)     NOT NULL DEFAULT 'Draft', -- Draft, Published, Archived
    [TokensJson]          NVARCHAR(MAX)    NOT NULL,
    [FontsJson]           NVARCHAR(MAX)    NOT NULL,
    [RadiusJson]          NVARCHAR(MAX)    NOT NULL,
    [AnimationIntensity]  NVARCHAR(32)     NOT NULL DEFAULT 'Full', -- Full, Reduced, Minimal
    [ContrastWarnings]    NVARCHAR(MAX)    NULL,
    [PublishedAt]         DATETIMEOFFSET   NULL,
    [CreatedAt]           DATETIMEOFFSET   NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE [cms].[StoreSettings] (
    [Key]        NVARCHAR(128)  NOT NULL CONSTRAINT [PK_StoreSettings] PRIMARY KEY,
    [GroupName]  NVARCHAR(64)   NOT NULL, -- Business, Payments, Shipping, Tax, Templates, Integrations
    [ValueJson]  NVARCHAR(MAX)  NOT NULL,
    [UpdatedAt]  DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);
GO

