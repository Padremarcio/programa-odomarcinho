ALTER TABLE account ADD COLUMN savings_balance_cents INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE account ADD COLUMN savings_yield_cents INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE account ADD COLUMN savings_last_yield_at INTEGER;
--> statement-breakpoint
CREATE TABLE loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purpose TEXT NOT NULL DEFAULT '',
  principal_cents INTEGER NOT NULL,
  months INTEGER NOT NULL,
  monthly_rate_bps INTEGER NOT NULL,
  installment_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  paid_cents INTEGER NOT NULL DEFAULT 0,
  paid_installments INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ativo',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  cashback_cents INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'saldo',
  status TEXT NOT NULL DEFAULT 'confirmado',
  created_at INTEGER NOT NULL
);
