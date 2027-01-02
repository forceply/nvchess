/**
 * Provider feeds used by ingestion and as the fallback when Neon is unavailable.
 *
 * The official Lichess feed supports at most 100 broadcasts; the
 * top broadcasts page adds active events absent from the first 100.
 */
import { fetchChesscomBroadcasts, fetchChesscomTournament } from "./chesscom";
import { deduplicateBroadcasts } from "./deduplicateBroadcasts";
import { deriveBroadcastStatus, deriveClientStatus } from "../utils/broadcastStatus";
import type { LichessBroadcast, StoredBroadcast, BroadcastStatus } from "./broadcasts";

const BASE_URL = "https://lichess.org/api/broadcast";
const TTL_MS = 90_000;

type LichessItem = {
  tour: { id: string; name: string; [key: string]: any };
  rounds?: Array<{ id: string; startsAt?: number; [key: string]: any }>;
  round?: { id: string; startsAt?: number; [key: string]: any };
  defaultRoundId?: string;
  [key: string]: any;
};
type TopResponse = {
  active?: LichessItem[];
  past?: { currentPageResults?: LichessItem[] };
};
let cached: { items: StoredBroadcast[]; checkedAt: string; at: number } | null = null;
let pending: Promise<StoredBroadcast[]> | null = null;

function normalize(item: LichessItem): StoredBroadcast | null {
  if (!item?.tour?.id || !item.tour.name) return null;
  const rounds = Array.isArray(item.rounds) ? item.rounds :
    (item.round ? [item.round] : []);
  const payload = { ...item, rounds, defaultRoundId: item.defaultRoundId || item.round?.id };
  return {
    ...(payload as StoredBroadcast),
    ...deriveBroadcastStatus(payload, Date.now()),
  };
}

function parseLichessFeed(ndjson: string): LichessBroadcast[] {
  const items = new Map<string, LichessBroadcast>();
  for (const line of ndjson.split("\n")) {
    if (!line.trim()) continue;
    const item = JSON.parse(line) as LichessBroadcast;
    if (!item?.tour?.id || !item.tour.name || !Array.isArray(item.rounds)) {
      throw new Error("Invalid Lichess broadcast payload");
    }
    // The official feed puts recent completions after active broadcasts.
    items.set(item.tour.id, item);
  }
  return Array.from(items.values());
}

export function parseOfficialBroadcasts(ndjson: string): StoredBroadcast[] {
  return withStatuses(parseLichessFeed(ndjson));
}

function withStatuses(items: LichessBroadcast[]): StoredBroadcast[] {
  const now = Date.now();
  return items.map((item) => ({ ...item, ...deriveBroadcastStatus(item, now) }));
}

export function mergeLichessTop(
  official: StoredBroadcast[],
  top: TopResponse
): StoredBroadcast[] {
  const items = new Map(official.map((item) => [item.tour.id, item]));
  const previews = [
    ...(Array.isArray(top.active) ? top.active : []),
    ...(Array.isArray(top.past?.currentPageResults) ? top.past.currentPageResults : []),
  ];
  for (const preview of previews) {
    const item = normalize(preview);
    if (!item) continue;
    const previous = items.get(item.tour.id);
    if (!previous) {
      items.set(item.tour.id, item);
      continue;
    }
    const previousRounds = previous.rounds || [];
    const newRounds = item.rounds.filter((r) =>
      !previousRounds.some((old) => old.id === r.id)
    );
    const merged = {
      ...previous,
      tour: { ...previous.tour, ...item.tour },
      rounds: [...previousRounds, ...newRounds],
      defaultRoundId: item.defaultRoundId || previous.defaultRoundId,
    };
    items.set(item.tour.id, { ...merged, ...deriveBroadcastStatus(merged, Date.now()) });
  }
  return Array.from(items.values());
}

function options(force: boolean): RequestInit {
  return {
    ...(force ? { cache: "no-store" } : { next: { revalidate: 90 } }),
    headers: { "User-Agent": "NV Chess" },
    signal: AbortSignal.timeout(20_000),
  };
}

export async function fetchLichessBroadcastFeed(force = true) {
  const limit = Math.max(1, Math.min(100, Math.floor(Number(process.env.BROADCAST_FETCH_LIMIT) || 100)));
  const response = await fetch(`${BASE_URL}?nb=${limit}`, options(force));
  if (!response.ok) return { items: [], status: response.status };
  const items = parseLichessFeed(await response.text());
  return { items, status: items.length ? response.status : 502 };
}

async function official(force: boolean) {
  const { items, status } = await fetchLichessBroadcastFeed(force);
  if (!items.length) throw new Error("Lichess official HTTP " + status);
  return withStatuses(items);
}

async function top(force: boolean): Promise<TopResponse> {
  const response = await fetch(BASE_URL + "/top?page=1", options(force));
  if (!response.ok) throw new Error("Lichess top HTTP " + response.status);
  return response.json();
}

async function load(force: boolean): Promise<StoredBroadcast[]> {
  const [officialResult, topResult, chesscomResult] = await Promise.allSettled([
    official(force),
    top(force),
    fetchChesscomBroadcasts("all", force),
  ]);
  for (const [name, result] of [
    ["lichess-official", officialResult],
    ["lichess-top", topResult],
    ["chesscom", chesscomResult],
  ] as const) {
    if (result.status === "rejected") {
      console.warn("[directBroadcasts] " + name + " failed:", result.reason);
    }
  }
  const lichess = mergeLichessTop(
    officialResult.status === "fulfilled" ? officialResult.value : [],
    topResult.status === "fulfilled" ? topResult.value : {}
  );
  const chesscom = chesscomResult.status === "fulfilled" ? chesscomResult.value : [];
  const items = deduplicateBroadcasts(lichess, chesscom);
  if (!items.length) throw new Error("No broadcasts returned from either provider");
  cached = { items, at: Date.now(), checkedAt: new Date().toISOString() };
  return items;
}

export async function getAllDirectBroadcasts(force = false): Promise<StoredBroadcast[]> {
  if (!force && cached && Date.now() - cached.at < TTL_MS) {
    return cached.items.map((item) => ({
      ...item, status: deriveClientStatus(item),
    }));
  }
  if (!force && pending) return pending;
  const promise = load(force);
  if (!force) pending = promise;
  try {
    return await promise;
  } finally {
    if (pending === promise) pending = null;
  }
}

export async function getDirectBroadcastsByStatus(
  status: BroadcastStatus,
  force = false
): Promise<StoredBroadcast[]> {
  return (await getAllDirectBroadcasts(force)).filter(
    (item) => deriveClientStatus(item) === status
  );
}

export async function getDirectBroadcastsMeta() {
  const items = await getAllDirectBroadcasts();
  return {
    source: "lichess+chesscom-direct",
    lastUpdated: cached?.checkedAt || null,
    lastCheckedAt: cached?.checkedAt || null,
    datasetHash: null,
    total: items.length,
  };
}

export async function getDirectBroadcastById(id: string, directory=false): Promise<StoredBroadcast | null> {
  if (id.startsWith("chesscom:")) return fetchChesscomTournament(id,directory);
  try {
    const response = await fetch(BASE_URL + "/" + encodeURIComponent(id), options(false));
    if (response.ok) {
      const full = normalize(await response.json());
      if (full) return full;
    }
  } catch (error) {
    console.warn("[directBroadcasts] Lichess detail failed:", error);
  }
  return (await getAllDirectBroadcasts()).find((item) => item.tour.id === id) || null;
}
