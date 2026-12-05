> **Note:** historical design document. The live system now runs on Cloudflare Pages Functions (TypeScript/Hono) + D1; see the README and `apps/web/migrations/` for the current schema.

# RG Gadget — Architecture & Implementation Plan

## 1. Brand & Product Principles
- **Brand**: **RG Gadget** — *"Your tech, in orbit."*
- **Visual Motif ("ORBIT")**: Thin gradient ring (`linear-gradient(120deg, var(--violet), var(--aqua))`) used in logo mark (`RG` inside the open ring, followed by `GADGET`), loader, hero ring, active states, and order-success confetti ring.
- **Compliance**: Never claim to be an authorized Apple or DJI reseller. DJI drone pages include a short CAAP reminder linking to `https://www.caap.gov.ph/rpas-regulations/` without inventing legal limits.
- **Locale**: English with light Taglish in editable promos (e.g., *"Sulit deals"*), currency `PHP` (`₱94,990`), timezone `Asia/Manila`, mobile-first starting at `360px`.
- **No Fake Urgency**: No fake timers, fake stock counts, or fake recent-buyer toasts.

---

## 2. Monorepo Folder Structure

```text
RG-Gadget/
├── apps/
│   ├── web/                                # Next.js 15+ App Router (TypeScript)
│   │   ├── public/
│   │   │   ├── manifest.webmanifest        # Installable PWA manifest
│   │   │   ├── icons/                      # PWA icons
│   │   │   └── placeholders/               # Replaceable SVG/WebP product & hero placeholders
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (storefront)/           # Storefront layout (Header, Footer, Mobile Bar, Pop-ups)
│   │       │   │   ├── page.tsx            # Homepage (12 ordered sections via StorefrontBuilder)
│   │       │   │   ├── shop/               # Category & search listing + filters
│   │       │   │   ├── product/[slug]/     # Product detail (variant backdrop tint, CAAP notice, specs)
│   │       │   │   ├── compare/            # Up to 4 products side-by-side
│   │       │   │   ├── wishlist/           # Saved items
│   │       │   │   ├── checkout/           # Guest checkout + PSGC + PH payments
│   │       │   │   ├── orders/track/       # Order tracking
│   │       │   │   ├── account/            # Customer account, orders, privacy deletion request
│   │       │   │   ├── trade-in/           # Trade-in request form
│   │       │   │   ├── warranty/           # Warranty claim form
│   │       │   │   ├── stores/             # Store & pickup locations (from StoreSettings)
│   │       │   │   └── [policySlug]/       # Privacy Policy (DPA 2012), Terms, Shipping, Returns
│   │       │   ├── admin/                  # /admin Back Office (RBAC protected)
│   │       │   │   ├── page.tsx            # Dashboard (KPIs, charts, low stock)
│   │       │   │   ├── products/           # Catalog, variants, serials/IMEI, CSV import/export
│   │       │   │   ├── inventory/          # Multi-location stock, adjustments, alerts
│   │       │   │   ├── orders/             # Pipeline, COD verification, packing slip, refunds
│   │       │   │   ├── customers/          # Customers, reviews moderation, trade-ins, warranties
│   │       │   │   ├── marketing/          # Coupons, flash sales, bundles, pop-up builder, announcements
│   │       │   │   ├── storefront/         # Drag-and-drop homepage builder, menus, pages, blog
│   │       │   │   ├── theme/              # Theme studio (tokens, seasonal presets, contrast check, rollback)
│   │       │   │   ├── reports/            # Sales/inventory/tax reports + CSV export
│   │       │   │   ├── settings/           # Unknown business details, payments, shipping, taxes, roles, audit log
│   │       │   │   └── login/              # Admin login + 2FA
│   │       │   ├── styleguide/             # Phase 2 Design System & Component Showcase
│   │       │   ├── sitemap.ts              # Dynamic SEO sitemap
│   │       │   └── robots.ts
│   │       ├── components/
│   │       │   ├── ui/                     # shadcn/ui primitives (tokenized, zero hardcoded hex)
│   │       │   ├── orbit/                  # OrbitRing, OrbitLogo, OrbitLoader, OrbitHero
│   │       │   ├── storefront/             # Header, MegaMenu, CartDrawer, MobileBar, ChatFab, Popups
│   │       │   └── admin/                  # AdminShell, DataTable, SectionBuilder, ThemeStudio
│   │       ├── lib/
│   │       │   ├── api-client.ts           # Typed fetch wrapper + refresh cookie handling
│   │       │   ├── currency.ts             # PHP formatter (₱94,990)
│   │       │   ├── psgc.ts                 # Maintained PSGC Region/Province/City/Barangay loader
│   │       │   ├── phone.ts                # +63 9XX XXX XXXX validator & formatter
│   │       │   └── consent.ts              # DPA 2012 consent state (gates GA4 & Meta Pixel)
│   │       └── styles/
│   │           └── tokens.css              # CSS custom properties, zone themes, light/dark modes
│   │
│   └── api/                                # ASP.NET Core 8 Web API (.NET 8)
│       ├── RgGadget.sln
│       ├── Dockerfile
│       ├── src/
│       │   ├── RgGadget.Domain/            # Entities, Enums, ValueObjects (Money/PHP), Domain Events
│       │   ├── RgGadget.Application/       # DTOs, Validators, Services, Interfaces (IPaymentGateway, IFileStorageService)
│       │   ├── RgGadget.Infrastructure/    # EF Core DbContext, SQL Server Migrations, Hangfire Jobs, Payment Adapters, Local/S3 Storage
│       │   └── RgGadget.Api/               # Controllers, Auth/RBAC Policies, Rate Limiting, CSRF, Swagger, Webhooks
│       └── tests/
│           └── RgGadget.Tests/             # xUnit tests: pricing, checkout, stock reservation, RBAC permissions
│
├── packages/
│   └── shared/                             # Shared TS contracts & Zod validation schemas
│
└── docs/
    ├── architecture-plan.md
    ├── database-schema.md
    └── schema.sql
```

