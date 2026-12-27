# NVChess

Free, open-source (`GPL-3.0-or-later`), lightweight, zero-account chess tournament broadcast spectator with game-context analysis, built for blind and visually impaired chess players. The next-generation beta focuses on live and historic broadcasts; see [product scope ADR](openspec/adr/001-broadcast-first-product-boundary.md) and [beta plan](openspec/beta-redesign-plan.md). The features and shortcuts below describe the current inherited implementation, not unimplemented redesign promises.

Live site: **nvchess.com** · Part of the **ForcePly** chess ecosystem.

> **Note:** NVChess is a standalone open-source web application (not a supported reusable npm library). For reusable MIT-licensed chess UI and engine primitives, see [GigaBoard](https://github.com/itshak/gigaboard) and [GigaChess](https://github.com/itshak/gigachess).

## Features

- **Screen-Reader & Keyboard-First Navigation**: Built for blind and low-vision players using NVDA, VoiceOver, and JAWS, with dedicated move announcements (`#sr-status`), board descriptions (`#nvboard-desc`), orientation-aware square lists (`#nvboard-nav`), tab-stoppable player/clock labels, and Back-navigation focus preservation.
- **Unified Multi-Source Broadcasts**: Aggregates live and archived tournament broadcasts from **Lichess** and **Chess.com**, including team matches with aggregate scores and separate Open/Women's divisions.
- **Live Move Streaming & Clock Times**: Real-time board updates with `{[%clk ...]}` parsing and ply/orientation retention while inspecting earlier moves.
- **In-Browser Stockfish Analysis (current implementation)**: Run 3-line Stockfish WASM analysis directly in your browser; the inherited `/analyze` PGN upload workflow will be retired in the redesigned beta in favor of integrated broadcast-game analysis (`Ctrl+Shift+A`, `Ctrl+Shift+E`, `Ctrl+Shift+L`).
- **Resilient Direct Fallbacks**: Optional Postgres/Neon broadcast caching with automatic fallback to direct upstream Lichess and Chess.com feeds.

## Keyboard Shortcuts

- **Move navigation:** `ArrowUp` / `[` / `ArrowLeft` (previous move), `ArrowDown` / `]` / `ArrowRight` (next move), `Backspace` (initial position), `Dead` (latest move)
- **Board & speech focus:** `Shift` (focus move announcement status), `f` (flip board orientation)
- **Engine analysis:** `Ctrl+Shift+A` (toggle Stockfish), `Ctrl+Shift+E` (focus evaluation), `Ctrl+Shift+L` (focus first PV line)

## Getting Started

```bash
cp .env.example .env.local
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `DATABASE_URL` is optional locally; when omitted, NVChess serves live broadcasts directly from upstream feeds.

## Testing & Quality Assurance

```bash
npx next typegen
npm run typecheck
npm test
npm run build
```

## Documentation

- [Chess.com Broadcasts Integration](docs/features/chesscom-broadcasts.md)
- [Resilient Live Data & Fallbacks](docs/features/resilient-live-data.md)
- [Caching & Refresh Architecture](docs/features/caching-architecture.md)
- [Team Tournaments Handling](docs/features/team-tournaments.md)

## License & Notices

Licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)**. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
