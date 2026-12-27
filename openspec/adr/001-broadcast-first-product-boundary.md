# ADR 001 — NVChess is a broadcast-first application

- Status: Accepted
- Date: 2026-12-27

## Context

NVChess exists to make live and historic chess tournament broadcasts exceptionally accessible, especially for blind and low-vision spectators. The ability to replay, explore variations and evaluate a broadcast game is central to that mission, not a reason to duplicate a general chess workstation.

## Decision

- Product scope is discovery and following of live, upcoming and archived broadcasts; accessible tournament results, pairings, player/team navigation, game replay, clocks and game-context analysis. The beta navigation contains Live, Upcoming and Archive. The same workspace serves live and completed broadcast games. No separate Analyze or Playground destination, arbitrary PGN/FEN analysis workspace, database manager, repertoire editor, training or engine-workstation features.
- Official games remain provider-owned, read-only main lines before and after completion. Personal analysis is an isolated overlay linked to a broadcast game. Exploration, personal branch editing, engine evaluation and official/personal export support this workflow without altering the official game. Provider corrections preserve detached personal work and clearly distinguish it from the official line.
- New live moves advance the board only in explicit following-live state. Reviewing history, exploring a personal branch or previewing an engine line preserves the viewed position, tree, selection and focus. Return to Live restores the latest verified official position; no automatic snap to live merely because a displayed position equals the latest board.
- Future opt-in accounts, followed players/events, favorites, bookmarked broadcasts, saved game-linked analysis and notifications may be considered through separate changes if they improve broadcast discovery or retention. They must not be necessary to watch public broadcasts, and require separate privacy and accessibility decisions.
- A future general-purpose browser chess workstation, if pursued, belongs under the BlindBase brand, not NVChess. Shared ForcePly primitives can be reused without coupling the applications or transferring private code.

## Consequences

The legacy `/analyze` route remains as-is in the existing production application until an explicitly accepted release; the redesigned beta removes the standalone workflow and provides a clear accessible navigation path to broadcasts for legacy deep links. Existing broadcast-game analysis and export remain first-class. Product expansion requires an explicit superseding ADR, not incremental scope drift in implementation tasks. The coordinated beta plan and its OpenSpec requirements operationalize this decision.
