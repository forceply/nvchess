## ADDED Requirements

### Requirement: Typed verified tournament results
The system SHALL parse supported official standings, starting rankings, pairings and schedules into typed source-linked data on the server using a published MIT PlyResults native Rust core through its generated npm WASM bindings on the Next.js Node server, with independently verified semantics and bounded inputs. NVChess SHALL NOT duplicate workbook parsing semantics in TypeScript. The published dependency version, generated binding and lock integrity SHALL be recorded.

#### Scenario: Verified typed verified tournament results
- **WHEN** a team event has match points hidden in an annotated tiebreak and multiple teams share a rank
- **THEN** the correct semantic points, shared rank, provider labels and trackable source/freshness are shown rather than guessed positional columns

#### Scenario: Native, npm WASM and Next.js semantic parity
- **WHEN** the identical admitted fixture corpus including malformed and over-budget archives is processed in native Rust, generated npm WASM under Node, and the Next.js production server integration
- **THEN** canonical typed output and explicit errors agree, no parser code or WASM enters the client bundle, and cold/warm latency, memory and artifact size are measured

### Requirement: Safe on-demand result retrieval
The system SHALL restrict fetches to validated supported provider endpoints, cache by table, bound resource use, and clearly distinguish absent, unsupported, shape-changed and unavailable data.

#### Scenario: Verified safe on-demand result retrieval
- **WHEN** a user opens an unsupported external standings link or a malformed XLSX
- **THEN** the system provides a safe external link or a precise error, with no arbitrary upstream request or partial fabricated table

### Requirement: Mobile-first accessible tournament hub
The system SHALL offer one responsive UI with equivalent navigation, source details, team/individual tables and stable focus on desktop and mobile.

#### Scenario: Verified mobile-first accessible tournament hub
- **WHEN** a screen-reader user enters a match, returns to pairings and selects another cached round
- **THEN** focus restores predictably, the selected round is announced and the correct cached rows appear without refetch

### Requirement: Broadcast-first product navigation
The system SHALL expose Live, Upcoming and Archive as primary destinations and integrate analysis into live and archived game routes. It SHALL NOT expose a standalone Analyze/Playground destination or general-purpose chess workstation. The initial beta SHALL NOT require app accounts. Legacy `/analyze` links in redesigned beta SHALL lead to an accessible explanation or useful broadcast discovery route rather than fail silently.

#### Scenario: A spectator navigates or opens a legacy analysis link
- **WHEN** a spectator explores the main navigation or follows an old `/analyze` bookmark in redesigned beta
- **THEN** accessible broadcast discovery is available, there is no standalone arbitrary-position analysis workflow, and selecting an archived or live game opens the common analysis workspace.
