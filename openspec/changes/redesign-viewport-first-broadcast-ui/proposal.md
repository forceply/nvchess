## Why
The protected beta owner found the game page's narrow centered layout, overflowing controls, repeated black move prefixes, variable-height live engine panel and inconsistent discovery pages unsuitable for visually impaired users. Build a coherent broadcast-first application with maximal usable viewport, large type and targets, stable widget areas and reliable replay focus.

## What changes
- One shared high-contrast responsive shell for Live, Upcoming, Archive, tournament, round, team match, game and settings/about.
- Desktop game viewport: maximally sized square board, visible players/clocks/replay toolbar, independently scrollable notation and fixed analysis panel; engine enable/depth/PV changes cannot move board or toolbar. Mobile: full-width board and explicit Moves/Analysis panels; meaningful document scrolling, large touch controls.
- Paired structured move number/White/Black rows, clear comments and expandable official/personal/detached variations; selected/current move remains visible and no repeated visual black prefix. Preserve immutable source and personal tree semantics.
- Replay arrows work on direct load without clicking, Escape/Backspace restore replay outside ordinary text editing and explicit board/notation/engine contexts keep their intended arrows.
- Actual populated route/engine/native browser visual and keyboard QA, exact protected beta only; no production release or physical AT claim.
