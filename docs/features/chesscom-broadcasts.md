# Chess.com Tournament Broadcasts Integration

## Purpose

NV Chess provides blind and visually impaired players with fully accessible, screen-reader-optimized, and keyboard-first access to top-level competitive chess broadcasts. Historically, NV Chess relied solely on Lichess's broadcast feed. However, marquee international tournaments (e.g., the U.S. Chess Championships, Speed Chess Championship, and elite closed invitationals) are frequently hosted or exclusively broadcast via Chess.com.

This subsystem integrates Chess.com broadcasts alongside Lichess, deduplicates overlapping events, standardizes PGNs with clock times, and streams live moves reliably.

---

## High-Level Architecture

```
                      ┌──────────────────────┐
                      │ Lichess Broadcast API│
                      └──────────┬───────────┘
                                 │
┌─────────────────────────┐      │
│  Chess.com Events API   │      │
│ (searchv2, index, room) ├──────┼─────────────┐
└────────────┬────────────┘      │             │
             │                   ▼             ▼
             │            ┌───────────────────────────┐
             └───────────►│ deduplicateBroadcasts.ts  │
                          └─────────────┬─────────────┘
                                        │
                                        ▼
                          ┌───────────────────────────┐
                          │ In-Memory Broadcast Cache │
                          │       (10m TTL)           │
                          └─────────────┬─────────────┘
                                        │
                                        ▼
                          ┌───────────────────────────┐
                          │   /api/broadcasts         │
                          │   /live/[tour_id]         │
                          └─────────────┬─────────────┘
                                        │
             ┌──────────────────────────┴──────────────────────────┐
             ▼                                                     ▼
┌─────────────────────────┐                           ┌─────────────────────────┐
│ /api/broadcasts/round/  │                           │ /api/broadcasts/stream/ │
│      [...slug]          │                           │      [...slug]          │
│ (Full Multi-Game PGN)   │                           │ (Live Chunked Stream)   │
└─────────────────────────┘                           └─────────────────────────┘
```

---

## 1. Chess.com Data Sources & Protocols

Chess.com's modern broadcast infrastructure relies on the Events API and ChessBomb pubsub:

1. **Tournament Discovery (`POST /events/v1/api/searchv2`)**:
   - Queries `live`, `upcoming`, and `past` tournaments.
   - Returns high-level event records, banner metadata, dates, and top players.
