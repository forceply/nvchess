## ADDED Requirements

### Requirement: Admit genuine provider participant identity
The experimental server projection SHALL admit a genuine username or a positive decimal FIDE identity with a name, and SHALL NOT synthesize account usernames or merge observations by display name. It SHALL reject contradictory supplied room and side references and delegate identity resolution and result calculation to published PlyResults.

#### Scenario: FIDE-rated tournament without usernames
- **WHEN** an admitted room supplies FIDE IDs and player names but no usernames
- **THEN** its observed participants, pairings and schedule may be returned by the native library without invented account identities or complete-coverage claims.

#### Scenario: Inconsistent identity
- **WHEN** an observation lacks all supported identities, or supplied scalar and nested participant IDs conflict
- **THEN** it returns an explicit unsupported response instead of assigning the game to an assumed player.

### Requirement: Distinguish rankings from game observations
The experimental adapter SHALL provide provisional standings only for an explicitly supported Swiss or round-robin ranking format. It SHALL NOT present summed game scores as official knockout placements. Official explicitly linked published sources retain precedence.

#### Scenario: Knockout room without linked official standings
- **WHEN** observed knockout games are available but no officially linked standings establish placements
- **THEN** participants, pairings and schedule remain independently available and standings explicitly report that game scores do not establish knockout placements.

#### Scenario: Unidentified competition format
- **WHEN** the provider does not identify a supported ranking format
- **THEN** experimental standings are unsupported instead of a guessed ranking.
