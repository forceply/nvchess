import type { PoolClient } from "pg";
import { deriveBroadcastStatus, type BroadcastStatus } from "../utils/broadcastStatus";
import { pool } from "./db";
import { getBroadcastRefreshState } from "./broadcastRefreshState";
import { deduplicateBroadcasts } from "./deduplicateBroadcasts";
import { fetchChesscomBroadcasts } from "./chesscom";
import { getAllDirectBroadcasts, getDirectBroadcastsByStatus } from "./directBroadcasts";

export type { BroadcastStatus } from "../utils/broadcastStatus";

export type LichessBroadcast = {
  tour: {
    id: string;
    name: string;
    startsAt?: number;
    endsAt?: number;
    dates?: number[];
    slug?: string;
    url?: string;
    tier?: number;
    teamTable?: boolean;
    image?: string;
    createdAt?: number;
    info?: Record<string, unknown>;
  };
  rounds: Array<{
    id: string;
    name?: string;
    slug?: string;
    startsAt?: number;
    endsAt?: number;
    finishedAt?: number;
    ongoing?: boolean;
    finished?: boolean;
  }>;
  defaultRoundId?: string;
  directory?: {kind:"index";children:{id:string;name:string;startsAt?:number;endsAt?:number}[]|null};
};

export type StoredBroadcast = LichessBroadcast & {
  status: BroadcastStatus;
  startsAt?: number | null;
  endsAt?: number | null;
};

// Full historical results are paginated through /api/broadcasts/archive.
const RECENT_FINISHED_LIMIT = 100;

export async function upsertBroadcasts(
  client: PoolClient,
  broadcasts: LichessBroadcast[],
  now: Date
): Promise<number> {
  const nowMs = now.getTime();
  if (broadcasts.length === 0) return 0;

  const ids: string[] = [];
  const names: string[] = [];
  const tourSlugs: (string | null)[] = [];
  const tourUrls: (string | null)[] = [];
  const tourTiers: (number | null)[] = [];
  const tourImages: (string | null)[] = [];
  const tourCreatedAts: (Date | null)[] = [];
  const tourInfos: (string | null)[] = [];
  const defaultRoundIds: (string | null)[] = [];
  const startsAts: (Date | null)[] = [];
  const endsAts: (Date | null)[] = [];
  const statuses: BroadcastStatus[] = [];
  const payloads: string[] = [];
  const lastSeenAts: Date[] = [];
  const updatedAts: Date[] = [];

  for (const payload of broadcasts) {
    const { status, startsAt, endsAt } = deriveBroadcastStatus(payload, nowMs);
    ids.push(payload.tour.id);
    names.push(payload.tour.name);
    tourSlugs.push(payload.tour.slug || null);
    tourUrls.push(payload.tour.url || null);
    tourTiers.push(typeof payload.tour.tier === "number" ? payload.tour.tier : null);
    tourImages.push(payload.tour.image || null);
    tourCreatedAts.push(payload.tour.createdAt ? new Date(payload.tour.createdAt) : null);
    tourInfos.push(payload.tour.info ? JSON.stringify(payload.tour.info) : null);
    defaultRoundIds.push(payload.defaultRoundId || null);
    startsAts.push(startsAt === null ? null : new Date(startsAt));
    endsAts.push(endsAt === null ? null : new Date(endsAt));
    statuses.push(status);
    payloads.push(JSON.stringify(payload));
    lastSeenAts.push(now);
    updatedAts.push(now);
  }

  const result = await client.query(
    `WITH data AS (
      SELECT
        unnest($1::text[]) AS id,
        unnest($2::text[]) AS name,
        unnest($3::text[]) AS tour_slug,
        unnest($4::text[]) AS tour_url,
        unnest($5::int[]) AS tour_tier,
        unnest($6::text[]) AS tour_image,
        unnest($7::timestamptz[]) AS tour_created_at,
        unnest($8::text[]) AS tour_info_text,
        unnest($9::text[]) AS default_round_id,
        unnest($10::timestamptz[]) AS starts_at,
        unnest($11::timestamptz[]) AS ends_at,
        unnest($12::text[]) AS status,
        unnest($13::text[]) AS payload_text,
        unnest($14::timestamptz[]) AS last_seen_at,
        unnest($15::timestamptz[]) AS updated_at
    )
    INSERT INTO broadcasts
      (id, name, tour_slug, tour_url, tour_tier, tour_image, tour_created_at, tour_info, default_round_id, starts_at, ends_at, status, payload, last_seen_at, updated_at)
    SELECT
      id,
      name,
      tour_slug,
      tour_url,
      tour_tier,
      tour_image,
      tour_created_at,
      CASE WHEN tour_info_text IS NULL THEN NULL ELSE tour_info_text::jsonb END,
      default_round_id,
      starts_at,
      ends_at,
      status,
      payload_text::jsonb,
      last_seen_at,
      updated_at
    FROM data
    ON CONFLICT (id)
    DO UPDATE SET
      name = EXCLUDED.name,
      tour_slug = EXCLUDED.tour_slug,
      tour_url = EXCLUDED.tour_url,
      tour_tier = EXCLUDED.tour_tier,
      tour_image = EXCLUDED.tour_image,
      tour_created_at = EXCLUDED.tour_created_at,
      tour_info = EXCLUDED.tour_info,
      default_round_id = EXCLUDED.default_round_id,
      starts_at = EXCLUDED.starts_at,
      ends_at = EXCLUDED.ends_at,
      status = EXCLUDED.status,
      payload = EXCLUDED.payload,
      last_seen_at = EXCLUDED.last_seen_at,
      updated_at = EXCLUDED.updated_at
    WHERE (broadcasts.payload, broadcasts.status, broadcasts.starts_at, broadcasts.ends_at)
      IS DISTINCT FROM (EXCLUDED.payload, EXCLUDED.status, EXCLUDED.starts_at, EXCLUDED.ends_at)`,
    [
      ids,
      names,
      tourSlugs,
      tourUrls,
      tourTiers,
      tourImages,
      tourCreatedAts,
      tourInfos,
      defaultRoundIds,
      startsAts,
      endsAts,
      statuses,
      payloads,
      lastSeenAts,
      updatedAts,
    ]
  );
  return result.rowCount ?? 0;
}

