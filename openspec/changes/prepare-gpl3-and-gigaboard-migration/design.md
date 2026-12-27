## Context

NVChess (`nvchess-next`, Next.js 16 / React 18 / TypeScript) is ForcePly's only live, publicly shipped end-user chess application. It serves live Lichess and Chess.com tournament broadcasts, team matches, and local PGN/Stockfish analysis for blind and low-vision users. Currently, one highly dedicated blind user actively relies on `nvchess.com` daily; breaking keyboard shortcuts, touch/mouse gestures, focus restoration, or screen-reader speech cadence is strictly unacceptable.

At the same time:
- The live bundle currently includes vendored GPL-3.0-or-later `@lichess-org/pgn-viewer` code (`pgn-viewer/`), GPL `chessground` (`^8.3.10`), GPL `chessops` (`^0.12.7`), `snabbdom`, `chess.js` (in `hooks/useStockfish.ts`), and GPL `stockfish` (`^17.1.0` + `public/stockfish/*`), while the GitHub repository is still private.
- ForcePly maintains MIT-licensed `gigaboard` (accessible React chessboard UI) and `gigachess` (pure TypeScript, zero-WASM chess rules engine). Migrating NVChess onto `gigaboard` + `gigachess` eliminates third-party board/rules duplication and creates a real-world production showcase, while keeping NVChess itself a clean `GPL-3.0-or-later` web application (because client-side Stockfish WASM remains GPL-3.0).

## Goals / Non-Goals

### Goals
1. **Safe Public Release First (Phase 1):** Complete full secret/credential/history hygiene, upstream disclosure review, `GPL-3.0-or-later` licensing, `THIRD_PARTY_NOTICES.md`, footer source link, accurate `/about` copy, ForcePly ecosystem attribution, baseline regression test harness, and safe public CI **before** flipping repository visibility to public.
2. **Strict Zero-Regression Migration (Phase 2):** Replace `pgn-viewer/`, `chessground`, `chessops`, `snabbdom`, and `chess.js` with a clean React/TypeScript viewer backed by MIT `gigaboard` and `gigachess`, preserving 100% of current keyboard shortcuts, wheel/touch/mouse gestures, ARIA live-region speech output, DOM accessibility hooks, focus restoration, live-stream updates, and Stockfish analysis behavior.
3. **One-Way Licensing Firewall:** `nvchess` (GPL-3.0-or-later) consumes MIT `gigaboard` and `gigachess`. Any accessibility gap discovered in `gigaboard` or `gigachess` during migration is specified cleanly and implemented independently upstream—zero code is copied from GPL `pgn-viewer` into MIT libraries.

### Non-Goals
- Turning `nvchess` into a reusable npm package or library.
- Adding user accounts, server-side player-following, push notifications, or new broadcast providers.
- Visual redesigns that alter landmarks, heading hierarchy, tab order, or element focus behavior.
- Automatically flipping GitHub visibility or deploying to production without explicit owner sign-off.

## Decisions

### 1. Two-Phase Separation (Open-Source First, Board Swap Second)
- **Why:** Publishing the clean `GPL-3.0-or-later` repository immediately resolves the active GPL source-availability obligation for the live site without rushing the board rewrite or risking regressions for the active blind user. Phase 2 then runs on an isolated branch with preview verification and automated parity checks before cutover.

### 2. Lock Down the Exact Accessibility & Gesture Contract Before Touching Viewer Code
Before Phase 2 edits begin, Phase 1 records an automated baseline regression suite covering the exact verified contracts from the live codebase:
- **Global board keyboard shortcuts (`pgn-viewer/main.ts`):**
  - `ArrowUp` or `[` -> previous move (`prev`)
  - `ArrowDown` or `]` -> next move (`next`)
  - `Backspace` -> first position (`first`)
  - `Dead` -> last move (`last`)
  - `Shift` -> focus `#sr-status`
