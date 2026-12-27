# Contributing to NVChess

Thank you for your interest in improving accessible live chess broadcasts for blind and visually impaired players.

## Scope & Philosophy
- NVChess is a lightweight, zero-account, screen-reader-first web application under **GPL-3.0-or-later** (not a reusable npm library). Read [ADR 001](openspec/adr/001-broadcast-first-product-boundary.md) for the broadcast-first boundary and [beta plan](openspec/beta-redesign-plan.md) for explicitly approved changes to legacy workflows.
- **Accessibility is never negotiable.** Any change touching navigation, board rendering, move announcements, controls, or focus handling must prevent double speech or focus loss and preserve task success. For redesigned beta, apply the explicit modern shortcut and standalone Analyze retirement decisions; legacy mappings and route coverage below are baseline only, not a reason to retain obsolete interactions.

## Local Development
```bash
cp .env.example .env.local
npm ci
npm run typecheck
npm test
npm run dev
```

Note: `DATABASE_URL` is optional for local development; NVChess falls back to direct Lichess and Chess.com broadcast feeds when Postgres is not configured.

## Accessibility & Pull Request Checklist
Before opening a pull request:
1. Run `npm run typecheck`, `npm test`, and `npm run build`.
2. Verify keyboard-only navigation against the modern contract for redesigned beta, and against the inherited mappings (`ArrowUp`/`ArrowDown`/`[`/`]`/`ArrowLeft`/`ArrowRight`/`Backspace`/`Dead`/`Shift`/`f`, plus `Ctrl+Shift+A/E/L`) when testing the unchanged legacy baseline.
3. Test screen-reader speech (NVDA, VoiceOver, or JAWS) on any UI change affecting live games, team matches, historic games and integrated analysis (`/analyze` for the legacy baseline only), confirming zero duplicate live-region announcements and intact Back-navigation focus restoration.
4. Keep licensing clean: do not copy code from GPL components into ForcePly's MIT libraries (`gigaboard`, `gigachess`).
