-- Kept independently of expiring invitations. No seat or invitation tokens.
CREATE TABLE games (
  series TEXT NOT NULL,
  attempt INTEGER NOT NULL,
  started INTEGER NOT NULL,
  stadium TEXT NOT NULL CHECK(stadium IN ('bx10','bx46')),
  engine TEXT NOT NULL,
  seed INTEGER NOT NULL,
  p1 TEXT NOT NULL,
  p2 TEXT NOT NULL,
  state TEXT NOT NULL,
  winner INTEGER,
  finish TEXT,
  ticks INTEGER,
  reports TEXT,
  PRIMARY KEY (series, attempt)
) WITHOUT ROWID;
