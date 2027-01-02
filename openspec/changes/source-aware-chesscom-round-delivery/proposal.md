## Why

NVChess now uses a validated stable round snapshot and one route-owned refresh loop, but Chess.com's unofficial per-game history transport currently starts an independent WebSocket for every game in a round. A timeout, unavailable transport and a verified empty starting history all collapse to the same empty array. This can lose known move history or present pairings and result-only observations as if they were complete playable games. A catalogue index is also not a round or a playable room.

## What changes

- Introduce provider-verified room/index/team/round membership and explicit source scope through the published qualified PlyResults classifier, not duplicate application inference.
- Separate source-qualified pairings, actual result-only rows, full legal game replay and unavailable/stale game histories; never manufacture rounds, teams, moves or official placements.
- Replace unbounded per-game transport with a shared bounded server admission scheduler and focused-game priority, using existing identity and freshness gates, conditional reuse, cancel/deadline and explicit failure provenance. No extra speculative upstream polling or new provider access path.
- Preserve stable best-known move history, authoritative shorter corrections and personal analysis, plus truthful live/recorded clocks and official export scope.
- Audit legacy `/round` and `/stream` paths; remove or route them through the same admission/cache contract only after actual caller/compatibility evidence. No alternate unrestricted provider request path.

## Impact

Design only. Current published PlyResults 0.3.0 stays pinned pending the exact verified 0.4 release and API/fixture qualification. No schema mutation, new direct provider requests, production deployment, notation redesign, favorites or multi-board features. Beta-only successor after independent adversarial verification and owner's review.