- **Board-scoped keyboard shortcuts (`pgn-viewer/events.ts`, suppressed inside inputs/textareas or with modifier keys):**
  - `ArrowLeft` -> previous move (`prev`)
  - `ArrowRight` -> next move (`next`)
  - `f` -> flip board orientation (and re-order `#nvboard-nav` squares accordingly)
- **Engine analysis shortcuts (`components/EngineAnalysis.tsx`):**
  - `Ctrl+Shift+A` -> toggle Stockfish analysis (announces `"Engine Analysis Enabled"` / `"Engine Analysis Disabled"`)
  - `Ctrl+Shift+E` -> focus evaluation region (when analyzing)
  - `Ctrl+Shift+L` -> focus first PV line (when analyzing)
- **Mouse, wheel, and touch gestures (`pgn-viewer/events.ts`, `view/main.ts`, `view/menu.ts`, `view/side.ts`):**
  - Non-touch mouse wheel stepping via `stepwiseScroll` threshold (`deltaY > 0` next, `deltaY < 0` prev, without stealing focus).
  - Press-and-hold auto-repeat (`eventRepeater`: 500ms initial delay, accelerating down to 100ms, cancelled on `mouseup`/`touchend`) on navigation buttons (`first`, `prev`, `next`, `last`) across both `touchstart` and `mousedown`.
  - Click/tap on move list entries jumps directly to that ply/variation path and scrolls `.current` into view.
  - Clicking the board container focuses the viewer cleanly without breaking screen-reader cursor mode.
- **Screen-reader DOM & announcement contracts (`pgn-viewer/nvboard.ts`, `view/player.ts`, `components/PgnViewer.tsx`):**
  - `#sr-status` (`role="status"`, `aria-live="polite"`, `tabindex="0"`, `sr-only`) remains the authoritative move announcer; receives focus on initial live game open (`cfg.online`) and on `Shift`.
  - Short announcement default (when verbose flags are off): `O-O` -> `0-0`, `O-O-O` -> `0-0-0`; white moves prefixed with `${moveNum}. ${san}`, black moves spoken as `${san}`; on final ply, appends ` ${gameResult}` when result is not `*`; on initial ply (`0`), announces `"Initial position"`.
  - Full/verbose announcement mode (when enabled, including comments on `/analyze` where `spinner={false}`): preserves explicit piece names, phonetic files (`Anna`..`Hektor`), `captures`/`to`, `castles short`/`castles long`, `promotes to`, `check`/`mate`, move comments, and result suffix.
  - `#nvboard-desc` (`sr-only` following `h2` "Board Description"): White Pieces (`h3`) and Black Pieces (`h3`), each ordered `k, q, r, b, n, p`, listing `${Piece} at ${square}`.
  - `#nvboard-nav` (`sr-only`): 64 square elements (`id="a1"`..`"h8"`) ordered by current board orientation, updated with empty square name or `"${Color} ${Piece} at ${square}"`.
  - Player strips: tab-stoppable label `"{white|black} player: {title}, {name}, {rating}, {team}"` (omitting absent fields) and tab-stoppable clocks with `aria-description="{white|black} time"`.
  - Live-stream updates: preserve current orientation and user-selected ply; auto-advance only when user is already at the latest ply; skip redundant rebuilds when PGN text is unchanged; cleanly remove all document/window key listeners on unmount or game switch.
  - List/match Back-navigation focus preservation (`GamesList`, `MatchesList`): untouched and verified.

