import { StoredBroadcast, BroadcastStatus } from "./broadcasts";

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
  chessResultsUrls?: string|string[];
  eventType?: string;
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
  roundName = "1"
): string {
  const whiteName = game.white?.name || "White";
  const blackName = game.black?.name || "Black";
  const result = game.result || "*";

  const rawDate = game.startAt || moves[0]?.addedAt || game.createAt;
  const dateStr = rawDate
    ? rawDate.slice(0, 10).replace(/-/g, ".")
    : "????.??.??";

  const headers: string[] = [
    `[Event "${eventName}"]`,
    `[Site "Chess.com"]`,
    `[Date "${dateStr}"]`,
    `[Round "${roundName}"]`,
    `[White "${whiteName}"]`,
    `[Black "${blackName}"]`,
    `[Result "${result}"]`,
    `[NVChessGameId "chesscom:${game.id}"]`,
  ];

  if (game.whiteElo) headers.push(`[WhiteElo "${game.whiteElo}"]`);
  if (game.blackElo) headers.push(`[BlackElo "${game.blackElo}"]`);
  if (game.whiteTitle || game.white?.title) {
    headers.push(`[WhiteTitle "${game.whiteTitle || game.white?.title}"]`);
  }
  if (game.blackTitle || game.black?.title) {
    headers.push(`[BlackTitle "${game.blackTitle || game.black?.title}"]`);
  }
  if (game.board != null) headers.push(`[Board "${game.board}"]`);
  if (game.currentFEN && moves.length === 0) {
    headers.push(`[FEN "${game.currentFEN}"]`);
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
  schedules: ChesscomSchedule[] = []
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
      : schedulesCache.get(room.slug) ||
        (room.indexSlug ? schedulesCache.get(room.indexSlug) : undefined) ||
        [];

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
    } else if (hasAnyFinished) {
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
      // Only one explicit source link; ambiguous lists are not guessed.
      info: {standings: typeof room.chessResultsUrls==="string"&&/^https:\/\/[^\s,;]+$/.test(room.chessResultsUrls)?room.chessResultsUrls:undefined},
    },
    rounds: mappedRounds,
    defaultRoundId: mappedRounds.length > 0 ? mappedRounds[0].id : undefined,
    status,
    startsAt: startMs,
    endsAt: endMs,
  };
}

/**
 * Fetches Chess.com event list from searchv2.
 */
export async function fetchChesscomRawEvents(
  filter: "live" | "upcoming" | "past" = "live"
): Promise<any[]> {
  const bodyPayload: Record<string, any> = {};

  if (filter === "live") {
    bodyPayload.home = true;
  } else if (filter === "upcoming") {
    bodyPayload.timeFilter = "upcoming";
  } else if (filter === "past") {
    bodyPayload.timeFilter = "past";
  }

  const response = await fetch(`${CHESSCOM_API_BASE}/searchv2`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!response.ok) {
    throw new Error(`Chess.com searchv2 failed with HTTP ${response.status}`);
  }

  const data = await response.json();
  return data?.results || [];
}

/**
 * Fetches rooms for a multi-room index event (e.g. Open + Women).
 */
export async function fetchChesscomIndex(indexSlug: string): Promise<any> {
  const response = await fetch(`${CHESSCOM_API_BASE}/index/${encodeURIComponent(indexSlug)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify({}),
  });

  if (!response.ok) return null;
  return response.json();
}

/**
 * Fetches complete details for a single Chess.com tournament room.
 */
export async function fetchChesscomRoom(roomSlug: string): Promise<any> {
  const cleanSlug = roomSlug.replace(/^chesscom:/, "");
  const response = await fetch(`${CHESSCOM_API_BASE}/room/${encodeURIComponent(cleanSlug)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify({}),
  });

  if (!response.ok) return null;
  return response.json();
}

const broadcastsCache = new Map<string, { timestamp: number; data: StoredBroadcast[] }>();
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

