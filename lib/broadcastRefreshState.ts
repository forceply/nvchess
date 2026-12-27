import type { PoolClient } from "pg";
import { pool } from "./db";

const REFRESH_STATE_KEY = "broadcasts";

export type BroadcastRefreshState = {
  datasetHash: string | null;
  lastCheckedAt: string | null;
  lastChangedAt: string | null;
};

let ensured = false;

export async function ensureBroadcastRefreshStateTable() {
  if (ensured) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS broadcast_refresh_state (
      key TEXT PRIMARY KEY,
      dataset_hash TEXT,
      last_checked_at TIMESTAMPTZ NOT NULL,
      last_changed_at TIMESTAMPTZ
    )
  `);

  ensured = true;
}

export async function getBroadcastRefreshState(): Promise<BroadcastRefreshState> {
  await ensureBroadcastRefreshStateTable();

  const result = await pool.query(
    `SELECT dataset_hash, last_checked_at, last_changed_at
     FROM broadcast_refresh_state
     WHERE key = $1`,
    [REFRESH_STATE_KEY]
  );

  const row = result.rows[0];
  return {
    datasetHash: row?.dataset_hash || null,
    lastCheckedAt: row?.last_checked_at
      ? new Date(row.last_checked_at).toISOString()
      : null,
    lastChangedAt: row?.last_changed_at
      ? new Date(row.last_changed_at).toISOString()
      : null,
  };
}

export async function updateBroadcastRefreshState(
  client: PoolClient,
  datasetHash: string,
  checkedAt: Date,
  changed: boolean
) {
  await client.query(
    `INSERT INTO broadcast_refresh_state
      (key, dataset_hash, last_checked_at, last_changed_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (key)
     DO UPDATE SET
      dataset_hash = EXCLUDED.dataset_hash,
      last_checked_at = EXCLUDED.last_checked_at,
      last_changed_at = COALESCE(EXCLUDED.last_changed_at, broadcast_refresh_state.last_changed_at)`,
    [REFRESH_STATE_KEY, datasetHash, checkedAt, changed ? checkedAt : null]
  );
}
