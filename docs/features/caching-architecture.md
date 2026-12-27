# Caching and Refresh Architecture

## Purpose

This document tracks how NV Chess refreshes tournament data, how Next.js caching behaves, and how bot traffic is prevented from causing unnecessary Vercel usage.

## High-Level Flow

1. NV Chess takes a transaction-scoped Neon lock and fetches the official Lichess feed.
2. Repeated Lichess IDs are collapsed before the upsert. The database primary key stays the identity across status changes.
3. Every successful refresh recalculates stored live and upcoming statuses, even when the feed is unchanged. Historical rows missing a completion date are also checked.
4. The refresh logs distinct IDs with matching titles, nearby start dates, and conflicting statuses for review.
5. Broadcast changes and refresh metadata commit together. Only rows with new payloads, dates, or statuses are updated. The check timestamp advances on every successful refresh.

## Data Sources and Storage

### Lichess upstream

- Broadcast list source: `https://lichess.org/api/broadcast?nb=<limit>`
- Round PGN source: `https://lichess.org/api/broadcast/round/<round_id>.pgn`

### Local database tables

- `broadcasts`
  - stores the current tournament payloads used by the app
  - keeps derived status values like `live`, `upcoming`, and `finished` derived dynamically from round start times and recent `ongoing` flags
  - leverages B-tree indexes `(status, starts_at)` and `(status, ends_at DESC)` for high-performance status querying
  - archives completed events using the reported finish time where available and the last scheduled round as a fallback
  - expires round `ongoing` flags after 24 hours while keeping events with future rounds live
- `broadcast_refresh_state`
  - stores the latest refresh metadata
  - fields:
    - `key`
    - `dataset_hash`
    - `last_checked_at`
    - `last_changed_at`

## Cache Layers

### Database cache and Direct Fallback

The Postgres `broadcasts` table acts as a fast local cache of Lichess broadcast data. If the Postgres database connection fails, is unreachable, or exceeds quota (Postgres error `53000`), NV Chess automatically falls back to fetching broadcast data directly from the Lichess API (`https://lichess.org/api/broadcast?nb=100`).

`RootLayout` wraps initial tournament data loading in a `try...catch` block to ensure SSR page renders never crash, even during database outages or quota limits.

### Next.js server cache

`getCachedBroadcasts()` keeps the current broadcast list in memory for 90 seconds. The browser reloads the current list on mount, and the archive API paginates finished Lichess tournaments from Neon. Direct Lichess and Chess.com feeds remain available when a database read fails.

### Client refresh behavior

The footer fetches `/api/broadcasts/meta` to inspect freshness metadata.

- If the last check is older than the configured interval, the client calls `POST /api/broadcasts/refresh`.
- This is still automatic after one hour, but now it is cheap when nothing changed upstream.

## Refresh Triggers

### Automatic stale refresh

- Triggered by a normal browser visit through the footer logic
- Uses `last_checked_at`, not `last_changed_at`
- This prevents repeated checks during the same freshness window

### Manual refresh

- Triggered by the footer refresh button
- Calls `POST /api/broadcasts/refresh?force=1`

### Cron refresh

- Triggered by the single Vercel cron job
- Calls `/api/cron/refresh-broadcasts` daily at 07:00 UTC with the Vercel cron authorization header
- Reuses the same smart refresh logic

## API Behavior

### `GET /api/broadcasts`

- read-only
- never triggers refresh
- serves data already stored in Postgres

### `GET /api/broadcasts/meta`

- returns metadata used for freshness checks
- includes:
  - `lastUpdated`
  - `lastCheckedAt`
  - `datasetHash`
  - `total`

### `POST /api/broadcasts/refresh`

- the single refresh entrypoint for UI and manual refreshes
- returns one of:
  - `updated`
  - `unchanged`
  - `fresh` / skipped
  - `locked`
  - `error`

### `GET /api/cron/refresh-broadcasts`

- authorized cron-only refresh entrypoint
- reuses the same refresh logic as the normal refresh route

## Refresh metadata

The dataset hash records the last successful upstream snapshot. It can stay the same when an event changes status as time passes. Status-only changes advance `last_changed_at` and invalidate the in-process broadcast cache just like payload changes.

## Bot Mitigation Strategy

### Crawl policy

`robots.txt` allows only:

- `/`
- `/about`

It disallows expensive or low-value crawler targets:

- `/api/`
- `/live/`
- `/archive`
- `/future`
- `/analyze`

### No-index routes

These routes explicitly return non-indexing metadata:

- `/live/**`
- `/archive`
- `/future`
- `/analyze`

### Middleware filtering

`proxy.ts` blocks obvious bot/crawler user agents from expensive paths:

- `/api/broadcasts`
- `/api/broadcasts/*`
- `/live/*`

This reduces the chance that automated traffic can trigger stale checks or consume origin transfer on live pages.

## Vercel Free Plan Considerations

This architecture is designed to reduce two specific Vercel costs:

- `ISR Writes`
- `Fast Origin Transfer`

Key design choices for the free plan:

- keep only one cron job
- avoid refresh-on-read for `GET /api/broadcasts`
- keep auto refresh, but deduplicate it with `last_checked_at`
- only invalidate the broadcast cache when a stored broadcast changes
- prevent bots from hitting the expensive paths

## Files Involved

- `lib/refreshBroadcasts.ts`
- `lib/broadcastRefreshState.ts`
- `lib/broadcasts.ts`
- `lib/broadcastsCache.ts`
- `app/api/broadcasts/route.ts`
- `app/api/broadcasts/meta/route.ts`
- `app/api/broadcasts/refresh/route.ts`
- `app/api/cron/refresh-broadcasts/route.ts`
- `app/Footer.tsx`
- `app/layout.tsx`
- `app/robots.txt`
- `app/sitemap.ts`
- `proxy.ts`
- `db/migrations/002_add_broadcast_refresh_state.sql`

## Operational Notes

- If the database migration has not been applied yet, runtime code also creates `broadcast_refresh_state` on demand to prevent production failures during rollout.
- `lastUpdated` means the last time the tournament dataset actually changed.
- `lastCheckedAt` means the last time NV Chess checked Lichess, even if nothing changed.
- The freshness window is controlled by `BROADCAST_REFRESH_INTERVAL_MINUTES` and `NEXT_PUBLIC_BROADCAST_REFRESH_INTERVAL_MINUTES`.
