# NVChess archive architecture audit — 2026-12-31

Status: read-only observation and proposed architecture; **not deployed**. The inspected Neon branch is the isolated beta, PostgreSQL 17.12. No production database, cron, or provider configuration was changed.

## Measured inventory

| Item | Observed |
|---|---:|
| Stored catalogue entries | 3,559 Lichess; 0 Chess.com |
| Stored finished / live / upcoming | 3,443 / 66 / 50 |
| Heap | 10,608,640 bytes |
| Table including TOAST | 12,894,208 bytes |
| All indexes | 696,320 bytes |
| Total broadcasts relation | 13,590,528 bytes |
| Refresh state | 65,536 bytes |
| Entire database | 45,047,808 bytes |
| Payload expanded UTF-8 | 10,817,224 bytes |
| Payload compressed storage | 4,427,973 bytes |
| Mean / p50 / p95 / max expanded payload | 3,039 / 2,953 / 4,470 / 17,542 bytes |
| Current listing SQL rows / expanded payload | 216 / 612,035 bytes |
| Stored live with elapsed ends_at | 35 |
| Stored upcoming with elapsed starts_at | 2 |
| Last recorded provider observation | 2026-12-30 07:57:21.722Z |

All 3,559 payloads have matching tour IDs/nonempty round arrays. Metadata includes 2,831 standings links, 2,375 website links, 656 players descriptions, 3,438 location values, 1,712 groups and 995 descriptions. This is a **catalogue**, not a game warehouse. Game moves/PGN are fetched from provider routes; no game PGN is stored here.

The stored primary key index is 237,568 bytes; two status/date indexes each 204,800 bytes. Observed pg_stat counts for these indexes were 665, 0 and 5 respectively. These are statistics since an unspecified reset, not evidence that an index should be dropped. Finished records are ~97% of the relation, so exact search may reasonably scan the small catalogue. No index replacement or new persistent format is justified today.

Historic distribution by event *start month* (not games, not proof of exhaustive coverage):

- 2025: Apr 1; Sep 7; Oct 3; Nov 8; Dec 5.
- 2026: Jan 36; Feb 269; Mar 317; Apr 266; May 390; Jun 314; Jul 458; Aug 243; Sep 216; Oct 302; Nov 358; Dec 315.
- 2027 scheduled: Jan 36; Feb 5; Mar 3; Jul 3; Aug 1. Three starts unknown.

Oldest known start is 25 Apr 2025, meaningful density begins Feb 2026. The archive is incomplete historically even if all stored data is intact.

## Refresh, status and query path

`vercel.json` schedules authenticated `GET /api/cron/refresh-broadcasts` at 07:00 UTC daily. The authenticated manual refresh defaults to a 60-minute throttle, unless forced by an authorized caller. `lib/refreshBroadcasts.ts` currently takes an advisory transaction lock, fetches Lichess only, upserts, reconciles, updates the single refresh key, and rolls back if the source is empty/unavailable. The observed latest success is consistent with the prior scheduled day; exact cron request/error history cannot be audited via Vercel Hobby's one-hour log retention (the connector refused the historical window). There is no evidence to label that day's job as failed. The next scheduled refresh had not occurred at this audit. The database timestamp proves a successful observation, not necessarily which trigger initiated it. Identical observations currently do not advance per-row last_seen_at when an upsert's change predicate is false. Do not use per-row last_seen alone as a provider outage marker.

Current read-time derivation correctly separates stale stored lifecycle values from date-aware view status. Do not conclude game completion solely from an elapsed event end when actual ongoing round evidence contradicts it; retain missing dates as unknown, not minted defaults. Current listing reads all non-finished rows plus 100 recent finished, full JSON payload; it then excludes finished on active screens. The current archive hybrid unnecessarily couples normal archive reads to a remote provider and active-list fetch. Existing DB query already owns combined search, exact total, global stable date/ID order, pagination, and exclusion of duplicates. Make its normal source exclusively stored metadata, and keep actual provider detail/live game fetches separate. A later measured slim-list projection can provide only catalogue fields and fetch round details lazily, as the existing selected event path already does. Do not drop group/detail/accessible route identity or make one request per list row.

## Official Lichess alternatives