### 3. Preventing Double Announcements & Keyboard Collisions with `gigaboard`
- `gigaboard` ships its own built-in WAI-ARIA grid, keyboard handlers, and LiveRegion move announcer.
- **Critical Design Rule:** NVChess MUST NOT produce duplicate or conflicting screen-reader announcements or hijack NVChess's existing move-stepping keys (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `[`, `]`, `Backspace`, `Dead`, `Shift`, `f`).
- In NVChess's `gigaboard` integration:
  - Configure `gigaboard` in read-only / viewer mode with built-in duplicate LiveRegion speech suppressed (or delegated exclusively to NVChess's `#sr-status` announcer) unless exact 1:1 announcement equivalence is proven.
  - Ensure `gigaboard`'s visual piece/board rendering does not trap or intercept the document-level / viewer-level move-navigation keys, while keeping `#nvboard-nav` and `#nvboard-desc` (or an equivalent tested non-visual representation verified identical for the user) intact.
  - Replace `chess.js` in `hooks/useStockfish.ts` with `gigachess` for FEN turn detection and UCI-PV-to-SAN conversion, preserving identical White-perspective score sign inversion and SAN move-number formatting (`1. e4 e5`, `1... c5`).
  - Provide a clean, MIT-compatible PGN tree + `[%clk H:MM:SS]` / `[%clk MM:SS]` clock + NAG + comment + variation parser backed by `gigachess` move validation (preserving the `[%clk MM:SS]` normalization bugfix from `pgn-viewer/pgn.ts`).

### 4. Secret Hygiene & History Remediation Policy
- Inspect the full git history across all refs (`git log --all -p` + pattern scan for `postgres://`, `postgresql://`, `neon.tech`, `VERCEL`, `SECRET`, `TOKEN`, `API_KEY`, `.env`).
- If any real credential or private operational secret ever existed in history:
  1. Rotate the exposed credential immediately (owner action).
  2. Either scrub history with `git-filter-repo` or publish the public repo from a clean squashed history (owner decision) before changing GitHub visibility.

## Risks / Trade-offs

- **Risk: Subtle screen-reader regression on NVDA/VoiceOver/JAWS (e.g., double speech, lost focus on live move update, broken `[`/`]` or `Shift` focus).**
  - *Mitigation:* Hard feature-flag / staging preview gate; automated DOM/ARIA/keyboard/gesture parity test suite comparing legacy vs. migrated viewer; mandatory manual NVDA + VoiceOver verification pass on a live broadcast and `/analyze` PGN; instant rollback path if any regression is reported by the active blind user.
- **Risk: `gigaboard` built-in ARIA grid conflicts with `#nvboard-nav` or keyboard arrow navigation.**
  - *Mitigation:* Isolate visual board rendering (`aria-hidden` on purely visual layer if `#nvboard-nav` + `#nvboard-desc` + `#sr-status` remain the authoritative AT layer, OR verify zero-conflict focus/speech in real NVDA/VoiceOver testing before retiring `#nvboard-nav`). Never let both layers speak simultaneously.
- **Risk: PGN edge cases (Chess.com `[%clk MM:SS]` clocks, custom FEN headers, variations, comments, malformed trailing PGN during live streaming).**
  - *Mitigation:* Port all existing tests (`pgn-viewer/pgn.test.ts`, `lib/__tests__/parsePGN.test.ts`, `lib/__tests__/live.test.ts`) plus add real Lichess/Chess.com broadcast fixture tests before deleting `pgn-viewer/`.
- **Risk: Public CI accidentally touching live Neon or external APIs.**
  - *Mitigation:* Public GitHub Actions workflow runs strictly offline (`npm ci`, `npm run typecheck`, `npm test`, `npm run build` with dummy/absent DB env vars, confirming build succeeds without secrets).

## Migration Plan

1. Execute Phase 1 tasks on a dedicated branch; run local verification on an isolated development host (`typecheck`, `test`, `build`, secret scan).
2. Present Phase 1 audit report and diff to owner for explicit approval before flipping the GitHub repository to public and enabling GitHub Actions CI.
3. Execute Phase 2 migration behind a clean isolated branch (and preview deployment); verify all automated parity tests pass and run real NVDA + VoiceOver acceptance tests on live broadcasts, team matches, and `/analyze`.
4. Confirm with owner (and ideally the active blind user on preview URL) before merging to `main` and deploying to production; keep immediate revert commit/deployment rollback ready.
