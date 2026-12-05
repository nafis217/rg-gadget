# RG Gadget — "Your tech, in orbit."

Philippine gadget e-commerce storefront and admin back office built around the **ORBIT** brand concept.

## Stack
- **Frontend (`apps/web`)**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS (CSS token architecture), TanStack Query, Framer Motion, GSAP ScrollTrigger, Lucide Icons. ESLint 9 + Vitest.
- **Backend (`apps/api`)**: ASP.NET Core (.NET 10) Web API, Entity Framework Core 10, SQL Server, JWT access + refresh tokens in `httpOnly` cookies, optional TOTP 2FA, Hangfire background jobs, pluggable `IFileStorageService` (Local / S3-compatible) and `IPaymentGateway` (PayMongo / Xendit / HitPay, sandbox by default).
- **Locale & Currency**: `Asia/Manila` (UTC+8), Philippine Peso, PSGC address hierarchy, `+63 9XX XXX XXXX` mobile validation, Data Privacy Act of 2012 (RA 10173) requests.

The storefront and the admin panel both read and write through the API: catalog, prices, stock, flash sales, checkout totals, orders, theme, homepage sections, pop-up toggles and store settings all live in the database. The browser only keeps the cart, wishlist, compare list and consent choice in `localStorage`.

## Monorepo Structure
```
RG-Gadget/
├── apps/
│   ├── web/                 # Next.js storefront + /admin back office + /styleguide
│   └── api/                 # ASP.NET Core Web API (Domain / Application / Infrastructure / Api) + tests
├── docs/                    # Architecture plan, database schema, deployment guide
├── docker-compose.yml       # SQL Server 2022, Mailpit, API, Web
└── .env.example             # Environment variable template
```

## Running locally
Requirements: Node.js 20+, .NET 10 SDK.

```bash
npm install
npm run dev:api        # http://localhost:5000 (in-memory database + demo data in Development)
npm run dev:web        # http://localhost:3000
```

In Development the API seeds a demo catalog and a demo admin:

| URL | Email | Password |
| --- | --- | --- |
| http://localhost:3000/admin/login | `admin@rggadget.ph` | `OrbitAdmin!2026` |

Swagger is available at http://localhost:5000/swagger (Development only).

Or run everything with Docker: `docker compose up --build`.

## Checks
```bash
npm run lint:web && npm run test:web && npm run build:web
npm run test:api
```

## Admin roles
| Area | Roles |
| --- | --- |
| Dashboard | any staff role |
| Products, inventory, serials | SuperAdmin, Manager, Inventory |
| Orders, payment verification, shipping | SuperAdmin, Manager, OrderStaff |
| Marketing, coupons, theme, homepage sections | SuperAdmin, Manager, Marketing |
| Customer requests (trade-in, warranty, privacy) | SuperAdmin, Manager, Support |
| Store settings | SuperAdmin, Manager |
| Staff accounts | SuperAdmin |

SuperAdmins and Managers can turn on 2FA for their own account from **Settings**. Admin changes are written to the audit log.

## Production notes
Step-by-step single-server deployment (Docker Compose + Caddy HTTPS + SQL Server): [`docs/deployment-guide.md`](docs/deployment-guide.md), using `docker-compose.prod.yml`.

Online payment channels (GCash, Maya, cards) use sandbox adapters, so production runs with `Payments__OnlineEnabled=false`: checkout offers Cash on Delivery and Bank Transfer only until real gateway integrations are added.

See also `.env.example`. The API refuses to start outside Development unless:
- `Jwt__AccessTokenSecret` is a random value of at least 32 bytes, and
- every gateway's `Payments__*__WebhookSecret` is set.

Also set:
- `Auth__RequireHttps=true` (cookies marked `Secure`).
- `Auth__CookieDomain` to the shared parent domain (e.g. `rggadget.ph`) when the web app and API are on different subdomains (`www.` / `api.`). Otherwise the web app's `/admin` guard cannot see the login cookie.
- `Cors__AllowedOrigins` to the storefront origin(s).
- `ForwardedHeaders__KnownProxies` to your reverse proxy IP(s), so rate limiting and audit logs see real client IPs.
- `Seed__AdminPassword` once, to create the first SuperAdmin. Demo products are not seeded outside Development unless `Seed__DemoCatalog=true`.
