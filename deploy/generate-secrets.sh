#!/usr/bin/env bash
# Creates deploy/.env.production with strong random secrets. Run once, on the server.
# Usage: ./deploy/generate-secrets.sh <domain> <admin-email>
set -euo pipefail
cd "$(dirname "$0")"

DOMAIN="${1:?Usage: $0 <domain> <admin-email>}"
ADMIN_EMAIL="${2:?Usage: $0 <domain> <admin-email>}"
OUT=.env.production

if [[ -e "$OUT" ]]; then
  echo "deploy/$OUT already exists; keeping it. (The database keeps using the password inside it.)" >&2
  exit 1
fi

rand() { openssl rand -base64 64 | tr -dc 'A-Za-z0-9' | head -c "$1"; }

# SQL Server requires upper case, lower case, a digit and a symbol.
MSSQL_SA_PASSWORD="Rg$(rand 28)!9a"
ADMIN_PASSWORD="$(rand 20)"
JWT_ACCESS_SECRET="$(rand 64)"

umask 077
{
  echo "DOMAIN=$DOMAIN"
  echo "ACME_EMAIL=$ADMIN_EMAIL"
  echo "ADMIN_EMAIL=$ADMIN_EMAIL"
  echo "ADMIN_PASSWORD=$ADMIN_PASSWORD"
  echo "MSSQL_SA_PASSWORD=$MSSQL_SA_PASSWORD"
  echo "JWT_ACCESS_SECRET=$JWT_ACCESS_SECRET"
  echo "# true = also create the 8 demo products on the first start"
  echo "SEED_DEMO_CATALOG=false"
} > "$OUT"

echo "Wrote deploy/$OUT (readable only by you)."
echo
echo "First admin login:  https://$DOMAIN/admin/login"
echo "  email:    $ADMIN_EMAIL"
echo "  password: $ADMIN_PASSWORD"
echo
echo "Save this password in a password manager, then turn on 2FA in Admin > Settings."
