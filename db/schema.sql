CREATE TABLE IF NOT EXISTS broadcasts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tour_slug TEXT,
  tour_url TEXT,
  tour_tier INTEGER,
  tour_image TEXT,
  tour_created_at TIMESTAMPTZ,
  tour_info JSONB,
  default_round_id TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  status TEXT NOT NULL,
  payload JSONB NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS broadcasts_status_ends_idx
  ON broadcasts (status, ends_at DESC);

CREATE INDEX IF NOT EXISTS broadcasts_status_starts_idx
  ON broadcasts (status, starts_at ASC);
