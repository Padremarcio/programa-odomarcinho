DROP TABLE entries;
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
CREATE TABLE account (
  id INTEGER PRIMARY KEY,
  holder_name TEXT NOT NULL,
  balance_cents INTEGER NOT NULL DEFAULT 0,
  credit_limit_cents INTEGER NOT NULL DEFAULT 500000,
  debit_theme TEXT NOT NULL DEFAULT 'acido',
  credit_theme TEXT NOT NULL DEFAULT 'blackout',
  debit_blocked INTEGER NOT NULL DEFAULT 0,
  credit_blocked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  counterparty TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
