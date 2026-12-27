# NV Chess

Accessible, screen-reader friendly, and keyboard-first chess broadcasts workstation.

NVChess is an independent ForcePly application. Its original application code is offered under [GNU GPL v3.0 or later](LICENSE); third-party code and assets retain their own licenses and notices. See [Third-party notices and source availability](THIRD_PARTY_NOTICES.md). The existing production experience and the separately developed beta are not the same release.

## Features

- **Screen Reader & Keyboard-First Experience**: Tailored navigation for blind and visually impaired players using screen readers (NVDA, JAWS, VoiceOver) and keyboard shortcuts.
- **Unified Multi-Source Broadcasts**: Aggregates top-level chess tournament broadcasts from both **Lichess** and **Chess.com** (including Open, Women's, and multi-room events like the U.S. Chess Championships).
- **Intelligent Deduplication**: Metadata-based fuzzy matching eliminates duplicate events across broadcast platforms while preserving distinct sections (Open, Women's) and date windows.
- **Live Move Streaming & Clock Times**: Real-time board move updates with clock time `{[%clk ...]}` parsing for time-trouble tracking.
- **Stockfish Engine Integration**: In-browser engine evaluation and analysis.
- **Offline & Resilient Fallbacks**: Multi-tier caching with in-memory store and direct upstream fallbacks when serverless databases are unreachable.

## Getting Started

First, install dependencies and run the development server:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Testing & Quality Assurance

Run TypeScript verification and test suites:

```bash
# Generate route types and typecheck
npx next typegen
npm run typecheck

# Deterministic test suites (exclude live upstream network smoke tests)
npm test -- --testPathIgnorePatterns=lib/__tests__/live.test.ts

# Production build
npm run build
```

## Documentation

Detailed architectural and feature documentation is located in the `docs/` directory:
- [Chess.com Broadcasts Integration](docs/features/chesscom-broadcasts.md)
- [Resilient Live Data & Fallbacks](docs/features/resilient-live-data.md)
- [Caching & Refresh Architecture](docs/features/caching-architecture.md)
- [Team Tournaments Handling](docs/features/team-tournaments.md)
