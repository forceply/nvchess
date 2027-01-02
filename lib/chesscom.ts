import {createHash} from "node:crypto";
import {classifyChessComCatalogue,parseExperimentalChessComRoom,type CatalogueObservation,type CatalogueIdentity,type ObservedGame} from "plyresults";
import {ChesscomHistoryScheduler,type HistoryRequest,type HistoryOutcome} from "./broadcast/chesscom-history-scheduler";
import type {GameHistoryStatus} from "./broadcast/round-contract";
import {readBoundedChesscomBody,readChesscomDetail,chesscomSearchEntryBytes} from "./broadcast/chesscom-catalogue-transport";
import {chesscomProviderClock,type ProviderClockSnapshot} from "./broadcast/provider-clocks";
import {chesscomTournamentMetadata} from "./broadcast/tournament-metadata";
import type {ObservedChesscom} from "./broadcast/archive-ingestion.server";
import { StoredBroadcast, BroadcastStatus } from "./broadcasts";
import {deriveClientStatus} from "../utils/broadcastStatus";

export interface ChesscomMove {
  id?: number;
  gameId?: number;
  ply: number;
  cbn: string; // e.g. "e2e4_e4" or "c2c4_c4"
  clock?: number; // clock remaining in milliseconds
  time?: number; // move duration in milliseconds
  addedAt?: string;
  revision?: number;
}

export interface ChesscomPlayer {
  id?: number;
  name?: string;
  title?: string;
  country?: string;
  avatarUrl?: string;
}

export interface ChesscomGame {
  id: number;
  roomId?: number;
  roundId?: number;
  slug: string;
  white?: ChesscomPlayer;
  black?: ChesscomPlayer;
  whiteElo?: number;
  blackElo?: number;
  whiteTitle?: string;
  blackTitle?: string;
  result?: string;
  table?: number;
  board?: number;
  currentFEN?: string;
  startAt?: string;
  endAt?: string;
  createAt?: string;
  whiteClock?: number;
  blackClock?: number;
  metadata?: {
    whiteStartingClock?: number;
    blackStartingClock?: number;
    [key: string]: any;
  };
}

export interface ChesscomRound {
  id: number;
  roomId?: number;
  slug: string;
  name?: string;
  startAt?: string;
  endAt?: string;
  finished?: boolean;
  ongoing?: boolean;
}

export interface ChesscomRoom {
  id: number;
  indexId?: number;
  slug: string;
  name: string;
  indexSlug?: string;
  indexName?: string;
  startAt?: string;
  endAt?: string;
  timeControl?: string;
  timeControls?: string;
  chessResultsUrls?: string|string[];
  eventType?: string;
  competition?: CatalogueIdentity["competition"];
  roundCount?: number;
  currentRound?: {
    slug: string;
    name?: string | null;
    startAt?: string;
  };
}

export interface ChesscomSchedule {
  id?: string;
  name?: string;
  localTimezoneStartAt?: string;
}

export const schedulesCache = new Map<string, ChesscomSchedule[]>();
const MAX_SCHEDULE_CACHE_ENTRIES=512;
// An observed absence is useful: a room detail should not start both live
// search requests again when its catalogue observation already lacked schedules.
function rememberSchedules(slug:string,schedules:unknown){
  if(!slug)return;
  if(Array.isArray(schedules)){
    schedulesCache.delete(slug);schedulesCache.set(slug,schedules);
  }else if(!schedulesCache.has(slug)){
    schedulesCache.set(slug,[]);
  }
  while(schedulesCache.size>MAX_SCHEDULE_CACHE_ENTRIES){
    const oldest=schedulesCache.keys().next().value;
    if(oldest===undefined)break;
    schedulesCache.delete(oldest);
  }
}
// A negative room-cache observation must not mask known parent schedules.
function cachedSchedules(roomSlug:string,parentSlug?:string){
  const room=schedulesCache.get(roomSlug),parent=parentSlug?schedulesCache.get(parentSlug):undefined;
  return room?.length?room:parent?.length?parent:room??parent;
}

/**
 * Matches a round with its schedule entry by numeric slug, name, or index.
 */
export function findScheduleForRound(
  round: ChesscomRound,
  index: number,
  schedules: ChesscomSchedule[]
): ChesscomSchedule | undefined {
  if (!schedules || schedules.length === 0) return undefined;

  const roundNum = parseInt(round.slug, 10);
  if (!isNaN(roundNum)) {
    const matchByNum = schedules.find((s) => {
      if (!s.name) return false;
      const m = s.name.match(/\b(?:Round|Rnd|R)\s*0*(\d+)\b/i);
      return m ? parseInt(m[1], 10) === roundNum : false;
    });
    if (matchByNum) return matchByNum;
  }

  if (round.name) {
    const rNameLower = round.name.trim().toLowerCase();
    const matchByName = schedules.find(
      (s) => s.name && s.name.trim().toLowerCase() === rNameLower
    );
    if (matchByName) return matchByName;
  }

  if (index >= 0 && index < schedules.length) {
    return schedules[index];
  }

  return undefined;
}

const CHESSCOM_API_BASE = "https://www.chess.com/events/v1/api";
const CHESSBOMB_WSS_BASE = "wss://nxt.chessbomb.com/pubsub/public/?EIO=4&transport=websocket";

/**
 * Formats milliseconds into standard PGN clock notation (e.g. 1:30:58 or 45:12).
 */