/**
 * Fetches all Chess.com broadcasts, expanding index events and mapping them to StoredBroadcast[].
 */
export async function fetchChesscomBroadcasts(
  filter: "live" | "upcoming" | "past" | "finished" | "all" = "all",
  forceRefresh = false
): Promise<StoredBroadcast[]> {
  const cacheKey = filter;
  const cached = broadcastsCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const rawFilter: "live" | "upcoming" | "past" =
      filter === "finished" ? "past" : (filter as any);

    const filtersToRun: ("live" | "upcoming" | "past")[] =
      filter === "all" ? ["live", "upcoming", "past"] : [rawFilter];

    const resultsBatches = await Promise.allSettled(
      filtersToRun.map((f) => fetchChesscomRawEvents(f))
    );

    const rawEvents: any[] = [];
    const seenEventSlugs = new Set<string>();

    for (const batch of resultsBatches) {
      if (batch.status === "fulfilled" && Array.isArray(batch.value)) {
        for (const item of batch.value) {
          const ev = item.event;
          if (ev?.slug && !seenEventSlugs.has(ev.slug)) {
            seenEventSlugs.add(ev.slug);
            rawEvents.push(ev);
            if (Array.isArray(ev.schedules)) {
              schedulesCache.set(ev.slug, ev.schedules);
            }
          }
        }
      }
    }

    const output: StoredBroadcast[] = [];

    for (const ev of rawEvents) {
      // If event has multiple rooms, try expanding its index
      let expandedRooms = false;
      if (ev.roomIds && ev.roomIds.includes("|")) {
        try {
          const indexData = await fetchChesscomIndex(ev.slug);
          if (indexData?.rooms && Array.isArray(indexData.rooms)) {
            expandedRooms = true;
            for (const r of indexData.rooms) {
              if (Array.isArray(ev.schedules)) {
                schedulesCache.set(r.slug, ev.schedules);
              }
              output.push(
                mapRoomToStoredBroadcast(
                  r,
                  [],
                  indexData.index?.name || ev.name,
                  [],
                  ev.schedules
                )
              );
            }
          }
        } catch {}
      }

      // Default single event room
      if (!expandedRooms) {
        const startMs = ev.startAt ? new Date(ev.startAt).getTime() : null;
        const endMs = ev.endAt ? new Date(ev.endAt).getTime() : null;
        const status = deriveChesscomStatus(ev.startAt, ev.endAt);

        output.push({
          tour: {
            id: `chesscom:${ev.slug}`,
            name: ev.name,
            slug: ev.slug,
            startsAt: startMs ?? undefined,
            endsAt: endMs ?? undefined,
            url: `https://www.chess.com/events/${ev.slug}`,
          },
          rounds: [],
          status,
          startsAt: startMs,
          endsAt: endMs,
        });
      }
    }

    broadcastsCache.set(cacheKey, { timestamp: Date.now(), data: output });
    return output;
  } catch (err) {
    console.error("[fetchChesscomBroadcasts] Error:", err);
    return cached?.data || [];
  }
}

/**
 * Fetches a single tournament by ID or slug (hydrated with all rounds).
 */
export async function fetchChesscomTournament(
  slugOrId: string
): Promise<StoredBroadcast | null> {
  const cleanSlug = slugOrId.replace(/^chesscom:/, "");
  const roomData = await fetchChesscomRoom(cleanSlug);
  if (!roomData?.room) return null;

  const eventSlug = roomData.room.indexSlug || roomData.room.slug;
  let schedules = schedulesCache.get(cleanSlug) || schedulesCache.get(eventSlug);

  if (!schedules) {
    try {
      const rawEvents = await fetchChesscomRawEvents("live");
      for (const item of rawEvents) {
        if (item.event?.slug && Array.isArray(item.event.schedules)) {
          schedulesCache.set(item.event.slug, item.event.schedules);
        }
      }
      schedules = schedulesCache.get(cleanSlug) || schedulesCache.get(eventSlug);
    } catch {}
  }

  return mapRoomToStoredBroadcast(
    roomData.room,
    roomData.rounds || [],
    roomData.room.indexName,
    roomData.games || [],
    schedules || []
  );
}

