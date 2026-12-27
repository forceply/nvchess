CREATE TABLE IF NOT EXISTS broadcast_refresh_state (
  key TEXT PRIMARY KEY,
  dataset_hash TEXT,
  last_checked_at TIMESTAMPTZ NOT NULL,
  last_changed_at TIMESTAMPTZ
);
