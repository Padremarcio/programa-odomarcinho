CREATE TABLE digital_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'credito',
  theme TEXT NOT NULL DEFAULT 'ultravioleta',
  number TEXT NOT NULL,
  cvv TEXT NOT NULL,
  expiry TEXT NOT NULL,
  limit_cents INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE transactions ADD COLUMN digital_card_id INTEGER;