---

## 3. Core Technical Decisions

### 3.1 Color Tokens & Zone Themes
- **Zero hardcoded hex in components**: All UI components reference CSS variables (`--ink`, `--ink-2`, `--paper`, `--white`, `--violet`, `--violet-soft`, `--aqua`, `--amber`, `--lime`, `--muted`, `--muted-dark`, `--success`, `--danger`, `--orbit-gradient`).
- **Zone Themes (500ms smooth transition)**:
  - `apple`: `--paper` background, `--ink` text, `--violet` primary actions.
  - `dji`: `--ink` background, `--aqua` accents, HUD-style spec lines.
  - `fitness`: `--ink` background, `--lime` accents, bold tabular counters.
  - `product`: Variant selection dynamically sets `--variant-glow` from `ProductVariant.BackdropHex` stored in admin.
- **WCAG AA**: Minimum `4.5:1` contrast enforced; `--aqua` is never used as text on white; `--lime` is used on `--ink` only. Theme Studio validates contrast before publishing.

### 3.2 Transactional Stock Reservation & Pricing Integrity
- Client-submitted prices are **never trusted**. `OrderService` recalculates item prices, variant adjustments, flash-sale prices, bundle discounts, coupon discounts, shipping fees, and VAT/tax on the server using `decimal(18,2)`.
- Checkout acquires a SQL Server transaction (`IsolationLevel.ReadCommitted` with row-level `UPDLOCK` on `InventoryItems` or optimistic concurrency `RowVersion`) and creates `StockReservations` with an expiry (e.g., 15 minutes for online payment, immediate deduction upon confirmation/COD verification). Expired reservations are released by a Hangfire recurring job.

### 3.3 Philippine Payment Gateway Abstraction
- `IPaymentGateway` interface supports **PayMongo**, **Xendit**, and **HitPay** behind one unified contract:
  - Methods: `CreateCheckoutSessionAsync`, `VerifyWebhookSignature`, `ParseWebhookEvent`, `RefundAsync`.
  - Supported channels: GCash, Maya, QR Ph, Cards, Card Installments, BillEase / Home Credit (capability-flagged per merchant account), Bank Transfer (with proof upload in `Payments`), and COD (enforced against `StoreSettings.CodMaxAmountPhp`).
- Webhooks verify cryptographic signatures (`HMAC-SHA256` / provider header) and log `ProviderEventId` in `PaymentWebhookEvents` with a unique index for strict idempotency.

### 3.4 Auth, RBAC & Data Privacy Act of 2012
- **JWT + Refresh Tokens**: Short-lived JWT access token + rotating refresh token stored in `httpOnly`, `SameSite=Lax` (or `Strict`) cookies.
- **Admin Roles**: `SuperAdmin`, `Manager`, `Inventory`, `OrderStaff`, `Support`, `Marketing`. Enforced via ASP.NET Core `[Authorize(Policy = "...")]` attributes and recorded in `AuditLogs`.
- **Admin 2FA**: TOTP (authenticator app) required for admin accounts.
- **DPA 2012**: Explicit consent logging, privacy notice, cookie consent gating GA4/Meta Pixel, and customer self-service data deletion request workflow (`DataPrivacyRequests`).

---

## 4. Unknown Business Details (Stored in Admin `StoreSettings`, Never Invented)
The following fields will be seeded as `[PLACEHOLDER — SET IN ADMIN]` and editable in `/admin/settings`:
1. Legal Business Name & Trade Name
2. DTI Registration Number / SEC Registration
3. BIR TIN & Business Permit Number
4. Physical Store / Pickup Address (Region, Province, City, Barangay, Street, ZIP)
5. Store Operating Hours
6. Official Contact Phone / Mobile (`+63`)
7. Official Support Email & DPO (Data Protection Officer) Email
8. Social & Messaging Links (Messenger, Viber, WhatsApp, Facebook, Instagram, TikTok)
9. Standard Store Warranty Terms & Return/Exchange Window
10. Bank Transfer Account Details (Bank Name, Account Name, Account Number)
11. Shipping Courier Rates & Free-Shipping Threshold (PHP)
12. COD Maximum Order Amount (PHP)

---

## 5. Eight-Phase Delivery Roadmap
1. **Phase 1**: Plan, folder structure, database schema *(Current)*
2. **Phase 2**: Design system (`tokens.css`, typography, Orbit components, shadcn/ui) and `/styleguide` page
3. **Phase 3**: ASP.NET Core 8 API, EF Core migrations, JWT/cookie auth, RBAC, 2FA, AuditLog, Swagger, seed data
4. **Phase 4**: Admin back office (Products, Variants, Serials/IMEI, Inventory, Storefront Builder, Settings)
5. **Phase 5**: Storefront pages (12-section Homepage, Shop/Filters, Product Detail, Compare, Wishlist, Trade-in, Warranty, Policies)
6. **Phase 6**: Cart drawer, PH Checkout (PSGC, `+63`, couriers), Sandbox Payment Gateway + Webhooks + Order Tracking
7. **Phase 7**: Framer Motion + GSAP ScrollTrigger animations, Admin Pop-up Builder, Spin-the-Orbit, Theme Studio (presets + rollback)
8. **Phase 8**: Unit/integration tests (pricing, checkout, stock, permissions), Lighthouse/WCAG AA/LCP optimization, PWA, Deployment Guide

