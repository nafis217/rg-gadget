# RG Gadget — "Your tech, in orbit."

Production-ready Philippine gadget e-commerce storefront and admin back office built around the **ORBIT** brand concept.

## Stack
- **Frontend (`apps/web`)**: Next.js (App Router), TypeScript, Tailwind CSS (CSS token architecture), shadcn/ui, TanStack Query, Framer Motion, GSAP ScrollTrigger, Lucide Icons.
- **Backend (`apps/api`)**: ASP.NET Core 8 Web API, Entity Framework Core, SQL Server, JWT Access + Refresh Tokens (`httpOnly` cookies), Hangfire background jobs, pluggable `IFileStorageService` (Local / S3-compatible), pluggable `IPaymentGateway` (PayMongo / Xendit / HitPay).
- **Locale & Currency**: `Asia/Manila` (`UTC+8`), Philippine Peso (`₱94,990`), PSGC address hierarchy, `+63 9XX XXX XXXX` mobile validation, Data Privacy Act of 2012 compliance.

## Monorepo Structure
```
RG-Gadget/
├── apps/
│   ├── web/                 # Next.js App Router (Storefront + /admin + /styleguide)
│   └── api/                 # ASP.NET Core 8 Web API + EF Core + Hangfire + Tests
├── packages/
│   └── shared/              # Shared TypeScript types, PSGC types, Zod schemas
├── docs/
│   ├── architecture-plan.md # 8-phase build plan & folder structure
│   ├── database-schema.md   # Complete SQL Server / EF Core schema & ERD
│   └── schema.sql           # Executable SQL Server DDL script
├── docker-compose.yml       # SQL Server 2022, Mailpit, API, Web
├── .env.example             # Environment variable template
└── package.json             # Monorepo scripts
```

## Build Phases
1. **Phase 1**: Plan, folder structure, database schema *(current)*
2. **Phase 2**: Design system and `/styleguide` page
3. **Phase 3**: API, auth, roles
4. **Phase 4**: Admin products, inventory, storefront builder
5. **Phase 5**: Storefront pages
6. **Phase 6**: Cart, checkout, payments in sandbox mode
7. **Phase 7**: Animations, pop-ups, theme studio
8. **Phase 8**: Testing, speed, accessibility, deployment guide

