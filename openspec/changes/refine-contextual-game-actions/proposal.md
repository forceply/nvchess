# Contextual game actions, reliable clocks and keyboard access

## Why
The game viewer presents redundant move-input and settings controls, the general Settings lacks predictable return, and controlled FENs snap. Users need compact orientation-aware clocks that convey actual provider information, not assumed time or simulated countdown.

## What changes
- Keep five replay controls, remove separate move-entry dialog, retain global SAN/UCI and board interaction. Cmd/Ctrl+B focuses the grid; Escape/Backspace resume replay.
- Left game header Download icon opens a compact accessible nonmodal anchored menu for Copy FEN, Download FEN, official PGN and official + personal PGN. A shared Sound icon and conditional Return to Live appear in the right header. The general Settings gear always opens Settings. Existing global keyboard help describes shortcuts.
- Show original provider source with two icons in one accessible link rather than verbose text.
- Use explicitly reported PGN clock samples and qualified Chess.com room snapshot sidecars, never fabricate starting time, elapsed time or running clock. Show aligned right-hand clocks containing only numeric time/em dash; full status stays available through accessible names, tooltips and on-demand announcements.
- Smooth verified adjacent controlled FEN changes at 150 ms; nonadjacent or rapid changes snap, system reduced motion honored.
- Use the existing single persisted sound preference; give Settings safe Back navigation and bounded same-tab workspace restoration.

## Impact
New capability nvchess-contextual-game-actions; no database schema change, no official PGN mutation, no extra provider requests, no publication.
