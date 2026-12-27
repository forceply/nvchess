## ADDED Requirements

### Requirement: Source-correct snapshot and stable identity
The system SHALL preserve provider-specific event, round and game identities, ordered board selection and focus across insertion, deduplication, refresh and correction, with explicit provenance and version/freshness.

#### Scenario: Verified source-correct snapshot and stable identity
- **WHEN** a delayed patch from an old round arrives after the spectator switches games
- **THEN** it is discarded, the selected game and current position remain correct, and a verified shorter authoritative correction replaces its predecessor without using move count as freshness

### Requirement: Bounded resilient catalogue and refresh
The system SHALL serve cached data and navigation without waiting for slow upstream or Neon when last-known data exists, coalesce refresh, use isolated beta storage, and expose truthful status.

#### Scenario: Verified bounded resilient catalogue and refresh
- **WHEN** Neon is unavailable or the provider returns 429
- **THEN** the last-good catalogue persists with stale status, bounded retry/backoff respects rate limits, navigation remains usable, and no unverified empty/partial result replaces it

### Requirement: Incremental PGN and session lifecycle
The system SHALL use validated GigaChess-based streaming and preserve logical records, annotations, UTF-8 and official revisions without duplicate speech or focus loss.

#### Scenario: Verified incremental pgn and session lifecycle
- **WHEN** a multibyte player name crosses chunks and a comment contains blank lines plus a header-like token
- **THEN** one correct record is decoded, the complete update is applied once, and no invalid or duplicated game is created

### Requirement: Credential and abuse isolation
The system SHALL keep providers and DB credentials server-only, verify TLS, enforce authorization on mutation/cron and bound public reads and resource use.

#### Scenario: Verified credential and abuse isolation
- **WHEN** an anonymous client repeatedly requests forced refresh or supplies an unauthenticated cron request
- **THEN** no privileged refresh bypass occurs and secrets never appear in URL, response, bundle or diagnostics

### Requirement: Official update and personal-state isolation
The system SHALL emit validated provider revisions by stable game identity and generation without rewriting personal variation, cursor, focus or engine state. The workspace SHALL explicitly decide whether to advance its view. Duplicate or stale revisions SHALL NOT reapply moves; authoritative corrections SHALL preserve sufficient context for detached personal analysis.

#### Scenario: Concurrent live revision and personal analysis
- **WHEN** a verified append, reconnect duplicate and authoritative correction arrive while a spectator analyzes an earlier position or personal branch
- **THEN** the official stream reconciles exactly once to the trusted revision, inspection state and analysis are unchanged, and any detached anchor is explicitly indicated by the workspace.
