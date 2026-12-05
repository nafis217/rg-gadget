# RG Gadget — Deployment Guide

## 1. Prerequisites
- Node.js 20+ (tested on `v24.9.0`)
- .NET 8 SDK (or .NET 10 SDK with `RollForward=Major`)
- SQL Server 2022 (via Docker Compose or managed Azure SQL / RDS)
- S3-compatible object storage (Cloudflare R2, AWS S3, or MinIO) for production image uploads

## 2. Environment Setup
1. Copy `.env.example` to `.env` and fill in strong secrets:
   - `Jwt__AccessTokenSecret` (min 32 chars)
   - `ConnectionStrings__DefaultConnection`
   - `Payments__PayMongo__*`, `Payments__Xendit__*`, or `Payments__HitPay__*`
   - `Storage__S3*` for production media
2. Set unknown business details (DTI number, store address, phone, warranty terms, courier rates, COD max) in `/admin/settings`.

## 3. Running with Docker Compose
```bash
docker compose up --build -d
```
- Storefront: `http://localhost:3000`
- Admin Back Office: `http://localhost:3000/admin`
- Styleguide: `http://localhost:3000/styleguide`
- API + Swagger: `http://localhost:5000/swagger`
- Mailpit (Dev Email): `http://localhost:8025`

## 4. Database Migrations (SQL Server)
Apply [`schema.sql`](file:///Users/nafisalsafayet/Desktop/projects/RG-Gadget/docs/schema.sql) or run EF Core migrations against your SQL Server instance.

## 5. Production Checklist
- Enable HTTPS (`Auth__RequireHttps=true`) so `httpOnly` JWT cookies carry the `Secure` flag.
- Enable 2FA for all admin accounts via `/api/v1/auth/2fa/setup`.
- Switch `Payments__SandboxMode=false` and configure production webhook secrets.
- Configure `NEXT_PUBLIC_GA4_ID` and `NEXT_PUBLIC_META_PIXEL_ID` (loaded only after user DPA 2012 consent).

