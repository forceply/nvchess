import { pool } from "./db";
import {
  findBroadcastStatusConflicts,
  reconcileBroadcastStatuses,
  upsertBroadcasts,
  type LichessBroadcast,
} from "./broadcasts";
import { fetchLichessBroadcastFeed } from "./directBroadcasts";
import { createHash } from "crypto";
import {
  ensureBroadcastRefreshStateTable,
  updateBroadcastRefreshState,
} from "./broadcastRefreshState";
import { invalidateBroadcastsCache } from "./broadcastsCache";

const LOCK_KEY = 914227311; // stable key for refresh lock

type RefreshResult =
  | { ok: true; status: "updated"; count: number }
  | { ok: true; status: "unchanged"; count: number }
  | { ok: false; skipped: "locked" }
  | { ok: false; error: "Lichess fetch failed"; status: number };

function stableStringify(value: unknown): string {
  if (typeof value === "undefined") {
    return "null";
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([left], [right]) => left.localeCompare(right)
    );
    return `{${entries
      .map(([key, entryValue]) => `${JSON.stringify(key)}:${stableStringify(entryValue)}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function normalizeBroadcastsForHash(items: LichessBroadcast[]) {
  return [...items]
    .map((item) => ({
      ...item,
      rounds: [...(item.rounds || [])].sort((left, right) =>
        (left.id || "").localeCompare(right.id || "")
      ),
    }))
    .sort((left, right) =>
      (left.tour?.id || "").localeCompare(right.tour?.id || "")
    );
}

function hashBroadcasts(items: LichessBroadcast[]) {
  return createHash("sha256")
    .update(stableStringify(normalizeBroadcastsForHash(items)))
    .digest("hex");
}

export async function refreshBroadcasts(): Promise<RefreshResult> {
  await ensureBroadcastRefreshStateTable();
  const client = await pool.connect();
  let changed: boolean;
  let count: number;

  try {
    await client.query("BEGIN");
    const lock = await client.query("SELECT pg_try_advisory_xact_lock($1) AS got", [LOCK_KEY]);
    if (!lock.rows[0]?.got) {
      await client.query("ROLLBACK");
      return { ok: false, skipped: "locked" };
    }

    const { items, status } = await fetchLichessBroadcastFeed().catch((error) => {
      console.warn("[refreshBroadcasts] Lichess fetch failed:", error);
      return { items: [], status: 502 };
    });
    if (!items.length) {
      await client.query("ROLLBACK");
      return { ok: false, error: "Lichess fetch failed", status };
    }

    const checkedAt = new Date();
    const upserted = await upsertBroadcasts(client, items, checkedAt);
    const reconciled = await reconcileBroadcastStatuses(client, checkedAt);
    const conflicts = await findBroadcastStatusConflicts(client);
    changed = upserted > 0 || reconciled > 0;
    count = items.length;

    await updateBroadcastRefreshState(client, hashBroadcasts(items), checkedAt, changed);
    await client.query("COMMIT");
    console.log("[refreshBroadcasts] complete", { count, upserted, reconciled });
    if (conflicts.length) {
      console.warn("[refreshBroadcasts] Possible duplicate broadcasts with different statuses", conflicts);
    }
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (changed) {
    invalidateBroadcastsCache();
  }
  return { ok: true, status: changed ? "updated" : "unchanged", count };
}