2. **Multi-Section Expansion (`GET /events/v1/api/index/{slug}`)**:
   - Many premier events (like the U.S. Championship) are split into multiple rooms (e.g., Open and Women's sections).
   - The index API resolves these sub-rooms and creates distinct NV Chess tournament entities with clean identifiers: `chesscom:<slug>`.
3. **Room & Round Hydration (`GET /events/v1/api/room/{slug}`)**:
   - Fetches round schedules, status (`ongoing`, `finished`), and game rosters.
   - Produces round IDs in the format: `chesscom:<tour_slug>:<round_slug>`.
4. **PGN Generation with Clocks (`GET /events/v1/api/round/{slug}/pgn`)**:
   - Combines games into a multi-game PGN string compatible with NV Chess's `universalSplitPGN` and `splitPGN`.
   - Embeds clock annotations in the standard `{[%clk H:MM:SS]}` format for time-trouble tracking.
5. **Real-Time Move Updates (`wss://nxt.chessbomb.com/pubsub/public/?EIO=4&transport=websocket`)**:
   - Connects over Engine.IO/Socket.IO WebSocket protocol.
   - Subscribes to room channels (`room:<slug>`) to stream live board and clock moves without hammering HTTP endpoints.

---

## 2. Deduplication Architecture (`lib/deduplicateBroadcasts.ts`)

When both Lichess and Chess.com broadcast the same major championship:
- Presenting duplicate cards degrades the user experience.
- Heavy roster and board comparisons are too slow and consume excessive network bandwidth.

NV Chess uses a high-performance metadata matching algorithm:

1. **Title Normalization**:
   - Converts strings to lowercase, removes punctuation, and strips common boilerplate terms (e.g., `fide`, `world`, `championship`, `chess`, `invitational`, `memorial`, `open`).
2. **Section Preservation**:
   - Distinguishes sections (e.g., "open", "women", "masters", "challengers", "section b") so that different divisions of the same event are never falsely merged.
3. **Year Disambiguation**:
   - Extracts 4-digit years (e.g., 2025 vs 2026) to prevent past and future editions from colliding.
4. **Date Window Overlap**:
   - Compares event `startsAt` and `endsAt` with a ±2 day tolerance window.
5. **Token Overlap Requirement**:
   - Requires token intersection (`intersection > 0`) to prevent substring false-positives (e.g. "us" erroneously matching "magnus").
6. **Precedence**:
   - Lichess broadcasts are treated as canonical when duplicates occur.
   - Chess.com rounds are merged into the canonical entity if they provide additional coverage or rounds not yet present on Lichess.

---

## 3. Deterministic Board Ordering & Live Move Stream Stabilization

During live tournaments, two critical issues were identified and resolved:

### The Problem: Shuffling Game Order
Chess.com's Events API returns `roomData.games` in dynamic row order that mutates as games are updated or as players make moves (e.g., games sorted by `updateAt DESC` or internal database write order). When the round PGN was assembled in raw API order:
- Index 0 would be Board 6 on one poll, Board 2 on the next, and Board 1 on the following.
- Deep-linked URLs such as `/live/.../0` would jump between different games every few seconds.
- The React board viewer received mismatched PGN headers, resetting focus and disrupting live move playback.

### The Solution: Strict Board Number Sorting & Parallel Move Queries
1. **Deterministic Board Sorting**:
   In `fetchChesscomRoundPgn`, round games are sorted strictly by Board / Table number ascending before PGN construction:
   ```ts
   roundGames.sort((a, b) => {
     const boardA = Number(a.board ?? a.table ?? 0);
     const boardB = Number(b.board ?? b.table ?? 0);
     if (boardA !== boardB) return boardA - boardB;
     return String(a.slug || "").localeCompare(String(b.slug || ""));
   });
   ```
   - Board 1 is **always** at index 0.
   - Board 2 is **always** at index 1.
   - Board 3 is **always** at index 2, etc.
   - Game positions never shuffle between polls or round reloads.

2. **Parallel Socket Move Fetching (`Promise.all`)**:
   Instead of querying the WebSocket for moves sequentially (which previously accumulated ~4 seconds of latency across 6 boards), moves are queried in parallel via `Promise.all`. This drops round PGN assembly latency to ~600ms while preserving the deterministic board order.

---

## 4. Accurate Round Start Time Derivation & Strict Live Status Verification

### The Problem: Placeholder Creation Times & False Live Rounds
- Chess.com rounds omit `endAt` and often populate round `startAt` with database row creation timestamps in UTC (e.g., `02:41:02.681Z` for Round 4), which previously led to incorrect times or stripped minute displays.
- Furthermore, when pairings for an upcoming round appeared with `result: "*"`, naive active-round inference marked the upcoming round as `LIVE` even though games had not actually started and the round was hours or days away.

### The Solution: Accurate Time Derivation & Strict Live Verification
1. **Accurate Round Start Time Calculation (`lib/chesscom.ts`)**:
   - **Started Games**: If any game in a round has an explicit `startAt`, the minimum game `startAt` provides the exact start time.
   - **Event Schedules**: If Chess.com provides `event.schedules` with `localTimezoneStartAt`, round schedules are matched by slug or name to obtain the official scheduled round start time.
   - **Sanitized Round Times**: When row creation timestamps are detected (indicated by non-zero seconds/milliseconds or middle-of-the-night DB batch insert timestamps), NV Chess derives the calendar date from the round and aligns the time-of-day with the tournament's typical round start time (derived from games with `startAt` or `room.startAt`).

2. **Strict Live Status Verification**:
   In `mapRoomToStoredBroadcast` and `RoundItem.tsx`:
   - A round is marked and shown as `LIVE` **only if**:
     1. The games have **actually started** (at least one game has an explicit `startAt`, moves made beyond starting position, running clocks, or a completed result — not merely pairings with `result: "*"`).
     2. The current time has actually passed the round's start time (`now > round.startsAt`).
     3. The round has unfinished games.
   - Rounds where pairings have appeared but games haven't started remain cleanly categorized as upcoming with their actual start time displayed.

3. **Accessible Round Presentation (`RoundItem.tsx`)**:
   - **Active Live Round**: Rendered with an accessible `🔴 LIVE · Round in progress` badge.
   - **Completed Rounds**: Displayed as `Finished · MMMM dd, yyyy, HH:mm`.
   - **Upcoming Rounds**: Displayed with the actual start time: `Starts on MMMM dd, yyyy, HH:mm`.
   - **Numerical Round Sorting**: `RoundsList.tsx` and `TournamentsContext.tsx` sort rounds numerically by slug (Round 01, Round 02, ... Round 11).

---

---

## 5. Real-Time WebSocket Streaming Engine (`/api/broadcasts/stream/[...slug]`)

Instead of aggressive HTTP polling loops that repeatedly open and close transient connections:

### Socket.IO / Engine.IO Architecture
1. **Endpoint**: `wss://nxt.chessbomb.com/pubsub/public/?EIO=4&transport=websocket&userId=guest-<uid>`
2. **Namespace**: `/public` (`40/public,` handshake packet).
3. **Keepalive**: Periodic Engine.IO ping packet `2` every 20s (server responds with `3` pong).
4. **Channels**:
   - Room channel: `/cb/room/{roomId}` — broadcasts `{ type: "set-games", games: [...] }` on pairing and result changes.
   - Game channel: `/cb/game/{gameId}` — broadcasts real-time move and clock updates.
5. **Subscription Protocol**:
   ```json
   42/public,["message",["subscribe",{"channel":"/cb/game/{gameId}"}]]
   42/public,["message",["subscribe",{"channel":"/cb/room/{roomId}"}]]
   ```
   The server acknowledges with:
   ```json
   ["message",{"type":"subscribed","channel":"/cb/game/{gameId}"}]
   ```
6. **Live Event Handling**:
   - **`set-moves`**: Incoming `moves` array containing `{ ply, cbn, clock, time, revision }` is merged into the in-memory game move list (updating clock times for existing plies, appending new plies).
   - **`set-game`**: Updates `currentFEN`, `result`, `whiteClock`, and `blackClock`.
   - As soon as a live event is processed, that game's PGN block is formatted and pushed directly into the client's HTTP ReadableStream.
   - A passive 35-second fallback poll remains active solely as a backstop against dropped packets.

---

## 6. PGN Clock Specification & Comment Leak Prevention

### Standard PGN Clocks
- The standard chess PGN specification (`chessops/pgn`) requires `{[%clk H:MM:SS]}`.
- Omission of the hour digit (e.g. `[%clk 54:50]`) caused `chessops` parser to fail recognizing the clock tag, causing raw text `[%clk 54:50]` to leak into user-facing move comments.
- **Normalization**:
  - `formatPgnClock` always produces `H:MM:SS` (e.g. `0:54:50`).
  - `pgn-viewer/pgn.ts` normalizes any incoming `[%clk MM:SS]` to `[%clk 0:MM:SS]` and strips any stray clock tags from comment text.

---

## 7. Deterministic Game Matching in `updatePGN` & Race-Free Board State Updates

### The Problem: Multi-Board Race Conditions & Dropped Moves
In tournament rounds with multiple active games (e.g. 6 simultaneous boards in Round 3):
1. **Global Flag Overwrite**: Previously, `TournamentsContext` maintained a single shared `curGameUpdated` boolean. If Board 2 (Oparin vs Niemann) made a move seconds after Board 0 (Mishra vs Caruana), `updateGamesPGN` evaluated `gamesPGN[0] !== newPGN[0]` as `false`, immediately resetting `curGameUpdated` to `false`. When `PgnViewer` for Board 0 rendered, it saw `curGameUpdated === false` and exited early, dropping the live move until page reload.
2. **Stale Closures in High-Frequency Streams**: `updateGamesPGN` closed over `gamesPGN` state. When chunks arrived within milliseconds of each other, state updates batched against stale snapshots.

### The Solution: Per-Board PGN Tracking & Functional Updates
1. **Per-Board PGN Tracking (`PgnViewer.tsx`)**:
   - Each `PgnViewer` maintains an internal `prevPgnRef` tracking its own board's PGN (`gamesPGN[gameIndex]`).
   - If `currentPgn === prevPgnRef.current`, it safely skips re-rendering.
   - When a move arrives on this specific board, `currentPgn !== prevPgnRef.current` triggers an immediate board rebuild and live move announcement, completely immune to updates arriving on any other board.
2. **Functional State Updates (`TournamentsContext.tsx`)**:
   - `updateGamesPGN` uses `setGamesPGN((prev) => updatePGN(prev, update))` to guarantee atomic state progression without stale closures or dropped packets.
3. **Semantic Game Identity (`utils/parsePGN.ts`)**:
   - Identifies games via `[Board "N"]` and normalized player pairs (`b<N>:<white>_vs_<black>`).
   - Updates games **in-place** at their exact original array index, preserving deterministic board ordering (Index 0 is Board 1, Index 1 is Board 2, etc.).

---

## 8. Caching & Memory Architecture

- **Next.js `unstable_cache` 2MB Limit**:
  - Next.js limits individual cached objects to 2MB. The full combined broadcast dataset exceeds 8.6MB.
  - To eliminate `items over 2MB can not be cached` errors, `lib/broadcastsCache.ts` uses an in-memory cache with a 10-minute TTL and automatic tag revalidation.
- **Client & Server Status Derivation**:
  - Listing payloads omit deep round arrays for speed.
  - `deriveClientStatus` and `deriveBroadcastStatus` calculate `live`, `upcoming`, or `finished` states using the event date range (`startsAt <= now && endsAt > now`) when `rounds` are unhydrated.

---

## 9. API Endpoints

- `GET /api/broadcasts`: Returns merged and deduplicated broadcasts across Lichess and Chess.com.
- `GET /api/broadcasts/[id]`: Returns detailed tournament information including all hydrated rounds with active live flags.
- `GET /api/broadcasts/round/[...slug]`: Returns full multi-game PGN sorted deterministically by board number.
- `GET /api/broadcasts/stream/[...slug]`: Provides a real-time HTTP stream powered by the persistent WebSocket subscription engine (`X-Accel-Buffering: no`).

---

## 10. Verification & Tests

The test suite covers:
- `lib/__tests__/chesscom.test.ts`: Live, upcoming, and past event search, room hydration, PGN generation with `{[%clk]}`, WebSocket connectivity, accurate round start time derivation, dummy creation timestamp sanitization, and strict live status verification.
- `lib/__tests__/deduplicateBroadcasts.test.ts`: Title normalization, section separation, date-window validation, and false-positive avoidance.
- `lib/__tests__/parsePGN.test.ts`: Multi-game in-place updates, board order preservation, and patch isolation.
- `lib/__tests__/live.test.ts`: End-to-end integration test against production endpoints.
- `pgn-viewer/pgn.test.ts`: Clock comments parsing, normalization, and mainline path construction.

Run tests:
```bash
npm test
npm run typecheck
```

---

## 11. Engine.IO v4 Heartbeat Protocol & Live Streaming Resilience

### The Root Cause: Why Moves Stopped Arriving After Waiting
During long games with prolonged think times (e.g. Mishra vs Caruana in Round 3), users observed that moves arriving immediately after a page reload were displayed, but if the position remained unchanged for >45 seconds, no subsequent moves arrived until another manual refresh:

1. **Engine.IO v4 Protocol Violation**:
   - The ChessBomb pubsub WebSocket (`wss://nxt.chessbomb.com/pubsub/public/?EIO=4&transport=websocket`) uses **Engine.IO protocol version 4**.
   - In Engine.IO v4, the **server** periodically emits ping packet `"2"` (every 25 seconds: `pingInterval: 25000`, `pingTimeout: 20000`).
   - The client **MUST** respond with pong packet `"3"`.
   - Previously, the streaming route sent client pings but never responded to incoming `"2"` packets from the server.
   - Because no `"3"` pong was received within the 20-second timeout window, the server terminated the WebSocket with close code 1005 at exactly 45 seconds of waiting.
   - Any move played after 45 seconds of waiting was silently lost.

2. **The Resilience Architecture**:
   - **Immediate Pong Response**: On receiving `"2"`, `route.ts` immediately transmits `"3"`, maintaining the connection indefinitely across hours of game waiting.
   - **Automatic WebSocket Reconnection**: If the socket closes or encounters network instability, `connectWs()` automatically reconnects within 1.5 seconds and re-subscribes to the room and all game channels.
   - **Periodic Fallback Polling Backstop**: A parallel 15-second background poller checks `fetchGameMovesViaSocket` to ensure zero dropped moves even during network partition recovery.
   - **Client-Side Stream Reconnection**: In `components/hooks/useStream.tsx`, the HTTP fetch reader is enclosed in an auto-reconnect retry loop that re-establishes the chunked stream if the browser connection ever drops.
   - **Clean Scoping & Cancellation**: `isClosed` and `reconnectTimeout` are tracked at the stream lifecycle scope so stream cancellations cleanly shut down background sockets without spawning orphan reconnect loops.

---

## 12. Background Tab Throttling & Visibility Re-Sync

### The Problem: Switching Tabs and Returning to Stale Positions
When users switch from NV Chess to another tab (such as Chess.com) and return after a move is played:
1. **HTTP Stream Idle Stall in Background Tabs**:
   - Modern browsers (Chrome, Safari) aggressively throttle background tabs, suspending microtasks and deprioritizing network reads.
   - Without keepalive traffic between moves, the underlying TCP connection can become dormant or half-closed by intermediate proxies.
   - The browser's `reader.read()` promise hangs indefinitely, failing to detect when new moves are transmitted.
2. **Missing Visibility Handlers**:
   - NV Chess lacked a `visibilitychange` listener to refresh board state when the user returned to the tab.

### The Solution
1. **Server-Side HTTP Keepalive Pulses (`route.ts`)**:
   - Sends a lightweight newline pair (`\n\n`) every 15 seconds over the chunked stream.
   - Prevents proxies and browsers from declaring the TCP connection idle while players spend minutes thinking.
   - `components/Stream.tsx` ignores whitespace-only chunks (`if (!update.trim()) return;`), preventing spurious re-renders.
2. **Tab Visibility Re-Sync (`components/hooks/useStream.tsx`)**:
   - Tracks `hiddenTime` when `document.visibilityState === "hidden"`.
   - When the user returns (`document.visibilityState === "visible"`), if the tab was backgrounded for ≥2 seconds (or if >15s elapsed since the last chunk), the current reader is immediately aborted.
   - The stream loop starts an instant fresh `fetch()`, retrieving the latest up-to-the-second multi-game PGN within ~200ms and re-rendering the board without requiring a page reload.
3. **Stream Watchdog Timer**:
   - A 10-second interval monitors chunk timestamps. If no data or keepalive arrives for >35 seconds, the connection is assumed dead and automatically reconnected.

