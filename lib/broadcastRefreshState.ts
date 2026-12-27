import type { PoolClient } from "pg";
import { pool } from "./db";

const REFRESH_STATE_KEY = "broadcasts";

export type BroadcastRefreshState = {
  datasetHash: string | null;
  lastCheckedAt: string | null;
  lastChangedAt: string | null;
};

let ensured = false;

export class BroadcastRefreshSchemaError extends Error {
  readonly code = "BROADCAST_REFRESH_SCHEMA_MISSING";

  constructor() {
    super("Broadcast refresh schema is missing or incomplete; apply the database migrations before starting NVChess.");
    this.name = "BroadcastRefreshSchemaError";
  }
}

export async function ensureBroadcastRefreshStateTable() {
  if (ensured) return;

  // The deployment migration owns DDL. Runtime needs only table read/write grants.
  // A zero-row query resolves all required columns without reading data.
  try {
    await pool.query(`
      SELECT key, dataset_hash, last_checked_at, last_changed_at
      FROM broadcast_refresh_state
      LIMIT 0
    `);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "42P01" || code === "42703") {
      throw new BroadcastRefreshSchemaError();
    }
    throw error;
  }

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
