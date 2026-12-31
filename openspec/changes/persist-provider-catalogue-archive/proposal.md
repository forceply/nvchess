# Persist source-correct provider catalogue archive

## Why
Neon beta currently contains 3,559 Lichess catalogue entries (3,443 finished, 66 stored live, 50 stored upcoming), zero Chess.com. The normal Archive route should read durable stored metadata, not depend on an external provider responding. The existing daily authorized refresh only ingests Lichess; the recent Chess.com read-through is a temporary bridge, not durable archive completeness.

## What Changes
- Extend the existing authorized refresh workflow to persist independently observed provider-scoped Chess.com catalogue identities, with validated status/date and provenance, without requiring a new table or migration.
- Admit verified room/single-event records only; don't persist a failed multi-room index fallback as a real room, stale copies, invalid dates or unknown IDs. Preserve existing Lichess records.
- Maintain separate provider observation state using the existing keyed refresh-state table. A temporary outage or partial response never erases last-good archive records or claims complete coverage.
- Reconcile elapsed known event windows conservatively and keep archive search/count/order/page entirely database-owned; no remote calls on normal archive reads.
- Initial backfill is bounded to actual currently available existing provider catalogues, not a claim of full Chess.com history. Retain metadata/round references; full offline game/PGN retention is a separate explicitly reviewed capability.

## Impact
Existing public beta only; no production change, new cron schedule, new paid resource or destructive migration. No live write or deployment is authorized by this draft. Current hybrid archive remains until owner-approved backfill demonstrates durable coverage.
