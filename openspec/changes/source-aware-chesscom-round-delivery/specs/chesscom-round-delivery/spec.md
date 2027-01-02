## ADDED Requirements

### Requirement: Qualified hierarchy and competition semantics
The system SHALL classify Chess.com catalogue hierarchy, competition and team membership by the released, qualified PlyResults provider contract with exact source identity. It SHALL distinguish an index, a child room, real round, pairing, result-only and playable game and SHALL NOT synthesize missing hierarchy, teams, game moves or official placement.

#### Scenario: Parent index with dated child rooms
- **WHEN** a catalogue index has 13 explicit child rooms and zero admitted rounds
- **THEN** the application may show verified child room links or a truthful unavailable details state, but SHALL NOT create 13 rounds or treat the index as a playable room

#### Scenario: Team boards alternate colors
- **WHEN** the admitted canonical room describes teams with explicit source-reported scoped membership labels without ambiguity and two verified match boards whose teams swap white and black
- **THEN** match-side order remains stable and actual color/result attribution remains explicit, while ordinary individual games remain white-left; unknown or conflicting identities remain unknown; labels are not global team identifiers

### Requirement: Explicit game-history coverage
The system SHALL retain source-qualified member identity and result/pairing data separately from an independently admitted full legal replay history. Missing transport, timeout, failed identity or incomplete history SHALL NOT be treated as verified empty moves or erase a known complete history. It SHALL preserve true authoritative corrections even when shorter and present source coverage honestly.

#### Scenario: A result exists without moves
- **WHEN** the provider gives a verified result for a known board but does not provide its full move history
- **THEN** the result/pairing row is available, replay is unavailable or last-known stale where appropriate, and no new zero-move PGN is represented as the official full game

#### Scenario: Raw result contradicts admitted lifecycle
- **WHEN** the raw provider result string reports a win but the admitted canonical lifecycle is cancelled, unplayed, live or unknown, or the result is a non-played forfeit/bye
- **THEN** no standard played PGN score is fabricated; only an admitted canonical played outcome becomes a standard PGN result and non-played source observations remain distinct

#### Scenario: Failed transport versus shorter correction
- **WHEN** a known complete game first receives a timeout or wrong identity and then an admitted complete shorter authoritative history
- **THEN** the first observation retains the best-known history with honest freshness, the second replaces it once by stable ID, and personal analysis/focus is preserved

### Requirement: Bounded focused-game acquisition
The system SHALL use one deduplicated, deadline-bound and cancellation-aware history transport admission policy for current and retained compatibility entry points. It SHALL prioritize a validated requested game, constrain all socket concurrency, queue and retries, and SHALL NOT create a new upstream history request solely because a row is rendered or prefetched.

#### Scenario: Five hundred games and ten spectators
- **WHEN** a 500-game catalogue is requested concurrently with overlapping focused-game demand, cancellations, provider failures and late responses
- **THEN** the stable catalogue is usable without waiting for all histories, configured process and round limits remain intact, a focused admitted game gets priority, exact same-ID inflight requests coalesce, stale responses cannot overwrite, and every socket/timer is released

#### Scenario: Provider denial or rate limit
- **WHEN** a source denies access, returns 429 or triggers a transport cooldown
- **THEN** requests do not bypass the source policy, start alternate transport or fan out retries; last-good same-scope data remains explicitly stale and new unavailable data is not falsely completed