/**
 * Fetches the moves for a game via native WebSocket to nxt.chessbomb.com.
 */
export function fetchGameMovesViaSocket(
  roomSlug: string,
  roundSlug: string,
  gameSlug: string,
  timeoutMs = 5000
): Promise<ChesscomMove[]> {
  return new Promise((resolve) => {
    // If running in an environment without WebSocket (e.g. older node without global WebSocket), fallback
    if (typeof WebSocket === "undefined") {
      resolve([]);
      return;
    }

    const cleanRoom = roomSlug.replace(/^chesscom:/, "");
    const cleanRound = roundSlug.replace(/^chesscom:/, "");

    const guestId = "guest-" + Math.random().toString(36).slice(2, 10);
    const url = `${CHESSBOMB_WSS_BASE}&userId=${guestId}`;

    let resolved = false;
    let ws: any;

    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        try { ws?.close(); } catch {}
        resolve([]);
      }
    }, timeoutMs);

    try {
      ws = new WebSocket(url);

      ws.onmessage = (event: any) => {
        const text = typeof event.data === "string" ? event.data : "";
        if (!text) return;

        // Engine.IO open
        if (text.startsWith("0")) {
          ws.send("40/public,");
        } else if (text.startsWith("40/public,")) {
          // Namespace connected, request game
          const payload = "42/public," + JSON.stringify([
            "message",
            [
              "message",
              {
                type: "get-game",
                roomSlug: cleanRoom,
                roundSlug: cleanRound,
                gameSlug,
                markerMoves: 0,
                markerAnalysis: 0,
                fullState: true,
              },
            ],
          ]);
          ws.send(payload);
        } else if (text.startsWith("42/public,")) {
          try {
            const raw = text.slice("42/public,".length);
            const parsed = JSON.parse(raw);
            const msg = parsed?.[1]?.message;
            if (msg?.type === "get-game" && msg?.data?.moves) {
              if (!resolved) {
                resolved = true;
                clearTimeout(timer);
                try { ws.close(); } catch {}
                resolve(msg.data.moves);
              }
            }
          } catch {}
        }
      };

      ws.onerror = () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          resolve([]);
        }
      };

      ws.onclose = () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          resolve([]);
        }
      };
    } catch {
      clearTimeout(timer);
      resolve([]);
    }
  });
}

/**
 * Fetches all games for a round and returns a multi-game PGN string.
 */
export async function fetchChesscomRoundPgn(
  roomSlug: string,
  roundSlug: string
): Promise<string> {
  const cleanRoom = roomSlug.replace(/^chesscom:/, "");
  const cleanRound = roundSlug.replace(/^chesscom:/, "");

  const roomData = await fetchChesscomRoom(cleanRoom);
  if (!roomData?.room || !Array.isArray(roomData?.games)) {
    return "";
  }

  // Find round ID matching roundSlug
  const targetRound = (roomData.rounds || []).find(
    (r: any) => String(r.slug) === cleanRound || String(r.id) === cleanRound
  );

  const roundId = targetRound?.id;
  const roundGames: ChesscomGame[] = roomData.games.filter((g: any) =>
    roundId ? g.roundId === roundId : String(g.roundSlug || "") === cleanRound
  );

  if (roundGames.length === 0) {
    return "";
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

  // Fetch moves in parallel across all games in round (order preserved)
  const pgnBlocks = await Promise.all(
    roundGames.map(async (game) => {
      let moves: ChesscomMove[] = [];
      try {
        moves = await fetchGameMovesViaSocket(cleanRoom, cleanRound, game.slug, 4000);
      } catch {}

      return gameToPgn(game, moves, eventName, roundName);
    })
  );

  return pgnBlocks.join("\n\n");
}