export async function reconcileBroadcastStatuses(client: PoolClient, now: Date): Promise<number> {
  const candidates = await client.query(
    `SELECT id, status, starts_at, ends_at, payload
     FROM broadcasts
     WHERE status <> 'finished' OR ends_at IS NULL`
  );
  const updates = candidates.rows.flatMap((row) => {
    const { status, startsAt, endsAt } = deriveBroadcastStatus(row.payload, now.getTime());
    if (
      row.status === status &&
      (row.starts_at?.getTime() ?? null) === startsAt &&
      (row.ends_at?.getTime() ?? null) === endsAt
    ) return [];
    return [{
      id: row.id,
      status,
      starts_at: startsAt === null ? null : new Date(startsAt),
      ends_at: endsAt === null ? null : new Date(endsAt),
    }];
  });
  if (!updates.length) return 0;

  const result = await client.query(
    `UPDATE broadcasts b
     SET status = changes.status, starts_at = changes.starts_at,
         ends_at = changes.ends_at, updated_at = $2
     FROM jsonb_to_recordset($1::jsonb) AS changes(
       id text, status text, starts_at timestamptz, ends_at timestamptz
     )
     WHERE b.id = changes.id`,
    [JSON.stringify(updates), now]
  );
  return result.rowCount ?? 0;
}

export async function findBroadcastStatusConflicts(client: PoolClient) {
  const result = await client.query(
    `SELECT a.name, a.id, a.status, b.id AS other_id, b.status AS other_status
     FROM broadcasts a
     JOIN broadcasts b ON lower(btrim(a.name)) = lower(btrim(b.name))
       AND a.id < b.id AND a.status <> b.status
       AND a.starts_at BETWEEN b.starts_at - interval '3 days' AND b.starts_at + interval '3 days'
     ORDER BY a.starts_at DESC, a.id, b.id
     LIMIT 20`
  );
  return result.rows;
}

