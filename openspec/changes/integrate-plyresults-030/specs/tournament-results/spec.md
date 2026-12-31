## ADDED Requirements
### Requirement: Canonical source result admission
NVChess SHALL use native published PlyResults 0.3.0 canonical schema 2 for the existing bounded Results transport, distinguish unofficial source integration from official published results, and preserve request scope, official source precedence and source fact authority.

#### Scenario: Bounded observed room
- **WHEN** the caller receives a matching room envelope with stable scoped player IDs and declared scoring
- **THEN** the native parser SHALL consume the admitted envelope without synthesizing identities or asserting completeness.

#### Scenario: Nonranking format
- **WHEN** the native parser supplies no standings view for the requested tournament
- **THEN** the UI SHALL describe standings as unavailable without inventing ranks.

#### Scenario: Non-game placeholders
- **WHEN** the native parser identifies explicit unpaired records
- **THEN** the UI SHALL not display those records as played games or scores.

### Requirement: Lossless clock presentation
The catalogue and detail responses SHALL preserve the raw time-control label and use a recognized native provider-specific canonical fact for display, without forcing a stored data migration or including native parser WASM in the browser.

#### Scenario: Historic Chess.com clock
- **WHEN** a durable archive row has a raw published Chess.com clock of 180
- **THEN** its display SHALL be 3+0 without contacting any current provider and its original raw label SHALL remain intact.

#### Scenario: Unsupported clock label
- **WHEN** native normalization does not recognize a provider expression
- **THEN** NVChess SHALL preserve the original label and SHALL NOT guess a clock duration.
