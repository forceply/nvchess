## 1. Phase 1 — Repository Hygiene & Secret Audit (Mandatory Before Public Flip)

- [ ] 1.1 Run full git-history and working-tree secret scan across all commits, branches, and tags for Postgres/Neon URLs, Vercel tokens, API keys, `.env` artifacts, or private cookies; record findings.
- [ ] 1.2 Audit `lib/chesscom.ts`, `lib/broadcasts.ts`, `lib/directBroadcasts.ts`, `app/api/**`, and `docs/features/*.md` to confirm zero hardcoded credentials or unsafe private operational details; add a clean `.env.example`.
- [ ] 1.3 If any real secret is found in history, notify owner to rotate credentials and execute owner-approved history remediation (`git-filter-repo` or clean squashed publish) before proceeding.

## 2. Phase 1 — GPL-3.0-or-later Licensing, Notices & Public Copy

- [ ] 2.1 Add root `LICENSE` (full GNU General Public License v3.0 text) and update `package.json` license metadata (`GPL-3.0-or-later`).
- [ ] 2.2 Add `THIRD_PARTY_NOTICES.md` attributing `@lichess-org/pgn-viewer`, `chessground`, `chessops`, `stockfish` (`public/stockfish/*`), and future MIT ForcePly dependencies.
- [ ] 2.3 Update `app/Footer.tsx` to add an accessible link to the public GPL-3.0 source repository and light ForcePly ecosystem attribution (without changing footer visibility rules on `/live/.../[game_id]` or `/analyze`).
- [ ] 2.4 Update `app/about/page.tsx` to replace the outdated "Neither chess platform currently allows blind users to follow chess tournaments live" statement with accurate, verifiable positioning.
- [ ] 2.5 Update `README.md` (clearly stating NVChess is a free GPL-3.0-or-later ForcePly web app, not a reusable library) and add `CONTRIBUTING.md` and `SECURITY.md`.

## 3. Phase 1 — Baseline Regression Harness, Safe CI & Owner Visibility Gate

- [ ] 3.1 Add automated Jest regression tests locking down the pre-migration contract: all global/board/engine keyboard shortcuts, `stepwiseScroll` & `eventRepeater` gesture behavior, `#sr-status` short & verbose move announcements (`0-0`/`0-0-0`, comments, result suffix, initial position), `#nvboard-desc` (`k,q,r,b,n,p`), `#nvboard-nav` orientation order, player/clock ARIA labels, `[%clk MM:SS]` normalization, and Stockfish PV-to-SAN conversion.
- [ ] 3.2 Draft safe offline GitHub Actions CI workflow (`.github/workflows/ci.yml` running `typecheck`, `test`, `build` without secrets) — **do not trigger hosted CI while repo is private**.
- [ ] 3.3 Run local verification on an isolated development host (`npm run typecheck`, `npm test`, `npm run build`) plus one live NVDA/VoiceOver sanity check; present Phase 1 audit report to owner for explicit approval before flipping repo visibility to public.

## 4. Phase 2 — Clean PGN/Clock Parser & Stockfish `gigachess` Migration

- [ ] 4.1 Add MIT `gigachess` and `gigaboard` dependencies and verify compatibility with Next.js 16 / React 18 (zero WASM/SSR hydration issues).
- [ ] 4.2 Implement a clean MIT-compatible PGN/variation/NAG/comment/clock parser module backed by `gigachess`, preserving `[%clk MM:SS]` -> `[%clk 0:MM:SS]` normalization, custom FEN start positions, Lichess/Chess.com headers, and existing `pgn.test.ts` / `parsePGN.test.ts` expectations.
- [ ] 4.3 Migrate `hooks/useStockfish.ts` from `chess.js` to `gigachess` for turn detection and MultiPV UCI-to-SAN conversion; verify identical White-perspective score signs and move-number formatting via unit tests.

## 5. Phase 2 — Zero-Regression `gigaboard` Viewer Migration

- [ ] 5.1 Build the React `PgnViewer` replacement using `gigaboard` for visual board rendering while keeping `#sr-status`, `#nvboard-desc`, `#nvboard-nav`, player strips, clocks, controls, move list, and PGN pane behavior 100% faithful to the baseline contract.
- [ ] 5.2 Verify `gigaboard`'s built-in LiveRegion and keyboard handlers are configured/isolated so zero double speech and zero shortcut conflicts occur with NVChess's existing shortcuts (`ArrowUp`, `ArrowDown`, `[`, `]`, `ArrowLeft`, `ArrowRight`, `Backspace`, `Dead`, `Shift`, `f`, `Ctrl+Shift+A/E/L`).
- [ ] 5.3 Preserve `stepwiseScroll` non-touch wheel stepping, `eventRepeater` mouse/touch press-and-hold repeat on move buttons, move-list click/auto-scroll, live-stream ply/orientation preservation, and clean listener teardown on unmount/game switch.
- [ ] 5.4 Verify any accessibility improvement needed upstream in `gigaboard` or `gigachess` is cleanly specified and authored upstream without copying any GPL `pgn-viewer` code (one-way license firewall).
- [ ] 5.5 Remove vendored `pgn-viewer/`, legacy `scss/` chessground/lpv styles (preserving required layout/focus styling), and `chessground`, `chessops`, `snabbdom`, and `chess.js` from `package.json`; update `THIRD_PARTY_NOTICES.md`.

## 6. Phase 2 — Parity Verification, Real Blind-UX Acceptance & Cutover

- [ ] 6.1 Run the full automated baseline parity suite (`npm run typecheck`, `npm test`, `npm run build` + CI once public) and verify 100% pass with zero contract deviations.
- [ ] 6.2 Deploy Phase 2 to a preview/staging URL and run manual end-to-end NVDA and VoiceOver testing covering: live tournament list, team match view, switching boards, live move streaming & clock announcements, all keyboard shortcuts & touch/mouse buttons, board flip, Back-navigation focus restoration, and `/analyze` PGN upload + Stockfish analysis.
- [ ] 6.3 Obtain explicit owner sign-off (and optional preview verification with the active blind user) before merging to `main` and deploying to production; confirm rollback procedure is ready.