export async function getBroadcastsByStatus(status: BroadcastStatus): Promise<StoredBroadcast[]> {
  let lichessList: StoredBroadcast[] = [];
  try {
    const result = await pool.query(
      `SELECT status, payload, starts_at, ends_at
       FROM broadcasts
       WHERE id NOT LIKE 'chesscom:%' AND status = $1
       ORDER BY
         CASE WHEN $1 = 'finished' THEN ends_at END DESC NULLS LAST,
         CASE WHEN $1 = 'upcoming' THEN starts_at END ASC,
         CASE WHEN $1 = 'live' THEN starts_at END DESC,
         updated_at DESC, id
       LIMIT CASE WHEN $1 = 'finished' THEN $2::int END`,
      [status, RECENT_FINISHED_LIMIT]
    );

    lichessList = result.rows.map((row) => ({
      ...(row.payload as LichessBroadcast),
      status: row.status as BroadcastStatus,
      startsAt: row.starts_at?.getTime() ?? null,
      endsAt: row.ends_at?.getTime() ?? null,
    }));
  } catch (err) {
    console.warn("[getBroadcastsByStatus] DB query failed, using direct feeds:", (err as Error).message);
    return getDirectBroadcastsByStatus(status);
  }

  try {
    const chesscomFilter = status === "finished" ? "past" : status;
    const chesscomList = (await fetchChesscomBroadcasts(chesscomFilter))
      .filter((item) => item.status === status);
    if (!chesscomList.length) return lichessList;

    // A provider can report a different status for the same event.
    const matches = await pool.query(
      "SELECT id, name, starts_at FROM broadcasts WHERE status <> $1",
      [status]
    );
    const otherLichessBroadcasts = matches.rows.map((row) => ({
      tour: { id: row.id, name: row.name },
      startsAt: row.starts_at?.getTime() ?? null,
    }));
    return deduplicateBroadcasts(lichessList, chesscomList, otherLichessBroadcasts);
  } catch (err) {
    console.warn("[getBroadcastsByStatus] Chess.com fetch fallback failed:", err);
    return lichessList;
  }
}

export type LichessCatalogueSource="stored"|"direct-fallback"|"unknown";
export async function getAllBroadcasts(includeFinished = true, reportSource?:(source:LichessCatalogueSource)=>void): Promise<StoredBroadcast[]> {
  let lichessList: StoredBroadcast[] = [];
  const fromDirect = async () => {reportSource?.("direct-fallback");return (await getAllDirectBroadcasts())
    .filter((item) => includeFinished || item.status !== "finished");};

  try {
    const result = await pool.query(
      `SELECT * FROM (
         SELECT status, payload, starts_at, ends_at, updated_at, id
         FROM broadcasts WHERE id NOT LIKE 'chesscom:%' AND status <> 'finished'
         UNION ALL
         (SELECT status, payload, starts_at, ends_at, updated_at, id
          FROM broadcasts WHERE id NOT LIKE 'chesscom:%' AND status = 'finished'
          ORDER BY ends_at DESC NULLS LAST, updated_at DESC, id LIMIT $1)
       ) selected
       ORDER BY
         CASE status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END,
         CASE WHEN status = 'live' THEN starts_at END DESC NULLS LAST,
         CASE WHEN status = 'upcoming' THEN starts_at END ASC NULLS LAST,
         CASE WHEN status = 'finished' THEN ends_at END DESC NULLS LAST,
         updated_at DESC, id`,
      [RECENT_FINISHED_LIMIT]
    );

    lichessList = result.rows.map((row) => ({
      ...(row.payload as LichessBroadcast),
      status: row.status as BroadcastStatus,
      startsAt: row.starts_at?.getTime() ?? null,
      endsAt: row.ends_at?.getTime() ?? null,
    }));
  } catch (err) {
    console.warn("[getAllBroadcasts] DB query failed, using direct feeds:", (err as Error).message);
    return fromDirect();
  }

  if (!lichessList.length) return fromDirect();
  reportSource?.("stored");

  try {
    const chesscomList = await fetchChesscomBroadcasts("all");
    return deduplicateBroadcasts(lichessList, chesscomList)
      .filter((item) => includeFinished || item.status !== "finished");
  } catch (err) {
    console.warn("[getAllBroadcasts] Chess.com fetch fallback failed:", err);
    return lichessList.filter((item) => includeFinished || item.status !== "finished");
  }
}

export async function getBroadcastsMeta() {
  try {
    const [result, refreshState] = await Promise.all([
      pool.query(
        `SELECT MAX(updated_at) AS last_updated, COUNT(*) AS total
         FROM broadcasts`
      ),
      getBroadcastRefreshState().catch(() => ({
        lastCheckedAt: null,
        lastChangedAt: null,
        datasetHash: null,
      })),
    ]);

    const row = result.rows[0] || {};
    return {
      lastUpdated: refreshState.lastChangedAt
        ? refreshState.lastChangedAt
        : row.last_updated
        ? new Date(row.last_updated).toISOString()
        : null,
      lastCheckedAt: refreshState.lastCheckedAt,
      datasetHash: refreshState.datasetHash,
      total: Number(row.total || 0),
    };
  } catch (err) {
    console.warn("[getBroadcastsMeta] DB query failed:", (err as Error).message);
    return {
      lastUpdated: null,
      lastCheckedAt: null,
      datasetHash: null,
      total: 0,
    };
  }
}

