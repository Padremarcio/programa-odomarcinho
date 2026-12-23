CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  loan_annual_rate_bps INTEGER NOT NULL DEFAULT 3600,
  savings_monthly_rate_bps INTEGER NOT NULL DEFAULT 500,
  loan_max_cents INTEGER NOT NULL DEFAULT 10000000
);
--> statement-breakpoint
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  cashback_bps INTEGER NOT NULL DEFAULT 500,
  tag TEXT NOT NULL DEFAULT '',
  image_key TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