Official monthly **broadcast** game exports: https://database.lichess.org/#broadcasts . At the audit: Jan 2020–Nov 2026, 83 files, 1,335,880 games total, approximately 790 MB compressed; Nov 2026 has 36,537 games and 23.1 MB compressed. December 2026 is not yet published. These exports are **CC BY-SA 4.0**, not the general Lichess game database's CC0. Published ZIP/Zstandard variants and checksums provide reproducible acquisition. Downloading or redistributing derived datasets requires explicit provenance and compliance. No eligible dump was downloaded for this audit.

The official sample PGN has Event, Round, player/rating/FIDE-ID, TimeControl, Board, Variant, ECO, Opening, study/chapter names, UTCDate/Time, BroadcastName, BroadcastURL and GameURL. BroadcastURL identifies a stable round ID; GameURL adds a stable game ID. Tournament slug/title is not a stable tournament ID and cannot be used to join or merge events. PGN is not a sufficient catalogue: no guaranteed durable tour ID, not the full location/group/official-site/standings/image/tier/status/round lifecycle metadata, missing current month and future games, no Chess.com.

Official API documentation: https://lichess.org/api#tag/Broadcasts . Immutable contract source: https://github.com/lichess-org/api/tree/96cb4b27d944fe006f2f9043a127c6af7901c4c9/doc/specs/tags/broadcasts .
- Official NDJSON feed returns active and recently finished, bounded limit 1–100. Optional live flag is active-only, not historical search.
- Top endpoint pages 1–20, active first page only, and bounded past results with page metadata. Search likewise pages 1–20 and documented study:read authentication. Neither is an entire historical index.
- Tournament metadata by stable tournament ID and round metadata by round ID can recover canonical links; documented scopes must be respected. Slugs are SEO labels, not identity. Tournament/round PGN endpoints are useful for current and historical games; the docs recommend streaming ongoing rounds. Optional contributor credentials may expose private rounds and must never be used for public backfill.
- Public calendar https://lichess.org/broadcast/calendar is useful for human source review, not an assumed stable undocumented bulk API. Published rate policy https://lichess.org/page/api-tips requests one at a time and at least a full minute pause after HTTP 429.

A **deferred future option, explicitly out of current scope**, could acquire published monthly files in a bounded offline job, verify checksums, stream only needed public PGN headers (no need to keep all games), deduplicate actual round/game IDs, resolve missing stable tour IDs through authorized documented metadata, and admit only canonical verified records. Never make N requests for N games; cache resolved round→tour identity and stop at missing credentials/rate-limit. The source licence and attribution must accompany any derived dataset. Separate observed historical source coverage from current calendar coverage. No automatic ingest of all 83 files is proposed by this change.

## Architecture choice

| Option | Assessment |
|---|---|
| Remote API only | Reject: bounded recent coverage, network/rate/auth dependency on archive search, no combined durable Chess.com history. |
| Monthly PGN archive only | Reject: games rather than full stable event metadata, current month/upcoming gap, licence and identity reconciliation work, no Chess.com. |
| Static derived index | Possible for small read-only historical snapshots but refresh/merge/search/cursor and multiple providers still need a maintained index. No measured cost benefit over existing tiny Neon. |
| Existing Neon metadata index + provider-owned games | **Recommend**: preserve current schema, true database archive independent of provider current health, stable combined search/page/identity, bounded source refresh and explicit historical coverage. |

Use one existing authenticated daily refresh, independent Lichess and Chess.com observation outcomes. Durable storage admits only actually observed/validated provider identities, distinguishes usable/partial source from failure, preserves older omitted records, advances per-provider last-observed/last-complete independently, rejects conflicting numeric identity/older observation, and leaves unchanged payload/version stable while advancing last_seen. No anonymous write-through from user GETs. Persist verified live/upcoming/finished metadata so events remain available when they disappear from recent feeds. Live/upcoming use provider freshness separate from durable archive status. A daily batch does not guarantee capture of every short event; evaluate a permitted cadence only after observed capture evidence and owner approval. Do not add a new paid service or scheduler.

Keep the current archive bridge until approved actual bounded backfill of genuine source entries demonstrates durable coverage. Then route Archive through Neon alone; external catalogue availability must not be presented as an archive error. Database failure remains a distinct honest error. Detail games/PGNs are not promised offline. This recommendation does not claim full historic coverage of either provider.

See proposed OpenSpec `persist-provider-catalogue-archive` for acceptance and rollout gates.

## Disposable query measurement

