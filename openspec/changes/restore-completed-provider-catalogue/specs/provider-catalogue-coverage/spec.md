## ADDED Requirements

### Requirement: Completed provider events remain discoverable
The system SHALL retain separately identified provider events from the available catalogue and expose correct status and bounded archive coverage.

#### Scenario: Featured event ends
- **WHEN** a featured Chess.com room has passed its endpoint-provided end time and is no longer live
- **THEN** it is excluded from current Live and included in archived provider candidates
- **AND** relevant archive search and pagination include the genuine room ID.

#### Scenario: Persisted and recent provider archives
- **WHEN** the persisted archive is available
- **THEN** bounded recent provider entries are merged into the same deterministic search/count/pagination
- **AND** identical source IDs are deduplicated but different source identities remain separate
- **AND** the provider catalogue coverage limitation is explicit.

#### Scenario: Partial provider failure
- **WHEN** one source bucket fails or a room index is incomplete
- **THEN** available last-known data is retained with partial/stale coverage and retry is bounded
- **AND** no unverified empty source is presented as verified absence.
