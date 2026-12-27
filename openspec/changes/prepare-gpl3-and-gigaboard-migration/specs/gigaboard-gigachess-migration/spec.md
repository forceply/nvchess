## ADDED Requirements

### Requirement: Replace legacy board and rules dependencies with MIT GigaBoard and GigaChess
The viewer and engine analysis stack SHALL migrate from vendored GPL `pgn-viewer/`, `chessground`, `chessops`, `snabbdom`, and `chess.js` to ForcePly's MIT-licensed `gigaboard` and `gigachess` packages, paired with a clean MIT-compatible PGN/clock/comment/variation parser. The application as a whole SHALL remain licensed under `GPL-3.0-or-later` (retaining GPL Stockfish WASM), and zero GPL-derived code from `pgn-viewer/` SHALL be copied back into MIT `gigaboard` or `gigachess`.

#### Scenario: Legacy viewer and chess.js dependencies removed cleanly
- **WHEN** Phase 2 migration is complete and `package.json` and source imports are inspected
- **THEN** `chessground`, `chessops`, `snabbdom`, `chess.js`, and vendored `pgn-viewer/` are no longer imported or bundled, `gigaboard` and `gigachess` power board rendering, move replay, and Stockfish PV-to-SAN conversion, and `npm run typecheck`, `npm test`, and `npm run build` pass cleanly.

### Requirement: Zero regression in keyboard shortcuts
Every existing keyboard shortcut MUST continue to function identically after migration, with zero hijacking or silent behavior changes:
- Global board navigation: `ArrowUp` and `[` step to previous move; `ArrowDown` and `]` step to next move; `Backspace` jumps to initial position (`first`); `Dead` jumps to latest move (`last`); `Shift` focuses `#sr-status`.
- Viewer-scoped navigation (suppressed inside text inputs/textareas and when modifier keys are held): `ArrowLeft` steps to previous move; `ArrowRight` steps to next move; `f` flips board orientation.
- Engine analysis controls: `Ctrl+Shift+A` toggles Stockfish analysis with polite status announcement; `Ctrl+Shift+E` focuses evaluation; `Ctrl+Shift+L` focuses the first analysis PV line.
- Unmounting or rebuilding the viewer SHALL remove all document/window keyboard listeners so no dead handler ever fires after navigation.

#### Scenario: All keyboard shortcuts verified identically
- **WHEN** a user navigates a live game or `/analyze` PGN using `ArrowUp`, `ArrowDown`, `[`, `]`, `ArrowLeft`, `ArrowRight`, `Backspace`, `Dead`, `Shift`, `f`, `Ctrl+Shift+A`, `Ctrl+Shift+E`, or `Ctrl+Shift+L`
- **THEN** every shortcut performs the exact same state transition and focus movement as before migration, with zero duplicate triggers or leaked listeners after leaving the game page.

### Requirement: Zero regression in mouse, wheel, and touch gestures
All existing pointer, wheel, and touch interactions MUST remain intact:
- Navigation controls (`first`, `prev`, `next`, `last`) SHALL support press-and-hold auto-repeat on both `touchstart` and `mousedown` (accelerating repeat stopped cleanly on `touchend`/`mouseup`) as well as standard click/keyboard activation.
- Non-touch mouse wheel scrolling over the board SHALL step forward/backward via stepwise scroll threshold without stealing focus.
- Clicking or tapping a move in the move list SHALL jump directly to that move/variation and scroll the active move into view.

#### Scenario: Touch repeat, wheel stepping, and move-list selection preserved
- **WHEN** a user holds a navigation button via mouse or touch, scrolls the mouse wheel over the board on desktop, or selects a move in the move list
- **THEN** move stepping, auto-repeat cancellation, and move-list scrolling behave identically to the pre-migration viewer.