export function formatPgnClock(ms?: number | null): string {
  if (typeof ms !== "number" || isNaN(ms) || ms < 0) return "";
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${hours}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats an array of Chess.com moves into standard PGN movetext with clock comments.
 */
export function movesToPgnMovetext(moves: ChesscomMove[]): string {
  if (!moves || moves.length === 0) return "";

  // Sort by ply
  const sorted = [...moves].sort((a, b) => a.ply - b.ply);
  const tokens: string[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const san = m.cbn ? m.cbn.split("_")[1] || m.cbn : "";
    if (!san) continue;

    const moveNumber = Math.floor(m.ply / 2) + 1;
    const isWhite = m.ply % 2 === 0;
    const clockStr = formatPgnClock(m.clock);
    const clockComment = clockStr ? ` {[%clk ${clockStr}]}` : "";

    if (isWhite) {
      tokens.push(`${moveNumber}. ${san}${clockComment}`);
    } else {
      tokens.push(`${san}${clockComment}`);
    }
  }

  return tokens.join(" ").trim();
}

/**
 * Formats a Chess.com game into a standard multi-tag PGN string.
 */
export function gameToPgn(
  game: ChesscomGame,
  moves: ChesscomMove[] = [],
  eventName = "Chess.com Event",
  roundName = "1",teams?:{white:string;black:string}
): string {
  const whiteName = game.white?.name || "?";
  const blackName = game.black?.name || "?";
  const result = ["1-0","0-1","1/2-1/2","*"].includes(game.result??"")?game.result!:"*";
  const safe=(v:unknown)=>String(v??"").replace(/[\r\n]/g," ").replace(/\\/g,"\\\\").replace(/"/g,'\\"');

  const rawDate = game.startAt || moves[0]?.addedAt || game.createAt;
  const dateStr = rawDate
    ? rawDate.slice(0, 10).replace(/-/g, ".")
    : "????.??.??";

  const headers: string[] = [
    `[Event "${safe(eventName)}"]`,
    `[Site "Chess.com"]`,
    `[Date "${safe(dateStr)}"]`,
    `[Round "${safe(roundName)}"]`,
    `[White "${safe(whiteName)}"]`,
    `[Black "${safe(blackName)}"]`,
    `[Result "${result}"]`,
    `[NVChessGameId "chesscom:${game.id}"]`,
  ];

  if (game.whiteElo) headers.push(`[WhiteElo "${safe(game.whiteElo)}"]`);
  if (game.blackElo) headers.push(`[BlackElo "${safe(game.blackElo)}"]`);
  if (game.whiteTitle || game.white?.title) {
    headers.push(`[WhiteTitle "${safe(game.whiteTitle || game.white?.title)}"]`);
  }
  if (game.blackTitle || game.black?.title) {
    headers.push(`[BlackTitle "${safe(game.blackTitle || game.black?.title)}"]`);
  }
  if(teams){headers.push(`[WhiteTeam "${safe(teams.white)}"]`,`[BlackTeam "${safe(teams.black)}"]`);}
  if (game.board != null) headers.push(`[Board "${safe(game.board)}"]`);
  if (game.currentFEN && moves.length === 0) {
    headers.push(`[FEN "${safe(game.currentFEN)}"]`);
    headers.push(`[SetUp "1"]`);
  }

  const movetext = movesToPgnMovetext(moves);
  const body = movetext ? `${movetext} ${result}` : result;

  return `${headers.join("\n")}\n\n${body}`;
}

/**
 * Derives status for a Chess.com room/event.
 */
export function deriveChesscomStatus(
  startAt?: string | null,
  endAt?: string | null,
  nowMs = Date.now()
): BroadcastStatus {
  const startMs = startAt ? new Date(startAt).getTime() : null;
  const endMs = endAt ? new Date(endAt).getTime() : null;

  if (startMs !== null && startMs > nowMs) {
    return "upcoming";
  }
  if (endMs !== null && endMs < nowMs) {
    return "finished";
  }
  if (startMs !== null && startMs <= nowMs) {
    return "live";
  }
  return "live";
}

/**
 * Maps a Chess.com room into nvchess's StoredBroadcast shape.
 */
export function mapRoomToStoredBroadcast(
  room: ChesscomRoom,
  rounds: ChesscomRound[] = [],
  indexName?: string,
  games: ChesscomGame[] = [],
  schedules: ChesscomSchedule[] = [],
  verifiedParent?: unknown
): StoredBroadcast {
  const nowMs = Date.now();
  const startMs = room.startAt ? new Date(room.startAt).getTime() : null;
  const endMs = room.endAt ? new Date(room.endAt).getTime() : null;

  const fullTourName = indexName && indexName !== room.name
    ? `${indexName} - ${room.name}`
    : room.name;

  const effectiveSchedules =
    schedules && schedules.length > 0
      ? schedules
      : cachedSchedules(room.slug,room.indexSlug) || [];

  // Group games by roundId
  const gamesByRound = new Map<string | number, ChesscomGame[]>();
  for (const g of games) {
    if (g.roundId != null) {
      const list = gamesByRound.get(g.roundId) || [];
      list.push(g);
      gamesByRound.set(g.roundId, list);
    }
  }

  // Derive tournament-wide typical round start hour/minute from games with startAt or room.startAt
  const gamesWithStartAt = games
    .map((g) => (g.startAt ? new Date(g.startAt) : null))
    .filter((d): d is Date => d !== null && !isNaN(d.getTime()));

  let typicalHour: number | null = null;
  let typicalMinute: number | null = null;

  if (gamesWithStartAt.length > 0) {
    const hours = gamesWithStartAt.map((d) => d.getUTCHours());
    typicalHour = hours[0];
    const mins = gamesWithStartAt.map((d) => d.getUTCMinutes());
    typicalMinute = mins[0] >= 45 ? 0 : mins[0] >= 15 ? 30 : 0;
    if (mins[0] >= 45) {
      typicalHour = (typicalHour + 1) % 24;
    }
  } else if (room.startAt) {
    const roomDate = new Date(room.startAt);
    if (!isNaN(roomDate.getTime())) {
      typicalHour = roomDate.getUTCHours();
      typicalMinute = roomDate.getUTCMinutes();
    }
  }

  const mappedRounds = rounds.map((r, index) => {
    const rGames = gamesByRound.get(r.id) || [];
    const gameStartMsList = rGames
      .map((g) => (g.startAt ? new Date(g.startAt).getTime() : null))
      .filter((v): v is number => v !== null && !isNaN(v));

    let roundStartMs: number | null = null;

    if (gameStartMsList.length > 0) {
      // 1. If any game in this round has an explicit startAt, use the actual game start time
      roundStartMs = Math.min(...gameStartMsList);
    } else {
      // 2. Check schedules
      const matchedSchedule = findScheduleForRound(r, index, effectiveSchedules);
      const schedMs = matchedSchedule?.localTimezoneStartAt
        ? new Date(matchedSchedule.localTimezoneStartAt).getTime()
        : null;

      if (schedMs !== null && !isNaN(schedMs)) {
        roundStartMs = schedMs;
      } else if (r.startAt) {
        const roundDate = new Date(r.startAt);
        if (!isNaN(roundDate.getTime())) {
          // Detect dummy creation timestamp: non-zero seconds/ms or suspect middle-of-night timestamp
          const hasNonZeroSeconds =
            roundDate.getUTCSeconds() !== 0 || roundDate.getUTCMilliseconds() !== 0;
          const isSuspectNightTime =
            typicalHour !== null && roundDate.getUTCHours() < 6 && typicalHour >= 12;

          if ((hasNonZeroSeconds || isSuspectNightTime) && typicalHour !== null) {
            roundStartMs = Date.UTC(
              roundDate.getUTCFullYear(),
              roundDate.getUTCMonth(),
              roundDate.getUTCDate(),
              typicalHour,
              typicalMinute ?? 0,
              0,
              0
            );
          } else {
            roundStartMs = roundDate.getTime();
          }
        }
      } else if (index === 0 && room.startAt) {
        const roomStart = new Date(room.startAt).getTime();
        if (!isNaN(roomStart)) {
          roundStartMs = roomStart;
        }
      }
    }

    const roundEndMs = r.endAt ? new Date(r.endAt).getTime() : null;

    // Detect if games have actually started (not only pairings appeared)
    const allFinished =
      rGames.length > 0 && rGames.every((g) => g.result && g.result !== "*");

    const gamesActuallyStarted = rGames.some((g) => {
      // A decisive or drawn result
      if (g.result && g.result !== "*") return true;
      // An explicit start timestamp
      if (g.startAt) return true;
      // Board in progress / moves made
      if (
        g.currentFEN &&
        g.currentFEN !== "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
      ) {
        return true;
      }
      // Clock running down from starting clock
      if (
        typeof g.whiteClock === "number" &&
        typeof g.metadata?.whiteStartingClock === "number" &&
        g.whiteClock < g.metadata.whiteStartingClock
      ) {
        return true;
      }
      return false;
    });

    let isOngoing = false;
    let isFinished = false;

    if (rGames.length > 0) {
      if (allFinished) {
        isFinished = true;
        isOngoing = false;
      } else {
        // A round is LIVE ONLY IF games have actually started (not only pairings appeared)
        // AND current time > start time
        const isPastStart = roundStartMs !== null && nowMs > roundStartMs;
        if (gamesActuallyStarted && isPastStart) {
          isOngoing = true;
          isFinished = false;
        } else {
          isOngoing = false;
          isFinished = false;
        }
      }
    } else if (games.length === 0) {
      // No games data available - evaluate purely by round time window
      isOngoing =
        roundStartMs !== null &&
        nowMs > roundStartMs &&
        (endMs === null || endMs > nowMs) &&
        (roundEndMs === null || roundEndMs > nowMs);
      isFinished = roundEndMs !== null && roundEndMs <= nowMs;
    } else {
      isOngoing = false;
      isFinished = false;
    }

    return {
      id: `chesscom:${room.slug}:${r.slug}`,
      name: r.name || `Round ${r.slug || index + 1}`,
      slug: r.slug,
      startsAt: roundStartMs ?? undefined,
      endsAt: roundEndMs ?? undefined,
      ongoing: isOngoing,
      finished: isFinished,
    };
  });

  // Derive tournament status from mapped rounds
  let status = deriveChesscomStatus(room.startAt, room.endAt, nowMs);
  if (mappedRounds.length > 0) {
    const hasAnyOngoing = mappedRounds.some((r) => r.ongoing);
    const allRoundsFinished = mappedRounds.every((r) => r.finished);
    const hasAnyFinished = mappedRounds.some((r) => r.finished);

    if (hasAnyOngoing) {
      status = "live";
    } else if (allRoundsFinished) {
      status = "finished";
    } else if (hasAnyFinished && status !== "finished") {
      // A knockout may retain unused, scheduled placeholder rounds after
      // the event's declared end. They do not reopen a completed event.
      // Keep actual ongoing rounds authoritative above; do not fabricate
      // completion of the unused individual round.
      status = "live";
    }
  }

  return {
    tour: {
      id: `chesscom:${room.slug}`,
      name: fullTourName,
      slug: room.slug,
      startsAt: startMs ?? undefined,
      endsAt: endMs ?? undefined,
      url: `https://www.chess.com/events/${room.slug}`,
      ...chesscomTournamentMetadata(room,verifiedParent),
      ...(room.competition==="team"?{teamTable:true}:{}),
    },
    rounds: mappedRounds,
    defaultRoundId: mappedRounds.length > 0 ? mappedRounds[0].id : undefined,
    status,
    startsAt: startMs,
    endsAt: endMs,
  };
}

const LIVE_CURRENT_SIZE = 50;
const PAST_EVENTS_SIZE = 20;
const MAX_CURRENT_EVENT_WINDOW_MS = 2 * 366 * 24 * 60 * 60 * 1000;
const MAX_INDEX_EXPANSIONS_PER_BUCKET = 12;

const numericCatalogueId=(value:unknown):number|null=>{
  const id=typeof value==="string"&&/^[1-9][0-9]*$/.test(value)?Number(value):value;
  return typeof id==="number"&&Number.isSafeInteger(id)&&id>0?id:null;
};
type CurrentAdmission="accepted"|"excluded"|"malformed";
function currentAdmission(event:any,now=Date.now()):CurrentAdmission {
  if(!event||typeof event.slug!=="string"||!event.slug.trim()||typeof event.name!=="string"||!event.name.trim())return "malformed";
  // Missing player count is not evidence that a legitimate event is empty.
  // The provider has reported counts both as numbers and decimal strings.
  const raw=event.playerCount;
  const players=typeof raw==="number"?raw:typeof raw==="string"&&/^[+-]?[0-9]+$/.test(raw.trim())?Number(raw.trim()):undefined;
  if(players!==undefined&&Number.isFinite(players)&&players<=0)return "excluded";
  if(players!==undefined&&(!Number.isFinite(players)||!Number.isSafeInteger(players)))return "malformed";
  const parse=(x:unknown):number|null=>x==null||x===""?null:typeof x==="string"?Date.parse(x):NaN;
  const start=parse(event.startAt),end=parse(event.endAt);
  if((start!==null&&!Number.isFinite(start))||(end!==null&&!Number.isFinite(end)))return "malformed";
  if(start===null&&(end===null||end>now))return "malformed";
  if(start!==null&&end!==null){
    if(end<start)return "malformed";
    if(end-start>MAX_CURRENT_EVENT_WINDOW_MS)return "excluded";
  }else if(Math.abs(now-(start??end!))>MAX_CURRENT_EVENT_WINDOW_MS)return "excluded";
  return "accepted";
}

export function isQualifyingCurrentChesscomEvent(event:any):boolean {
  return currentAdmission(event)==="accepted";
}

function normalizedMembership(value:unknown):string|null{
  if(value===undefined||value===null||value==="")return null;
  const ids=String(value).split("|").map(numericCatalogueId);
  return ids.length&&ids.every(id=>id!==null)?[...new Set(ids)].sort((a,b)=>a!-b!).join("|"):null;
}

// Classifier facts privately track original raw source entries, not reconstructed
// objects or JSON provided by callers. No raw bytes kept after this boundary.
const classifiedEntries=new WeakMap<object,CatalogueObservation>();
const rejectedEntries=new WeakSet<object>();
const detailObservations=new WeakMap<object,CatalogueObservation>();
const detailBytes=new WeakMap<object,Uint8Array>();
const roomObservationAt=new WeakMap<object,string>();
const roomCache=new Map<string,{at:number;data:object;bytes:number}>(),roomPending=new Map<string,Promise<any>>();
const classify=(bytes:Uint8Array)=>classifyChessComCatalogue(bytes,{max_json_bytes:8*1024*1024,max_children:500,max_field_bytes:8192});
type SearchMerge={results:any[];partial:boolean;conflictedSlugs:Set<string>};
function mergeLiveSearch(homeResults:any[],currentResults:any[]):SearchMerge{
  const results:any[]=[];
  const positions=new Map<string,number>(),conflictedSlugs=new Set<string>();
  let partial=false;
  const add=(entry:any,fromCurrent:boolean)=>{
    const ev=entry?.event,slug=ev?.slug;
    if(entry&&typeof entry==="object"&&rejectedEntries.has(entry)){partial=true;return;}
    if(fromCurrent){
      const admission=currentAdmission(ev);
      if(admission==="excluded")return;
      if(admission==="malformed"){partial=true;return;}
    }
    if(typeof slug!=="string"||!slug.trim()){
      // Keep malformed curated entries visible to the existing bucket's shape
      // checks; a bad current entry already marked the slice partial.
      if(!fromCurrent)results.push(entry);
      return;
    }
    const position=positions.get(slug);
    if(position===undefined){positions.set(slug,results.length);results.push(entry);return;}
    const prior=results[position].event;
    const a=numericCatalogueId(prior?.id),b=numericCatalogueId(ev.id);
    const roomsA=normalizedMembership(prior?.roomIds),roomsB=normalizedMembership(ev.roomIds);
    if((a!==null&&b!==null&&a!==b)||(roomsA!==null&&roomsB!==null&&roomsA!==roomsB)){
      // A slug collision must not become durable identity evidence.
      conflictedSlugs.add(slug);partial=true;return;
    }
    if(fromCurrent&&(typeof prior?.name!=="string"||!prior.name.trim()||!knownCatalogueWindow(prior))){
      // Retain the curated position, but don't let an incomplete featured
      // record hide a valid current occurrence.
      results[position]=entry;partial=true;return;
    }
    if(a!==null&&a===b&&(roomsA===roomsB||roomsA===null||roomsB===null)){
      // Retain home identity/window and order. Only fill genuinely missing
      // optional presentation detail from the same verified event.
      const next={...prior};
      for(const key of ["mainV2ImageUrl","imageUrl","bannerImageUrl","playerCount","roundCount","schedules","location","timeControl","timeControls","officialUrl","eventType"]){
        if((next[key]===undefined||next[key]===null||next[key]==="")&&ev[key]!==undefined&&ev[key]!==null&&ev[key]!=="")next[key]=ev[key];
      }
      const merged={...results[position],event:next};const source=classifiedEntries.get(results[position]);if(source)classifiedEntries.set(merged,source);results[position]=merged;
    }
  };
  for(const entry of homeResults)add(entry,false);
  for(const entry of currentResults)add(entry,true);
  return {results,partial,conflictedSlugs};
}

/** Home-first deterministic list order; completed featured events stay
 * discoverable alongside the bounded current slice. */
export function mergeChesscomLiveResults(homeResults:any[],currentResults:any[]):any[] {
  return mergeLiveSearch(homeResults,currentResults).results;
}

async function postChesscomSearch(bodyPayload: Record<string, any>): Promise<any[]> {
  const response = await fetch(`${CHESSCOM_API_BASE}/searchv2`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify(bodyPayload),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Chess.com searchv2 failed with HTTP ${response.status}`);
  }

  const {payload,entries}=chesscomSearchEntryBytes(await readBoundedChesscomBody(response));
  for(let i=0;i<entries.length;i++){const entry=payload.results[i];if(!entry||typeof entry!=="object")continue;try{const observed=classify(entries[i]);if(observed.scope!=="summary"||observed.identity?.slug!==(entry as any).event?.slug)throw Error("Wrong source summary");classifiedEntries.set(entry,observed);}catch{rejectedEntries.add(entry);}}
  return payload.results;
}

async function fetchChesscomSearchSlice(
  filter: "live" | "upcoming" | "past"
): Promise<SearchMerge> {
  if (filter === "live") {
    const [homeRes, currentRes] = await Promise.allSettled([
      postChesscomSearch({ home: true }),
      postChesscomSearch({ timeFilter: "current", size: LIVE_CURRENT_SIZE }),
    ]);
    if (homeRes.status === "rejected" && currentRes.status === "rejected") {
      throw homeRes.reason;
    }
    const homeItems = homeRes.status === "fulfilled" ? homeRes.value : [];
    const currentItems = currentRes.status === "fulfilled" ? currentRes.value : [];
    const merged=mergeLiveSearch(homeItems,currentItems);
    return {...merged,partial:merged.partial||homeRes.status==="rejected"||currentRes.status==="rejected"};
  }
  if (filter === "upcoming") {
    return {
      results: await postChesscomSearch({ timeFilter: "upcoming" }),
      partial: false,
      conflictedSlugs:new Set(),
    };
  }
  return {
    results: await postChesscomSearch({
      timeFilter: "past",
      sortBy: "endDate",
      size: PAST_EVENTS_SIZE,
    }),
    partial: false,
    conflictedSlugs:new Set(),
  };
}

/**
 * Fetches Chess.com event list from searchv2.
 */
export async function fetchChesscomRawEvents(
  filter: "live" | "upcoming" | "past" = "live"
): Promise<any[]> {
  return (await fetchChesscomSearchSlice(filter)).results;
}

/**
 * Fetches rooms for a multi-room index event (e.g. Open + Women).
 */
export async function fetchChesscomIndex(indexSlug: string,timeoutMs=10_000): Promise<any> {
  const response = await fetch(`${CHESSCOM_API_BASE}/index/${encodeURIComponent(indexSlug)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) return null;
  const admitted=await readChesscomDetail(response,{kind:"index",slug:indexSlug},classify);const payload=admitted.payload;if(!payload||typeof payload!=="object")return null;detailObservations.set(payload,admitted.observation);return payload;
}

/**
 * Fetches complete details for a single Chess.com tournament room.
 */
export async function fetchChesscomRoom(roomSlug:string):Promise<any>{
 const cleanSlug=roomSlug.replace(/^chesscom:/, "");const prior=roomCache.get(cleanSlug);if(prior&&Date.now()-prior.at<30000)return prior.data;if(roomPending.has(cleanSlug))return roomPending.get(cleanSlug);if(roomPending.size>=8)throw Error("Room transport busy");const work=fetchChesscomRoomUncached(cleanSlug).then(data=>{if(data&&typeof data==="object"){const bytes=detailBytes.get(data)?.byteLength??0;roomCache.delete(cleanSlug);roomCache.set(cleanSlug,{at:Date.now(),data,bytes});while(roomCache.size>8||[...roomCache.values()].reduce((n,v)=>n+v.bytes,0)>24*1024*1024)roomCache.delete(roomCache.keys().next().value!);}return data;}).finally(()=>roomPending.delete(cleanSlug));roomPending.set(cleanSlug,work);return work;
}
async function fetchChesscomRoomUncached(cleanSlug:string):Promise<any>{
  const response = await fetch(`${CHESSCOM_API_BASE}/room/${encodeURIComponent(cleanSlug)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify({}),
  });

  if (!response.ok) return null;
  const admitted=await readChesscomDetail(response,{kind:"room",slug:cleanSlug},classify);const payload=admitted.payload;if(!payload||typeof payload!=="object")return null;detailObservations.set(payload,admitted.observation);detailBytes.set(payload,admitted.bytes);roomObservationAt.set(payload,new Date().toISOString());return payload;
}

type CatalogueBucket = "live"|"upcoming"|"past";
export type ProviderCoverage = "fresh"|"partial"|"stale"|"unavailable";
export type CoverageByStatus = Record<BroadcastStatus,ProviderCoverage>;
export type ChesscomCatalogue = {items:StoredBroadcast[];coverage:ProviderCoverage;coverageByStatus:CoverageByStatus;observedAt:string|null;observations:ObservedChesscom[];ingestionComplete:boolean;successfulBuckets:number};
type Bucket = {items:StoredBroadcast[];timestamp:number;checkedAt?:number;coverage:ProviderCoverage;affected:BroadcastStatus[];observations?:ObservedChesscom[];identityComplete?:boolean;parentChildren?:Map<string,string[]>};
const broadcastsCache = new Map<CatalogueBucket,Bucket>();
const pendingBuckets = new Map<CatalogueBucket,Promise<Bucket>>();
const CACHE_TTL_MS = 2 * 60 * 1000;
const FAILURE_RETRY_MS = 90_000;
// Current/featured indexes can contain completed and future sibling rooms.
const bucketScope:Record<CatalogueBucket,BroadcastStatus[]>={live:["live","upcoming","finished"],upcoming:["upcoming"],past:["finished"]};
const failuresAt = new Map<CatalogueBucket,number>();
const indexRequests = new Map<string,Promise<any>>();

async function catalogueIndex(slug:string,deadline:number) {
  if(Date.now()>=deadline)return null;
  let pending=indexRequests.get(slug);
  if (!pending) {
    pending=fetchChesscomIndex(slug,Math.min(10_000,Math.max(1,deadline-Date.now())));
    indexRequests.set(slug,pending);
    pending.finally(()=>{ if(indexRequests.get(slug)===pending) indexRequests.delete(slug); }).catch(()=>{});
  }
  return pending;
}

function knownCatalogueWindow(event:{startAt?:string;endAt?:string},now=Date.now()):boolean{
  const start=event.startAt?Date.parse(event.startAt):NaN;
  const end=event.endAt?Date.parse(event.endAt):NaN;
  return Number.isFinite(start)||(Number.isFinite(end)&&end<=now);
}
async function loadCatalogueBucket(filter:CatalogueBucket,force:boolean):Promise<Bucket> {
  const previous=broadcastsCache.get(filter);
  const now=Date.now();
  const lastFailure=failuresAt.get(filter);
  if (!force && lastFailure!==undefined && now-lastFailure<FAILURE_RETRY_MS)
    return previous ? {...previous,observations:[],identityComplete:false,coverage:"stale",affected:[...new Set([...bucketScope[filter],...previous.items.map(x=>x.status)])]} : {items:[],timestamp:0,coverage:"unavailable",affected:bucketScope[filter]};
  if (!force && previous && now-(previous.checkedAt??previous.timestamp)<CACHE_TTL_MS) return previous;
  const running=pendingBuckets.get(filter);if(running)return running;
  const promise=(async()=>{
    try {
      const deadline=Date.now()+15_000;
      const {results:raw,partial:sourcePartial,conflictedSlugs}=await fetchChesscomSearchSlice(filter);
      const output:StoredBroadcast[]=[];
      const observations:ObservedChesscom[]=[];
      const parentChildren=new Map<string,string[]>();
      const expandedParents=new Set<string>(),fallbackParents=new Set<string>();
      let identityComplete=!sourcePartial;
      let indexExpansions=0;
      const numericId=numericCatalogueId;
      const observe=(item:StoredBroadcast,kind:"room"|"event",id:unknown)=>{const numeric=numericId(id);if(numeric===null){identityComplete=false;return;}observations.push({item,identity:{kind,numericId:numeric},observedAt:new Date(Date.now()).toISOString()});};
      const seen=new Set<string>();
      let partial=sourcePartial;
      const affected=new Set<BroadcastStatus>(sourcePartial?bucketScope[filter]:[]);
      const markPartial=(event?:{startAt?:string;endAt?:string})=>{
        partial=true;
        if(event&&knownCatalogueWindow(event)){
          const status=deriveChesscomStatus(event.startAt,event.endAt);
          // A multi-day current parent may have ended or upcoming sibling
          // rooms; an explicitly future or ended parent is narrower.
          for(const s of status==="live"?["live","upcoming","finished"] as const:[status])affected.add(s);
        }else for(const s of bucketScope[filter])affected.add(s);
      };
      // "home" can contain recently finished featured events. Classify from
      // actual room windows, not from the feed's label.
      for(const entry of raw){
        const ev=entry?.event;
        if(entry&&typeof entry==="object"&&rejectedEntries.has(entry)){identityComplete=false;markPartial();continue;}
        const source=entry&&typeof entry==="object"?classifiedEntries.get(entry):undefined;
        if(typeof ev?.slug!=="string"||!ev.slug.trim()||typeof ev.name!=="string"||!ev.name.trim()){markPartial();continue;}
        if(seen.has(ev.slug))continue;seen.add(ev.slug);
        rememberSchedules(ev.slug,ev.schedules);
        const conflict=conflictedSlugs.has(ev.slug);
        if(conflict)identityComplete=false;
        const isIndex=source?.kind==="index";
        if(isIndex){
          if(indexExpansions<MAX_INDEX_EXPANSIONS_PER_BUCKET&&Date.now()<deadline){
            indexExpansions++;
            try{
              const data=await catalogueIndex(ev.slug,deadline);
              const detail=data&&detailObservations.get(data);const children=detail?.children;
              if(detail?.identity?.slug===ev.slug&&children?.length&&(!source?.identity?.id||!detail.identity.id||String(source.identity.id)===String(detail.identity.id))){
                const advertised=source?.advertised_room_ids??detail.advertised_room_ids;
                const advertisedSet=new Set((advertised??[]).map(numericId).filter(x=>x!==null));
                if(source?.advertised_room_ids&&detail.advertised_room_ids){const actual=new Set(detail.advertised_room_ids.map(numericId));if(actual.size!==advertisedSet.size||[...advertisedSet].some(id=>!actual.has(id)))throw Error("Conflicting parent membership");}
                const rawRooms=Array.isArray(data.rooms)?data.rooms:Array.isArray(data.index?.rooms)?data.index.rooms:[];
                const rooms=children.map(child=>{const raw=rawRooms.find(r=>r?.slug===child.slug&&numericId(r.id)===numericId(child.id));return {...raw,id:numericId(child.id)??undefined,slug:child.slug,name:child.name,startAt:child.start_at??undefined,endAt:child.end_at??undefined,eventType:child.event_type??raw?.eventType,competition:child.competition,child};}).filter(knownCatalogueWindow);
                if(rooms.length){
                  let admittedChildren=0;
                  if(rooms.length!==children.length||(advertised&&rooms.length!==advertised.length))markPartial(ev);
                  for(const room of rooms){
                    rememberSchedules(room.slug,ev.schedules);
                    const member=numericId(room.id)!==null&&(!advertised||advertisedSet.has(numericId(room.id)!));
                    if(advertised&&!member){identityComplete=false;markPartial(ev);continue;}
                    const item=mapRoomToStoredBroadcast(room,[],detail.identity?.name||ev.name,[],ev.schedules,member&&!conflict?ev:undefined);
                    output.push(item);admittedChildren++;
                    // A returned stable numeric room must also be advertised by
                    // its parent when the parent lists room IDs.
                    if(member&&!conflict){
                      observe(item,"room",room.id);
                      const parentId="chesscom:"+ev.slug;
                      expandedParents.add(parentId);
                      const children=parentChildren.get(parentId)??[];
                      children.push(item.tour.id);parentChildren.set(parentId,children);
                    }else {identityComplete=false;markPartial(ev);}
                  }
                  if(admittedChildren)continue;
                }
              }
            }catch{/* The genuine parent event remains a limited fallback. */}
          }
          markPartial(ev);
        }
        if(!knownCatalogueWindow(ev)){markPartial();continue;}
        const start=ev.startAt?Date.parse(ev.startAt):NaN,end=ev.endAt?Date.parse(ev.endAt):NaN;
        const startMs=Number.isFinite(start)?start:null;
        const endMs=Number.isFinite(end)?end:null;
        const item:StoredBroadcast={
          tour:{id:"chesscom:"+ev.slug,name:ev.name,slug:ev.slug,startsAt:startMs??undefined,endsAt:endMs??undefined,url:"https://www.chess.com/events/"+ev.slug,...chesscomTournamentMetadata(ev),...(source?.kind==="room"&&source.identity?.competition==="team"?{teamTable:true}:{})},
          rounds:[],...(isIndex?{directory:{kind:"index" as const,children:null}}:{}),status:deriveChesscomStatus(ev.startAt,ev.endAt),startsAt:startMs,endsAt:endMs,
        };
        output.push(item);
        // The limited fallback parent may be displayed, but is never durable.
        if(isIndex){
          fallbackParents.add(item.tour.id);identityComplete=false;
        }else if(conflict)identityComplete=false;
        else if(source?.advertised_room_ids?.length===1&&numericId(source.advertised_room_ids[0])!==null)observe(item,"room",source.advertised_room_ids[0]);
        else observe(item,"event",ev.id);
      }
      // Partial observations never delete previously verified sibling rooms.
      // Do not display a stale fallback parent beside its explicitly observed
      // children, nor a new capped fallback beside known prior children.
      // Parent-child identity comes only from verified provider membership.
      if(partial&&previous){
        const priorById=new Map(previous.items.map(e=>[e.tour.id,e]));
        const outputById=new Map(output.map(e=>[e.tour.id,e]));
        const comparisonTime=Date.now();
        const suppressFallback=new Set([...fallbackParents].filter(parent=>{
          const candidate=outputById.get(parent);
          if(!candidate)return false;
          const status=deriveClientStatus(candidate,comparisonTime);
          // Do not hide a potentially active parent merely because prior
          // children are known in a different (e.g. completed) category.
          return previous.parentChildren?.get(parent)?.some(child=>{
            const known=priorById.get(child);
            return known&&deriveClientStatus(known,comparisonTime)===status;
          });
        }));
        for(let i=output.length-1;i>=0;i--)if(suppressFallback.has(output[i].tour.id))output.splice(i,1);
        const observed=new Set(output.map(e=>e.tour.id));
        output.push(...previous.items.filter(e=>!observed.has(e.tour.id)&&!expandedParents.has(e.tour.id)&&!suppressFallback.has(e.tour.id)));
        const visible=new Set(output.map(e=>e.tour.id));
        for(const [parent,children] of previous.parentChildren??[]){
          const retained=[...new Set([...(parentChildren.get(parent)??[]),...children])].filter(id=>visible.has(id));
          if(retained.length)parentChildren.set(parent,retained);
        }
      }
      const checkedAt=Date.now();
      const bucket:Bucket={items:output,timestamp:partial&&previous?previous.timestamp:checkedAt,checkedAt,coverage:partial?"partial":"fresh",affected:[...affected],observations,identityComplete,parentChildren};
      broadcastsCache.set(filter,bucket);failuresAt.delete(filter);return bucket;
    }catch(err){
      console.warn("[fetchChesscomCatalogue] bucket unavailable",filter);
      failuresAt.set(filter,Date.now());
      return previous?{...previous,observations:[],identityComplete:false,coverage:"stale" as const,affected:[...new Set([...bucketScope[filter],...previous.items.map(x=>x.status)])]}:{items:[],timestamp:0,coverage:"unavailable" as const,affected:bucketScope[filter]};
    }finally{pendingBuckets.delete(filter);}
  })();
  pendingBuckets.set(filter,promise);return promise;
}

export async function fetchChesscomCatalogue(
  filter: "live" | "upcoming" | "past" | "finished" | "all" = "all",
  forceRefresh=false,
):Promise<ChesscomCatalogue>{
  const filters:CatalogueBucket[]=filter==="all"?["live","upcoming","past"]:[filter==="finished"?"past":filter];
  const buckets=await Promise.all(filters.map(f=>loadCatalogueBucket(f,forceRefresh)));
  const coverage:ProviderCoverage=buckets.every(b=>b.coverage==="fresh")?"fresh":
    buckets.every(b=>b.coverage==="unavailable")?"unavailable":
    buckets.every(b=>b.coverage==="stale")?"stale":"partial";
  const coverageByStatus={} as CoverageByStatus;
  for(const status of ["live","upcoming","finished"] as const){
    const eligible=buckets.filter((b,i)=>bucketScope[filters[i]].includes(status)||b.affected.includes(status));
    const issues=eligible.filter(b=>b.coverage!=="fresh"&&b.affected.includes(status));
    coverageByStatus[status]=!issues.length?"fresh":
      issues.length===eligible.length&&issues.every(b=>b.coverage==="unavailable")?"unavailable":
      issues.length===eligible.length&&issues.every(b=>b.coverage==="stale")?"stale":"partial";
  }
  const ordered=[...buckets].sort((a,b)=>Number(b.coverage==="fresh")-Number(a.coverage==="fresh"));
  const byId=new Map<string,StoredBroadcast>();
  for(const bucket of ordered)for(const item of bucket.items)if(!byId.has(item.tour.id))byId.set(item.tour.id,item);
  const times=buckets.map(b=>b.timestamp).filter(Boolean);
  return {items:[...byId.values()],coverage,coverageByStatus,observedAt:times.length?new Date(Math.min(...times)).toISOString():null,observations:buckets.flatMap(b=>b.coverage==="fresh"||b.coverage==="partial"?b.observations??[]:[]),ingestionComplete:buckets.every(b=>b.coverage==="fresh"&&b.identityComplete===true),successfulBuckets:buckets.filter(b=>b.coverage==="fresh"||b.coverage==="partial").length};
}
export async function fetchChesscomBroadcasts(
  filter: "live" | "upcoming" | "past" | "finished" | "all" = "all",
  forceRefresh=false,
):Promise<StoredBroadcast[]> {
  return (await fetchChesscomCatalogue(filter,forceRefresh)).items;
}

/**
 * Fetches a single tournament by ID or slug (hydrated with all rounds).
 */
export async function fetchChesscomTournament(
  slugOrId: string, directory=false
): Promise<StoredBroadcast | null> {
  const cleanSlug = slugOrId.replace(/^chesscom:/, "");
  if(directory){const data=await fetchChesscomIndex(cleanSlug);const observation=data&&detailObservations.get(data);if(!observation?.identity)return null;const identity=observation.identity,startsAt=identity.start_at?Date.parse(identity.start_at):null,endsAt=identity.end_at?Date.parse(identity.end_at):null;return {tour:{id:"chesscom:"+cleanSlug,slug:cleanSlug,name:identity.name,url:"https://www.chess.com/events/"+cleanSlug,...chesscomTournamentMetadata(data.index)},rounds:[],directory:{kind:"index",children:observation.children?.map(c=>({id:"chesscom:"+c.slug,name:c.name,startsAt:c.start_at?Date.parse(c.start_at):undefined,endsAt:c.end_at?Date.parse(c.end_at):undefined}))??null},startsAt,endsAt,status:deriveChesscomStatus(identity.start_at,identity.end_at)};}
  const roomData = await fetchChesscomRoom(cleanSlug);
  if (!roomData?.room) return null;

  const eventSlug = roomData.room.indexSlug || roomData.room.slug;
  let schedules = cachedSchedules(cleanSlug,eventSlug);

  if (!schedules) {
    try {
      const rawEvents = await fetchChesscomRawEvents("live");
      for (const item of rawEvents) {
        if(item.event?.slug)rememberSchedules(item.event.slug,item.event.schedules);
      }
      rememberSchedules(eventSlug,undefined);
      schedules = cachedSchedules(cleanSlug,eventSlug);
    } catch {}
  }

  return mapRoomToStoredBroadcast(
    {...roomData.room,competition:detailObservations.get(roomData)?.identity?.competition},
    roomData.rounds || [],
    roomData.room.indexName,
    roomData.games || [],
    schedules || []
  );
}

/**
 * Fetches the moves for a game via native WebSocket to nxt.chessbomb.com.
 */
/** One existing provider socket owns one full-history request. Explicit
 * mismatched identities, incomplete ply ranges, and empty responses without
 * an actual bound game identity are never admitted as complete history. */
export function admitChesscomHistory(data:unknown,request:Pick<HistoryRequest,"room"|"round"|"game"|"gameId">):ChesscomMove[]|undefined{
 const d=data as any;if(!d||!Array.isArray(d.moves)||d.moves.length>4096)return;
 for(const [value,expected] of [[d.roomSlug,request.room],[d.roundSlug,request.round],[d.gameSlug,request.game]])if(value!=null&&String(value)!==expected)return;
 const expectedId=request.gameId;const explicit=d.gameId??d.game?.id;
 if(explicit!=null&&expectedId&&String(explicit)!==expectedId)return;
 const seen=new Set<number>();for(const m of d.moves){if(!m||!Number.isSafeInteger(m.ply)||m.ply<0||typeof m.cbn!=="string"||!m.cbn||seen.has(m.ply))return;if(expectedId&&m.gameId!=null&&String(m.gameId)!==expectedId)return;seen.add(m.ply);}
 for(let i=0;i<d.moves.length;i++)if(!seen.has(i))return;
 const bound=d.gameSlug===request.game||expectedId!=null&&explicit!=null&&String(explicit)===expectedId||expectedId!=null&&d.moves.length>0&&d.moves.every(m=>String(m.gameId)===expectedId);
 if(!bound)return;return d.moves;
}
function socketHistory(request:HistoryRequest,signal:AbortSignal):Promise<HistoryOutcome<ChesscomMove[]>>{
 return new Promise(resolve=>{
  if(typeof WebSocket==="undefined"||signal.aborted)return resolve({kind:"unavailable",reason:signal.aborted?"cancelled":"transport"});
  let ws:WebSocket|undefined,settled=false,requested=false,closing:HistoryOutcome<ChesscomMove[]>|undefined;
  const finish=(value:HistoryOutcome<ChesscomMove[]>)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener("abort",abort);resolve(value);};
  const close=(value:HistoryOutcome<ChesscomMove[]>)=>{if(closing||settled)return;closing=value;if(!ws)return finish(value);try{ws.close();}catch{/* Retain physical admission slot until the socket actually closes. */}};
  const abort=()=>close({kind:"unavailable",reason:"cancelled"});const timer=setTimeout(()=>close({kind:"unavailable",reason:"deadline"}),Math.max(1,Math.min(4000,request.deadline-Date.now())));signal.addEventListener("abort",abort,{once:true});
  try{const guestId="guest-"+Math.random().toString(36).slice(2,10);ws=new WebSocket(`${CHESSBOMB_WSS_BASE}&userId=${guestId}`);
   ws.onmessage=event=>{if(settled||closing)return;const text=typeof event.data==="string"?event.data:"";if(text.length>2*1024*1024)return close({kind:"unavailable",reason:"transport"});try{
    if(text==="2")ws!.send("3");else if(text.startsWith("0"))ws!.send("40/public,");else if(text.startsWith("40/public,")&&!requested){requested=true;ws!.send("42/public,"+JSON.stringify(["message",["message",{type:"get-game",roomSlug:request.room,roundSlug:request.round,gameSlug:request.game,markerMoves:0,markerAnalysis:0,fullState:true}]]));}
    else if(requested&&text.startsWith("42/public,")){const msg=JSON.parse(text.slice("42/public,".length))?.[1]?.message;if(msg?.type==="get-game"){const moves=admitChesscomHistory(msg.data,request);close(moves===undefined?{kind:"unavailable",reason:"transport"}:{kind:"verified",value:moves});}}
   }catch{close({kind:"unavailable",reason:"transport"});}};
   ws.onerror=()=>close({kind:"unavailable",reason:"transport"});ws.onclose=()=>finish(closing??{kind:"unavailable",reason:"transport"});
  }catch{finish({kind:"unavailable",reason:"transport"});}
 });
}
const historyScheduler=new ChesscomHistoryScheduler(socketHistory);
export async function fetchGameMovesViaSocket(roomSlug:string,roundSlug:string,gameSlug:string,timeoutMs=4000):Promise<ChesscomMove[]>{
 const result=await historyScheduler.request({room:roomSlug.replace(/^chesscom:/,""),round:roundSlug.replace(/^chesscom:/,""),game:gameSlug,focused:false,deadline:Date.now()+Math.min(4000,timeoutMs)});if(result.kind!=="verified")throw Error("Game history unavailable");return result.value;
}
/**
 * Fetches all games for a round and returns a multi-game PGN string.
 */
export async function fetchChesscomRoundPgn(roomSlug:string,roundSlug:string):Promise<string>{
 const result=await fetchChesscomRoundFeed(roomSlug,roundSlug);if(Object.values(result.histories).some(h=>h!=="verified-full"))throw Error("Full round history unavailable");return result.pgn;
}
/** The public PGN export remains byte-compatible; provider clock sidecars
 * are returned only to the round snapshot and are not written into PGN. */
export async function fetchChesscomRoundFeed(
  roomSlug: string,
  roundSlug: string, focusedProviderId?:string
): Promise<{pgn:string;clocks:Record<string,ProviderClockSnapshot>;histories:Record<string,GameHistoryStatus>}> {
  const cleanRoom = roomSlug.replace(/^chesscom:/, "");
  const cleanRound = roundSlug.replace(/^chesscom:/, "");

  const roomData = await fetchChesscomRoom(cleanRoom);
  const observedAt=roomObservationAt.get(roomData)??new Date().toISOString();
  if (!roomData?.room || !Array.isArray(roomData?.games)) {
    throw Error("Room unavailable");
  }

  // Find round ID matching roundSlug
  const targetRound = (roomData.rounds || []).find(
    (r: any) => String(r.slug) === cleanRound || String(r.id) === cleanRound
  );

  const roundId = targetRound?.id;if(roundId===undefined||roundId===null)throw Error("Unknown round identity");
  const roundGames: ChesscomGame[] = roomData.games.filter((g: any) =>
    roundId ? g.roundId === roundId : String(g.roundSlug || "") === cleanRound
  );

  if (roundGames.length === 0) {
    return {pgn:"",clocks:{},histories:{}};
  }
  if(roundGames.length>500||new Set(roundGames.map(g=>String(g.id))).size!==roundGames.length)throw Error("Ambiguous or oversized round");
  const histories:Record<string,GameHistoryStatus>={};
  const observed=new Map<string,ObservedGame>();const raw=detailBytes.get(roomData);
  if(raw)try{const result=parseExperimentalChessComRoom(raw,{requested_views:[],include_observations:true,event_id:cleanRoom},{max_json_bytes:8*1024*1024,max_games:10000,max_rounds:500});for(const g of result.observed_games??[]){const id=g.game.provider_id?.state==="value"?g.game.provider_id.value:undefined;const r=g.round_id?.state==="value"?g.round_id.value:undefined;if(id&&r===String(roundId)&&!observed.has(id))observed.set(id,g);}}catch{/* absence is not team or result evidence */}
  const clocks:Record<string,ProviderClockSnapshot>={};
  // Room identity is required for clock sidecars; do not attach merely
  // plausible data from an unidentified room or round.
  if(roomData.room.slug===cleanRoom&&roundId!==undefined){
    const seen=new Set<string>(),duplicates=new Set<string>();
    for(const g of roundGames){
      const clock=chesscomProviderClock(g,observedAt,roomData.cached!==false||Date.now()-Date.parse(observedAt)>1000);
      if(!clock)continue;
      if(seen.has(clock.providerGameId)){duplicates.add(clock.providerGameId);continue;}
      seen.add(clock.providerGameId);clocks[clock.providerGameId]=clock;
    }
    for(const id of duplicates)delete clocks[id];
  }

  // Deterministically sort games by board / table number, then slug
  roundGames.sort((a, b) => {
    const boardA = Number(a.board ?? a.table ?? 0);
    const boardB = Number(b.board ?? b.table ?? 0);
    if (boardA !== boardB) return boardA - boardB;
    return String(a.slug || "").localeCompare(String(b.slug || ""));
  });

  const eventName = roomData.room.indexName
    ? `${roomData.room.indexName} - ${roomData.room.name}`
    : roomData.room.name;

  const roundName = targetRound?.name || `Round ${cleanRound}`;

  // One focused history request and at most a conservative small default
  // subset, never one socket per rendered row. Unavailable history is not
  // a playable zero-move PGN; metadata-only projection stays private to list.
  const stableId=(g:ChesscomGame)=>"game-"+createHash("sha256").update("chesscom:"+cleanRoom+":"+cleanRound+"\0chesscom:"+g.id).digest("hex").slice(0,32);
  const requested=focusedProviderId?roundGames.filter(g=>stableId(g)===focusedProviderId):[];
  const outcomes=new Map<string,HistoryOutcome<ChesscomMove[]>>();await Promise.all(requested.map(async game=>{const id=String(game.id);outcomes.set(id,await historyScheduler.request({room:cleanRoom,round:cleanRound,game:game.slug,gameId:id,focused:focusedProviderId===stableId(game),deadline:Date.now()+4000}));}));
  const pgnBlocks=roundGames.map(game=>{const id=String(game.id),fact=observed.get(id),outcome=outcomes.get(id),moves=outcome?.kind==="verified"?outcome.value:undefined;const status=fact?.game.status;const history:GameHistoryStatus=moves!==undefined?"verified-full":status==="played"||status==="forfeit"||status==="awarded"||status==="bye"?"result-only":status==="unplayed"?"pairing-only":"unavailable";histories["chesscom:"+id]=history;
   const team=detailObservations.get(roomData)?.identity?.competition==="team"&&fact?.first_team?.state==="value"&&fact?.second_team?.state==="value"&&fact.first_team.value!==fact.second_team.value?{white:fact.first_team.value,black:fact.second_team.value}:undefined;
   return gameToPgn(moves!==undefined?game:{...game,currentFEN:undefined},moves??[],eventName,roundName,team);
  });return {pgn:pgnBlocks.join("\n\n"),clocks,histories};
}
