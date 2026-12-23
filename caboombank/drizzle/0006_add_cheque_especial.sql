ALTER TABLE account ADD COLUMN overdraft_limit_cents INTEGER NOT NULL DEFAULT 10000000;
--> statement-breakpoint
ALTER TABLE invites ADD COLUMN overdraft_limit_cents INTEGER NOT NULL DEFAULT 0;