The committed [synthetic-only harness](../ci-fixtures/archive-query-audit.mjs) and [raw receipt](neon-archive-query-audit-synthetic-20261231.json) use the actual schema and 3,559 authored public-shaped rows, PostgreSQL 17 in an isolated Unix socket, 25 rotated warm Node/postgres query repetitions after three warmups per lane. Values include local query execution and Node JSON decoding; not actual Neon WAN latency or total production route latency, and not a benchmark on stored real player/event records.

| Query | Median ms | Rows | Encoded result bytes |
|---|---:|---:|---:|
| Current full list | 10.80 | 216 | 600,822 |
| Same IDs/order slim selected tour/group (no rounds) | 23.40 | 216 | 85,878 |
| Active-only slim (different contract) | 4.09 | 116 | 45,998 |
| Archive first page, existing expression | 55.41 | 30 / 3,443 total | 10,762 |
| Archive first page, page-first hydration | 4.42 | 30 / 3,443 total | 10,762 |
| Archive term page, existing expression | 20.26 | 30 / 688 total | 10,737 |
| Archive term page, page-first hydration | 9.81 | 30 / 688 total | 10,737 |

The archive candidate materializes only IDs, dates and existing ordering fields for global count/order/paging, then hydrates the 30 selected items. Entire responses match the old query on six distinct contracts (empty search, selective search, out-of-page, genuine additional namespaced item and duplicate, boundary page, missing-term). Repeated exact order digests match. First-page local median improves 12.5x, searched page 2.1x on this synthetic workload, without changing an index or schema. Retain one snapshot, stable order, exact counts, null date handling, identity and projection; do not generalize the ratio to production without measuring the actual qualified rollout. More edge tests and source-ingestion integration are required before admission.

Simply selecting fewer JSON fields reduces bytes by 85.7% for the same listing identities but is slower locally; do not adopt it as a performance improvement without network/consumer parity evidence. Removing unneeded recent finished entries from active-only listing has a different output contract and requires freshness/round/detail/retirement tests before implementation. The **page-first archive hydration** is the strongest measured narrow optimization.


## Implemented candidate, pre-cutover evidence

The candidate now uses a page-first archive query, guarded durable archive read (operator readiness marker in existing keyed metadata table), source-separated authorized refresh transactions, actual numeric provider room/event identity, bulk parameterized upsert, duplicate/conflict and older-observation guards, independent observed/complete timestamps, conservative lifecycle retirement, and no new DDL or schedule. Current live/upcoming continues using source data, never silently overridden with stored Chess.com rows. The temporary mixed archive remains until explicit marker admission after real stored coverage proof. No marker or actual DB writes have been performed in proposal qualification.

Local PostgreSQL 17 disposable integration: repeated observations, unchanged semantic time, backward observations, namespace collisions, numeric alias conflict, actual failed SQL transaction isolated from the other source, partial observation state, rollback, date/unknown retirement, DB-only pagination/search and existing archive edge query passed. A single bounded, normal public Chess.com catalogue read produced 111 display entries, 110 verified unique admitted provider identities, one excluded limited fallback. All six FIDE Rapid/Blitz sections had actual numeric room IDs and finished event status. This is a bounded observation, not complete historical coverage. No provider fixture is captured in this repo: the tests use authored data.

Initial operator backfill must be insert-only Chess.com rows under its provider lock; preserve existing Lichess rows and compare exact before/after digests. Observe existing beta branch PITR window and record recovery timestamp/LSN before cutover. Use the already authorized refresh mechanism or exact owning SQL under approved connector scope, never print credentials. Only set the readiness marker after actual verified persisted coverage (including six expected distinct FIDE identities) and preserved existing rows. After marker, normal archive reads use DB only, and DB failure returns an explicit error rather than external fallback. If later online source fails, archive retains last-good entries and per-source observation/complete timestamps. The operator can withhold readiness until proof; no historical completeness claim.

## Actual beta cutover receipt

2026-12-31 01:15Z: protected beta f044438 (qualified baec949, CI 52876284702). Operator verified 110 distinct inserted Chess.com identities (75 finished and 35 upcoming), with all 3,559 prior rows and state unchanged. The actual archive reports source Neon, total 3,518 finished tournaments, including all six FIDE sections across two pages. Current provider pages and direct Open Finals returned HTTP 200. Observed source coverage remains partial; this does not establish full historical completeness. No schema, cron, or production change. The beta PITR window was six hours at cutover; the private operational receipt digest prefix is 2cbfd7ae.
