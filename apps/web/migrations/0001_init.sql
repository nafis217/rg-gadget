-- RG Gadget schema for Cloudflare D1 (SQLite).
-- Money is stored in pesos (REAL, 2 decimals). Timestamps are ISO-8601 UTC strings.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  email_norm TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  mobile TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Customer',
  is_active INTEGER NOT NULL DEFAULT 1,
  totp_secret TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  replaced_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_refresh_user ON refresh_tokens(user_id);

-- Failed sign-in attempts, for throttling (KV/rate-limit bindings are not needed this way).
CREATE TABLE login_failures (
  key TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_login_failures ON login_failures(key, created_at);

CREATE TABLE categories (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  zone_theme TEXT NOT NULL DEFAULT 'default',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE brands (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT,
  description TEXT,
  category_slug TEXT NOT NULL REFERENCES categories(slug),
  brand_slug TEXT NOT NULL REFERENCES brands(slug),
  condition TEXT NOT NULL DEFAULT 'BrandNew',
  publish_status TEXT NOT NULL DEFAULT 'Draft',
  is_pre_order INTEGER NOT NULL DEFAULT 0,
  pre_order_eta TEXT,
  is_dji_drone INTEGER NOT NULL DEFAULT 0,
  whats_in_box TEXT NOT NULL DEFAULT '[]',
  specs TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT
);

-- One stock location (MNL-MAIN), so inventory lives on the variant row.
CREATE TABLE variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  sku TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  color_name TEXT,
  color_hex TEXT,
  backdrop_hex TEXT,
  storage TEXT,
  ram TEXT,
  price REAL NOT NULL,
  compare_at REAL,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_default INTEGER NOT NULL DEFAULT 0,
  on_hand INTEGER NOT NULL DEFAULT 0,
  reserved INTEGER NOT NULL DEFAULT 0,
  reorder_level INTEGER NOT NULL DEFAULT 5
);
CREATE INDEX ix_variants_product ON variants(product_id);

-- Never sell stock that isn't there: any statement that would reserve more than is on hand
-- aborts the whole D1 batch (the checkout transaction).
CREATE TRIGGER variants_stock_guard
BEFORE UPDATE OF on_hand, reserved ON variants
WHEN NEW.reserved > NEW.on_hand OR NEW.reserved < 0 OR NEW.on_hand < 0
BEGIN
  SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;

CREATE TABLE inventory_adjustments (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES variants(id),
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  actor_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE serials (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES variants(id),
  serial TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'InStock',
  created_at TEXT NOT NULL
);

CREATE TABLE flash_items (
  variant_id TEXT PRIMARY KEY REFERENCES variants(id),
  sale_price REAL NOT NULL,
  cap INTEGER,
  sold INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL
);

CREATE TABLE coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL,
  discount_value REAL NOT NULL,
  min_spend REAL NOT NULL DEFAULT 0,
  max_uses INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT,
  ends_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- Two checkouts can never both take the last use of a capped coupon.
CREATE TRIGGER coupons_use_guard
BEFORE UPDATE OF used_count ON coupons
WHEN NEW.max_uses IS NOT NULL AND NEW.used_count > NEW.max_uses
BEGIN
  SELECT RAISE(ABORT, 'COUPON_USED_UP');
END;

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  user_id TEXT,
  email TEXT NOT NULL,
  mobile TEXT NOT NULL,
  address TEXT NOT NULL,
  courier TEXT NOT NULL,
  subtotal REAL NOT NULL,
  discount REAL NOT NULL,
  shipping_fee REAL NOT NULL,
  tax REAL NOT NULL,
  total REAL NOT NULL,
  coupon_code TEXT,
  status TEXT NOT NULL,
  -- reserved: stock held for the order; committed: deducted on payment; released: returned on cancel.
  stock_state TEXT NOT NULL DEFAULT 'reserved',
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX ix_orders_created ON orders(created_at);
CREATE INDEX ix_orders_user ON orders(user_id);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  variant_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  variant_title TEXT NOT NULL,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  line_total REAL NOT NULL
);
CREATE INDEX ix_order_items_order ON order_items(order_id);

CREATE TABLE order_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  actor_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_order_history_order ON order_history(order_id);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  gateway TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  amount REAL NOT NULL,
  session_id TEXT,
  proof_url TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_payments_order ON payments(order_id);

CREATE TABLE shipments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  courier TEXT NOT NULL,
  tracking_number TEXT,
  estimated_delivery TEXT,
  shipped_at TEXT,
  delivered_at TEXT
);

-- value is JSON: a string, number or boolean.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE sections (
  key TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE themes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  preset_key TEXT,
  version INTEGER NOT NULL UNIQUE,
  status TEXT NOT NULL,
  violet TEXT NOT NULL,
  intensity TEXT NOT NULL,
  published_at TEXT
);

CREATE TABLE announcements (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE spin_prizes (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  coupon_code TEXT,
  weight INTEGER NOT NULL,
  odds_display TEXT NOT NULL,
  terms TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE spin_logs (
  session_key TEXT PRIMARY KEY,
  prize_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE back_in_stock (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES variants(id),
  email TEXT NOT NULL,
  notified_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE trade_ins (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_mobile TEXT NOT NULL,
  device_model TEXT NOT NULL,
  condition_notes TEXT NOT NULL,
  estimated_php REAL,
  status TEXT NOT NULL DEFAULT 'Submitted',
  created_at TEXT NOT NULL
);

CREATE TABLE warranty_claims (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  serial_or_imei TEXT,
  customer_email TEXT NOT NULL,
  customer_mobile TEXT NOT NULL,
  issue_summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TEXT NOT NULL
);

CREATE TABLE privacy_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  request_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  notes TEXT,
  processed_by TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before_json TEXT,
  after_json TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_audit_created ON audit_logs(created_at);
