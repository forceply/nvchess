## Why

NVChess should be a first-class live tournament hub rather than only a board viewer; accessible official standings, pairings, schedules and a cohesive responsive design provide substantial motivation to upgrade.

## What Changes

Implement a responsive tournament hub with typed source-linked results, on-demand trustworthy cache and accessible tables. Consume the published MIT-licensed PlyResults Rust core through its generated npm WebAssembly binding on the Next.js Node server; maintain one parsing implementation shared with native consumers.

## Capabilities

### New Capabilities

- `accessible-tournament-workspace`: Implement a responsive tournament hub with typed source-linked results, on-demand trustworthy cache and accessible tables. Consume the published MIT-licensed PlyResults Rust core through its generated npm WebAssembly binding on the Next.js Node server; maintain one parsing implementation shared with native consumers.

### Modified Capabilities

None (initial alpha migration remains separately tracked; see coordinated plan).

## Impact

Implementation is limited to beta; production main, real user, visibility, release tags and credentials remain untouched. See ../../beta-redesign-plan.md for sequencing and owner decisions.

## Scope boundary

The navigation is broadcast-first (Live, Upcoming, Archive), with analysis integrated into game selection rather than a separate Analyze destination. See [ADR 001](../../adr/001-broadcast-first-product-boundary.md).
