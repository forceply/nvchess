# Admit genuine FIDE identities and restrict experimental ranking scope

## Why
A public knockout broadcast with all player FIDE IDs and no account usernames was rejected by NVChess. Its game totals cannot establish official knockout placements.

## What changes
- Admit genuine FIDE identities through the published PlyResults native API; do not infer usernames from names or internal numerical player IDs.
- Retain provider observations for native identity resolution and reject contradictory side/event references.
- Expose native participants, pairings and schedule from admitted observations. Publish provisional standings only for explicit Swiss or round-robin formats; never substitute game-point totals for knockout placement.
- Preserve explicit official Chess-results source precedence and existing network/cache behavior.
- Qualify the actual observed room privately and a minimized public regression fixture.

## Impact
Server-side adapter only. No new provider endpoints, data transport, dependency version, ranking algorithm or UI contract.
