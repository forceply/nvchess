## Why

The migration alpha is functional but the root layout awaits database/provider data, the browser refetches the list, instance-local caching is not authoritative, and live PGN patches can be malformed or misidentified. Keep the present Neon/Postgres and Next.js/Vercel stack unless measured evidence warrants a change.

## What Changes

Implement a single provider-adapter and live-round service, bounded CDN and persisted snapshots, correct token-aware incremental PGN ingestion and stable provider identities, authenticated/cache-aware refreshes, and deterministic outage recovery. Keep production unchanged; use isolated beta infrastructure.

## Capabilities

### New Capabilities

- `broadcast-data-reliability`: Implement a single provider-adapter and live-round service, bounded CDN and persisted snapshots, correct token-aware incremental PGN ingestion and stable provider identities, authenticated/cache-aware refreshes, and deterministic outage recovery. Keep production unchanged; use isolated beta infrastructure.

### Modified Capabilities

None (initial alpha migration remains separately tracked; see coordinated plan).

## Impact

Implementation is limited to beta; production main, real user, visibility, release tags and credentials remain untouched. See ../../beta-redesign-plan.md for sequencing and owner decisions.
