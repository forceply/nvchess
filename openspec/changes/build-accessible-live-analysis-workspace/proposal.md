## Why

The alpha uses a read-only aria-hidden visual board plus a separate legacy navigation layer. The owner chose a single modern accessible interaction model, not a Classic compatibility preset, for the separate beta.

## What Changes

Implement one interactive GigaBoard/GigaChess workspace, immutable live and separate personal variations, accessible notation and engine, and modern context-sensitive shortcuts. Preserve core functionality and concise speech, intentionally replace legacy shortcut semantics (beta only).

## Capabilities

### New Capabilities

- `accessible-broadcast-workspace`: Implement one interactive GigaBoard/GigaChess workspace, immutable live and separate personal variations, accessible notation and engine, and modern context-sensitive shortcuts. Preserve core functionality and concise speech, intentionally replace legacy shortcut semantics (beta only).

### Modified Capabilities

None (initial alpha migration remains separately tracked; see coordinated plan).

## Impact

Implementation is limited to beta; production main, real user, visibility, release tags and credentials remain untouched. See ../../beta-redesign-plan.md for sequencing and owner decisions.

## Product boundary

The workspace is entered through a live or archived broadcast game, using the same components and underlying state contract in both cases. There is no independent Analyze page or arbitrary local PGN/FEN analysis workspace in this beta. See [ADR 001](../../adr/001-broadcast-first-product-boundary.md).
