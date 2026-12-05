# RG Gadget — "Your tech, in orbit."

Philippine gadget e-commerce storefront and admin back office built around the **ORBIT** brand concept.

## Stack
Everything runs on Cloudflare's free tier. Live site: **https://rggadget.pages.dev**
- **Frontend**: Next.js 16 (App Router, static export), React 19, TypeScript, Tailwind CSS, TanStack Query, Framer Motion, GSAP, Lucide Icons. ESLint 9 + Vitest.
- **API**: TypeScript + [Hono](https://hono.dev) on **Cloudflare Pages Functions**, served same-origin at `/api/v1`. JWT access + rotating refresh tokens in `httpOnly` cookies, PBKDF2 password hashing, optional TOTP 2FA, role-based access, audit log.
- **Database**: Cloudflare **D1** (SQLite). Stock and coupon limits are enforced by database triggers inside atomic batches.
- **Uploads**: bank-transfer receipts in Cloudflare **Workers KV** (type-checked by magic bytes, admin-only download).
- **Locale & Currency**: `Asia/Manila`, Philippine Peso, PSGC address hierarchy, `+63 9XX XXX XXXX` mobile validation, Data Privacy Act (RA 10173) requests.

The storefront and the admin panel both read and write through the API. The browser only keeps the cart, wishlist, compare list and consent choice in `localStorage`.

## Structure
```
RG-Gadget/apps/web/
├── src/                 # Next.js storefront + /admin back office + /styleguide
├── server/              # API: Hono app, auth, catalog/checkout logic, routes (public, auth, admin)
├── functions/api/v1/    # Cloudflare Pages Functions entry ([[route]].ts → server/app.ts)
├── migrations/          # D1 schema (0001) and seed data (0002)
├── scripts/             # create-admin.mjs
├── public/_headers      # security headers;  public/_redirects: old /product/:slug links
└── wrangler.toml        # D1 + KV bindings
```

## Running locally
Requirements: Node.js 20+.

```bash
npm install
cd apps/web
echo "JWT_SECRET=$(openssl rand -hex 32)" > .dev.vars
npm run db:migrate:local
node scripts/create-admin.mjs you@example.com "Your Name" /tmp/admin.sql ./.admin-local.txt
npx wrangler d1 execute rggadget --local --file /tmp/admin.sql
npm run preview          # builds and serves site + API at http://localhost:8788
```
The admin password is written to the credentials file you name (keep it out of git).

## Checks
```bash
cd apps/web && npm run typecheck && npm run lint && npm run test && npm run build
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

## Deploying (free: rggadget.pages.dev)
```bash
cd apps/web
npx wrangler login
npm run deploy           # build, apply D1 migrations, upload to Cloudflare Pages
```
One-time setup (already done for the live site): `wrangler d1 create rggadget`, `wrangler kv namespace create rggadget-uploads`
(put both IDs in `wrangler.toml`), `wrangler pages project create rggadget`, and
`openssl rand -hex 32 | wrangler pages secret put JWT_SECRET --project-name rggadget`.
Create or reset an admin with `scripts/create-admin.mjs`, then `wrangler d1 execute rggadget --remote --file <sql>`.

Online payment channels (GCash, Maya, cards) stay off unless `ONLINE_PAYMENTS_ENABLED=true`: checkout offers Cash on Delivery and Bank Transfer only. Set the store's legal details and bank-transfer instructions in **Admin → Settings** before taking real orders.

A custom domain can be attached later in the Cloudflare dashboard (Workers & Pages → rggadget → Custom domains).
