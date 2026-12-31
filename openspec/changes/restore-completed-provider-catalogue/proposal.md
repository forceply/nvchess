# Restore completed provider catalogue

## Why
The protected beta showed no current Chess.com live events after the FIDE rapid/blitz event ended, which is correct. However the cached list discarded every completed item and the successful database archive returned only Lichess. Real available Chess.com completed sections disappeared rather than appearing in the Archive.

## What Changes
Keep exact live/upcoming/finished statuses, retain provider-specific IDs, add recent available Chess.com history to the global archive search/count/order/paging, and surface honest partial/stale/unavailable coverage. No database migration or provider endpoint expansion.