### Requirement: Zero regression in screen-reader DOM structure and spoken announcements
The migrated viewer MUST preserve the exact screen-reader experience relied upon by the active blind user with zero double announcements:
- `#sr-status` (`role="status"`, `aria-live="polite"`, `tabindex="0"`, `sr-only`) SHALL remain the sole authoritative move-speech live region; any built-in `gigaboard` LiveRegion speech SHALL be suppressed or prevented from double-speaking.
- Short announcement mode (default) SHALL preserve exact formatting: castling spoken as `0-0` / `0-0-0`, White moves prefixed with `<moveNumber>. <san>`, Black moves spoken as `<san>`, final move appending `<gameResult>` when not `*`, and ply `0` announcing `"Initial position"`.
- Verbose/comment mode (including `/analyze` where comments are enabled) SHALL preserve piece names, phonetic file names (`Anna`..`Hektor`), capture/promotion/check/mate phrasing, move comments, and result suffix.
- `#nvboard-desc` (`Board Description`, `White Pieces`, `Black Pieces` ordered `k, q, r, b, n, p`) and orientation-aware `#nvboard-nav` square descriptions SHALL remain accurate on every ply change and board flip (`f` or Flip menu button).
- Player rows (`"{white|black} player: {title}, {name}, {rating}, {team}"`) and clocks (`aria-description="{white|black} time"`) SHALL remain tab-stoppable with identical spoken labels and clock formatting (`H:MM:SS` or `MM:SS`), including normalized `[%clk MM:SS]` Chess.com clock tags.
- Opening a live game (`online=true`) SHALL focus `#sr-status` automatically as before; leaving a game via browser Back SHALL preserve focus restoration in `GamesList` and `MatchesList`.

#### Scenario: Screen-reader announcements and DOM semantics match baseline 1:1
- **WHEN** a blind user opens a live Lichess or Chess.com broadcast game, steps through moves, flips the board, inspects player/clock labels, enables Stockfish analysis, or loads a local PGN on `/analyze`
- **THEN** `#sr-status` speaks once per move with identical phrasing, `#nvboard-desc` and `#nvboard-nav` reflect the exact position and orientation, no double announcements occur from `gigaboard`, and Back navigation restores focus to the prior board or team match row.

### Requirement: Live-stream update and Stockfish PV-to-SAN parity
During live tournament broadcasts, incoming PGN stream updates SHALL preserve the user's current board orientation and selected ply (auto-advancing and announcing only when the user is already at the latest ply), and SHALL skip redundant board rebuilds when the game's PGN has not changed. Stockfish analysis (`hooks/useStockfish.ts`) using `gigachess` SHALL produce identical White-perspective centipawn/mate signs and numbered SAN PV strings (`1. e4 e5`, `1... c5`) across all 3 MultiPV lines.

#### Scenario: Live stream and Stockfish analysis parity verified
- **WHEN** a new move arrives over a live stream while the user is viewing an earlier ply versus the latest ply, or when Stockfish evaluates a White-to-move and Black-to-move position
- **THEN** earlier-ply inspection is not interrupted, latest-ply following advances and announces the new move once, and Stockfish scores and SAN PV lines match pre-migration output exactly.

### Requirement: Mandatory pre-cutover verification gate for blind-user safety
Phase 2 SHALL NOT be merged to `main` or deployed to production until:
1. Automated parity tests pass across keyboard shortcuts, touch/wheel gestures, `#sr-status` / `#nvboard-desc` / `#nvboard-nav` output, `[%clk]` normalization, live-stream updates, and Stockfish PV-to-SAN conversion.
2. Manual end-to-end verification is completed on a staging/preview deployment with NVDA and VoiceOver covering tournament selection, team matches, live move streaming, board flip, Back-navigation focus restoration, and `/analyze` PGN upload + Stockfish.
3. The owner explicitly approves production cutover, with an immediate rollback commit/deployment path verified.

#### Scenario: Cutover blocked until automated and real screen-reader gates pass
- **WHEN** any automated parity test or real NVDA/VoiceOver check fails on the migrated viewer
- **THEN** production cutover is blocked until the discrepancy is fixed and re-verified, protecting the live site for the active blind user.
