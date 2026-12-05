# RG Gadget: Deploying to a single server

This puts the whole shop on one Linux server:

| Address | What runs there |
| --- | --- |
| `https://rggadget.page` | Storefront and admin panel (`/admin`) |
| `https://www.rggadget.page` | Redirects to the address above |
| `https://api.rggadget.page` | API |

Caddy handles HTTPS certificates automatically. SQL Server Express (free) stores the data. Everything runs with Docker Compose from [`docker-compose.prod.yml`](../docker-compose.prod.yml).

Replace `rggadget.page` with your real domain everywhere below.

---

## 1. Buy the domain
Buy it from any registrar: Cloudflare Registrar, Porkbun or Namecheap.

Note: `.page` domains only work over HTTPS. That is fine, because Caddy sets HTTPS up for you.

## 2. Create the server
- **Provider:** any VPS host, for example Hetzner Cloud, DigitalOcean, Vultr or Linode. A server in Singapore or Tokyo is closest to Philippine shoppers.
- **Size:** at least **2 vCPU / 4 GB RAM / 40 GB disk**. SQL Server alone needs 2 GB of memory.
- **CPU type:** **x86_64 (Intel/AMD)**, not ARM. SQL Server has no ARM image.
- **Operating system:** Ubuntu 24.04 LTS.
- **Access:** add your SSH key when you create the server.

Write down the server's **public IPv4 address**.

## 3. Point the domain at the server
In your registrar's DNS settings, add these records, using the server's IP:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `<server IP>` |
| A | `www` | `<server IP>` |
| A | `api` | `<server IP>` |

If you use Cloudflare DNS, set these records to **DNS only** (grey cloud). Caddy then issues the certificates itself.

DNS changes usually take effect within minutes, but can take a few hours. You can check with `ping api.rggadget.page`.

## 4. Install Docker on the server
```bash
ssh root@<server IP>
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

## 5. Get the code and create the secrets
```bash
git clone https://github.com/nafis217/rg-gadget.git /opt/rg-gadget
cd /opt/rg-gadget
./deploy/generate-secrets.sh rggadget.page you@yourmail.com
```
The script writes `deploy/.env.production`. This file holds the database password, the login-token secret and the first admin password. Only `root` can read it, and git ignores it.

The script also prints the first admin password. **Save it in a password manager now.**

To start with the 8 demo products, edit `deploy/.env.production` and set `SEED_DEMO_CATALOG=true` **before** the first start.

## 6. Start the shop
```bash
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production up -d --build
```
The first build takes about 5–10 minutes. On first start the API creates the database tables and the first SuperAdmin account.

Check that everything is up:
```bash
docker compose -f docker-compose.prod.yml ps
curl https://api.rggadget.page/api/v1/storefront/config
```

## 7. First-time setup in the admin panel
1. Open `https://rggadget.page/admin/login` and sign in with the email and password from step 5.
2. **Settings:**
   - Turn on **two-factor authentication**.
   - Fill in the business name, DTI number, address, phone and support email.
   - Fill in the **bank transfer instructions** (bank, account name, account number). Customers see these at checkout.
   - Fill in the warranty terms.
3. **Products:** add your products and set their stock in **Inventory**.
4. **Settings → Staff accounts:** add staff with the role they need.

## 8. Payments at launch
Only **Cash on Delivery** and **Bank Transfer** are offered.

The GCash, Maya, card and installment channels go through sandbox (test) adapters, because no real PayMongo, Xendit or HitPay integration exists yet. They stay hidden while `Payments__OnlineEnabled` is `false`. That is the default in `docker-compose.prod.yml`.

Turn them on only after a real gateway integration is added and tested.

Bank transfers show up in **Admin → Orders** as "AwaitingVerification". Open the order, check the uploaded receipt, and click **Verify**.

## Updating the shop
```bash
cd /opt/rg-gadget
git pull
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production up -d --build
```
Database changes (EF Core migrations) are applied automatically when the API starts.

## Backups
Back up the database and the uploaded receipts, and copy them off the server. At minimum, do this daily:
```bash
cd /opt/rg-gadget && set -a && . deploy/.env.production && set +a
docker compose -f docker-compose.prod.yml exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C \
  -Q "BACKUP DATABASE RgGadgetDb TO DISK='/var/opt/mssql/backup-$(date +%F).bak'"
docker compose -f docker-compose.prod.yml cp sqlserver:/var/opt/mssql/backup-$(date +%F).bak ./
docker run --rm -v rggadget_api_storage:/data -v "$PWD":/out alpine tar czf /out/uploads-$(date +%F).tgz -C /data .
```
Most VPS providers also offer automatic server snapshots for a small fee. Turn them on.

## Troubleshooting
| Symptom | Fix |
| --- | --- |
| Browser shows a certificate error | DNS is not pointing at the server yet, or Cloudflare proxy (orange cloud) is on. Check with `docker compose -f docker-compose.prod.yml logs caddy`. |
| Admin login keeps returning to the login page | `DOMAIN` in `deploy/.env.production` must be the bare domain (`rggadget.page`, without `www` or `https://`). |
| API container restarts | Run `docker compose -f docker-compose.prod.yml logs api`. The API refuses to start if a secret is missing or is a demo value. |
| SQL Server exits immediately | The server has less than 2 GB RAM, or it is an ARM server. |
| Forgot the admin password | Another SuperAdmin can deactivate and recreate the account. If you have no other SuperAdmin, ask a developer to reset it in the database. |
