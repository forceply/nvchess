# Resilient Live Data (Lichess Fallbacks)

## Purpose

Live moves and the tournament list must keep working when Neon/Postgres or
Vercel functions are degraded (e.g. quota exceeded). This document tracks the
three fallback layers plus the board robustness fixes that came with them.
See also `caching-architecture.md` for the normal refresh flow.

## 1. Live Move Streaming Without Neon

The game-page stream is client-direct (`Stream` fetches
`lichess.org/api/stream/broadcast/round/<id>.pgn` via `useStream`) and never
touches Vercel lambdas. Two bugs still gated it on Neon-backed metadata:

- `checkStreaming()` returned false for empty `rounds`, and `fetchRoundGames`
  evaluated it against stale state right after `selectTournament` (React state
  hadn't updated), so deep-linked rounds never streamed on first load.
- `useStream` published `value.buffer` — the pooled `ArrayBuffer`, larger
  than the chunk — corrupting PGN patches.

Fixes (`context/TournamentsContext.tsx`, `components/hooks/useStream.tsx`):

- `selectTournament` returns the fresh tour (plus a client-side direct-Lichess
  fallback when `/api/broadcasts/[id]` 404s/503s) so the streaming decision
  uses fresh rounds, not stale state.
- Streaming is `isOngoing || PGN contains [Result "*"]` — unfinished games in
  the fetched PGN enable the stream even with empty rounds metadata.
  Same-round re-entry re-evaluates streaming from the cached PGN.
- Stream chunks are sliced to the exact byte range
  (`buffer.slice(byteOffset, byteOffset + byteLength)`).

## 2. Tournament List Without Neon

Symptoms fixed: home showed a frozen tiny list (4 tournaments) while upstream
had ~30 live. Causes: `getCachedBroadcasts()` cached indefinitely until a
DB-backed `revalidateTag` that could never fire, and the client
early-returned on any non-empty SSR snapshot.

Fixes:

- `lib/broadcastsCache.ts`: cache key bumped to `broadcasts-all-v2` (busts
  poisoned entries) plus `revalidate: 600` backstop — SSR can't freeze longer
  than 10 minutes even with a dead DB. Tag revalidation on real change is
  unchanged.
- `context/TournamentsContext.tsx` `fetchTournaments`: a non-empty list is
  validated against `/api/broadcasts/meta` — `total > 0` (DB healthy) keeps
  the old no-fetch path; otherwise it refetches `/api/broadcasts`, whose
  server side already falls back to direct Lichess
  (`fetchLichessBroadcastsDirectly`), replacing the stale list. The client
  direct-Lichess fallback remains as last resort.

## 3. Board Announcer Robustness

`nvBoard.updateStatus()` crashed with `Cannot set properties of null` when
`#sr-status` wasn't in the document. Root cause: every `start()` in
`pgn-viewer/main.ts` leaked a permanent document keydown listener driving a
dead controller after rebuild/unmount (rebuilds happen on every stream
patch), so stray `[`/`]`/arrow keys redrew detached boards app-wide.

Fixes:

- `pgn-viewer/nvboard.ts`: `updateStatus` returns false when `#sr-status` is
  absent instead of throwing; same guard for `rotate` (`#nvboard`) and
  `focusOnStatus`.
- `pgn-viewer/main.ts`: the key handler is named/removable; `start()`
  returns a handle with `destroy()`.
- `components/PgnViewer.tsx`: destroys the previous board's handler before
  replacing its DOM, plus an unmount-only cleanup. Early-return paths (no
  rebuild) intentionally keep the live handler.

## 4. Test Failure Fix

`pgn-viewer/pgn.test.ts` imported `@jest/globals`, which was never installed,
failing `tsc --noEmit`. Added `@jest/globals` to `devDependencies`
(`package.json`/`package-lock.json`); typecheck is clean.

## Files Involved

- `context/TournamentsContext.tsx`
- `components/hooks/useStream.tsx`
- `components/Stream.tsx`
- `lib/broadcastsCache.ts`
- `lib/broadcasts.ts` (DB-failure Lichess fallbacks, unchanged behavior)
- `app/Footer.tsx` (meta-driven refresh entrypoint, unchanged)
- `pgn-viewer/nvboard.ts`, `pgn-viewer/main.ts`
- `components/PgnViewer.tsx`
- `pgn-viewer/pgn.test.ts`, `package.json`
