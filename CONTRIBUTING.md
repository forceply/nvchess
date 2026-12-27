# Contributing to NVChess

Thank you for your interest in improving accessible live chess broadcasts for blind and visually impaired players.

## Scope & Philosophy
- NVChess is a lightweight, zero-account, screen-reader-first web application under **GPL-3.0-or-later** (not a reusable npm library).
- **Accessibility is never negotiable.** Any change touching navigation, board rendering, move announcements, controls, or focus handling must preserve existing keyboard shortcuts, touch/mouse gestures, and screen-reader announcements without introducing double speech or focus loss.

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
2. Verify keyboard-only navigation (`ArrowUp`/`ArrowDown`/`[`/`]`/`ArrowLeft`/`ArrowRight`/`Backspace`/`Dead`/`Shift`/`f`, plus `Ctrl+Shift+A/E/L` for Stockfish analysis).
3. Test screen-reader speech (NVDA, VoiceOver, or JAWS) on any UI change affecting live games, team matches, or `/analyze`, confirming zero duplicate live-region announcements and intact Back-navigation focus restoration.
4. Keep licensing clean: do not copy code from GPL components into ForcePly's MIT libraries (`gigaboard`, `gigachess`).
