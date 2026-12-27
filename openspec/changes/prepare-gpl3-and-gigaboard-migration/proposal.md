## Why

NVChess has operated live in production since 2023 as a free, blind-first chess tournament broadcast spectator and local PGN analysis web application, and it currently serves a dedicated blind user who relies on its exact keyboard navigation, touch/wheel gestures, and screen-reader announcements.

Two strategic and compliance gaps must be addressed in a disciplined, staged sequence:
1. **GPL-3.0-or-later compliance & public-release hygiene:** NVChess currently ships client-side code derived from GPL-3.0-or-later `@lichess-org/pgn-viewer` (vendored under `pgn-viewer/`), `chessground`, `chessops`, and `stockfish` (`public/stockfish/*`) while the repository remains private. Before making the repository public under `GPL-3.0-or-later`, we must complete a thorough git-history secret/credential hygiene audit, review upstream integration disclosures, add proper licensing and third-party notices, expose a source-code link in the website footer, align the `/about` copy with accurate 2026 facts, and configure safe public CI.
2. **Ecosystem alignment onto MIT `gigaboard` + `gigachess` with strict zero regression:** Replacing `chessground`, `chessops`, `snabbdom`, vendored `pgn-viewer/`, and `chess.js` with ForcePly's MIT `gigaboard` and `gigachess` packages eliminates duplicated board/rules infrastructure and establishes NVChess as a live production accessibility showcase—**provided and only provided** that every existing keyboard shortcut, gesture, ARIA live-region announcement, DOM accessibility structure, focus-restoration flow, and live-stream update behavior remains 100% intact for our active blind user.

## What Changes

This change defines a strict **two-phase** delivery plan:

- **Phase 1 — Open-Source GPL-3.0-or-later Preparation & Hardening (Mandatory Gate Before Public Visibility):**
  - Audit full git history (all commits, branches, tags) and working tree for secrets, Neon/Postgres connection strings, Vercel tokens, `.env` values, or private operational details; rotate/scrub or publish from a clean history if any leak is found.
  - Review Chess.com and Lichess broadcast integration code and docs (`lib/chesscom.ts`, `docs/features/chesscom-broadcasts.md`, API/cron routes) to confirm no private credentials, cookies, or fragile private endpoints are exposed.
  - Add root `GPL-3.0-or-later` `LICENSE`, comprehensive `THIRD_PARTY_NOTICES.md` (covering `@lichess-org/pgn-viewer`, `chessground`, `chessops`, `stockfish`, and future `gigaboard`/`gigachess`), updated `README.md`, and `SECURITY.md` / `CONTRIBUTING.md`.
  - Update `app/Footer.tsx` to include a "Source Code (GPL-3.0)" link and light ForcePly ecosystem attribution, and update `app/about/page.tsx` to replace the outdated "Neither chess platform currently allows blind users to follow chess tournaments live" claim with accurate positioning.
  - Establish baseline automated regression tests locking down current navigation, keyboard shortcuts, gestures, and screen-reader DOM/announcement contracts before any board code is touched, and configure safe GitHub Actions CI (`typecheck`, `test`, `build` without secrets or live external dependencies) once public.
  - Require explicit owner sign-off before flipping repository visibility to public.

- **Phase 2 — Zero-Regression Migration to `gigaboard` and `gigachess`:**
  - Replace the vendored Snabbdom/`chessground`/`chessops` viewer (`pgn-viewer/`) and `chess.js` usage (`hooks/useStockfish.ts`) with a clean React/TypeScript viewer backed by MIT `gigaboard` and `gigachess` (plus a clean MIT-compatible PGN/clock/variation parser layer).
  - Preserve **every single existing user interaction and screen-reader contract** unchanged: global and board keyboard shortcuts (`ArrowUp`/`[`, `ArrowDown`/`]`, `ArrowLeft`, `ArrowRight`, `Backspace`, `Dead`, `Shift`, `f`, `Ctrl+Shift+A`, `Ctrl+Shift+E`, `Ctrl+Shift+L`), non-touch wheel stepping (`stepwiseScroll`), button press-and-hold repeat on touch/mouse (`eventRepeater`), screen-reader live region (`#sr-status`, `aria-live="polite"`, `role="status"`, `tabindex="0"`), board description (`#nvboard-desc` ordered `k,q,r,b,n,p`), 64-square orientation-aware navigation container (`#nvboard-nav`), exact short/phonetic move announcement phrasing (`0-0`/`0-0-0`, comments on `/analyze`, result suffix on final ply), tab-stoppable player info (`white/black player: title, name, rating, team`) and clocks (`aria-description="white/black time"`), live-stream ply/orientation retention without leaked document listeners, and list/match focus restoration on Back navigation.
  - Keep `nvchess` strictly under `GPL-3.0-or-later` (Stockfish WASM remains GPL-3.0) and enforce a strict one-way dependency firewall: `nvchess` consumes MIT `gigaboard`/`gigachess`, and any accessibility improvements needed in `gigaboard`/`gigachess` MUST be cleanly authored from specifications upstream—never copied from GPL `pgn-viewer` code.
  - Gate production cutover behind automated parity tests, a staging/preview deployment verified on NVDA and VoiceOver (desktop + mobile touch where applicable), and explicit owner acceptance (ideally confirmed with the active blind user).

## Capabilities

### New Capabilities

- `opensource-gpl3-readiness`: Repository hygiene audit, GPL-3.0-or-later licensing and attribution, accurate public copy, ForcePly ecosystem attribution, baseline accessibility regression harness, and safe public CI preparation prior to flipping repository visibility.
- `gigaboard-gigachess-migration`: Zero-regression replacement of vendored GPL `pgn-viewer`, `chessground`, `chessops`, `snabbdom`, and `chess.js` with MIT `gigaboard` and `gigachess`, preserving 100% of current keyboard navigation, mouse/touch/wheel gestures, screen-reader announcements, focus restoration, live-stream updates, and Stockfish analysis behavior.

### Modified Capabilities

None (this repository has no prior archived OpenSpec capability specs; both capabilities establish the initial spec baseline).

## Impact

- **User Safety (Highest Priority):** Protects the live experience of the active dedicated blind user at `nvchess.com`. Production cutover for Phase 2 is strictly blocked until every automated parity check and manual screen-reader check passes with zero regression.
- **Legal & Ecosystem Alignment:** Resolves active GPL-3.0 source-availability obligations for client-side `@lichess-org/pgn-viewer` and Stockfish, aligns `nvchess` cleanly inside ForcePly's two-tier license model (MIT libraries, GPL-3.0-or-later free apps), and turns `nvchess.com` into a live production reference for `gigaboard` and `gigachess`.
- **Non-Goals:** No user accounts, no server-side player-following or push-notification backend, no new broadcast providers, no visual redesign that disrupts existing DOM landmarks/tab order, and no turning `nvchess` into a reusable npm library. Repository visibility changes and production deployments require explicit owner approval.

## Superseding beta decisions

Legacy interaction and standalone `/analyze` assertions above remain the historical migration baseline. For the next-generation redesigned beta only, the owner-approved [coordinated beta plan](../../beta-redesign-plan.md) and [ADR 001](../../adr/001-broadcast-first-product-boundary.md) supersede obsolete shortcut and standalone upload requirements. Verify equivalent broadcast-game analysis task success using the new workspace, explicit follow-live and immutable official main line. Do not change the stable production workflow or silently waive other evidence gates.
