# Changelog

All notable changes to NVChess are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).
Production deployments are triggered exclusively by immutable version tags (`v*`) via the release workflow.

## [0.5.0-alpha.1] - 2026-12-20

### Added
- Root `LICENSE` (`GPL-3.0-or-later`), `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md`, and `RELEASING.md`.
- Tag-triggered release workflow template (`docs/release-workflow.yml`) and offline CI workflow template (`docs/ci-public-workflow.yml`), kept outside `.github/workflows/` while the repository is private.
- OpenSpec change `prepare-gpl3-and-gigaboard-migration` and automated parity test suite (`lib/__tests__/viewerParity.test.ts`).

### Changed
- Migrated `PgnViewer` and `hooks/useStockfish.ts` from vendored GPL `pgn-viewer/`, `chessground`, `chessops`, `snabbdom`, and `chess.js` to ForcePly's MIT `gigaboard` and `gigachess` packages while preserving `#sr-status`, `#nvboard-desc`, `#nvboard-nav`, keyboard shortcuts, touch/wheel gestures, and live-stream ply/orientation retention.
- Updated `app/about/page.tsx` and `app/Footer.tsx` with accurate GPL-3.0 and ForcePly ecosystem positioning.
