CREATE TABLE invites (
  id integer PRIMARY KEY AUTOINCREMENT,
  code text NOT NULL,
  recipient text NOT NULL DEFAULT '',
  used integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL
);
