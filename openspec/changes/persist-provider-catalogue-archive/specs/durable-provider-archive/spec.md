## ADDED Requirements

### Requirement: Durable source-correct archive catalogue
The system SHALL retain genuine provider metadata in the existing database with independent stable source identity and shall read normal historical catalogue search, count and pagination without external provider network access.

#### Scenario: A verified Chess.com room is observed
- **WHEN** the authorized refresh receives a genuine source room with known identity and reported event window
- **THEN** it is durably admitted with source namespace/provenance and valid status metadata
- **AND** existing Lichess rows are preserved and separate source sections are not conflated.

#### Scenario: Repeated and out-of-order observations
- **WHEN** the same payload is observed again or an older/conflicting source record arrives
- **THEN** repeated identical metadata is idempotent, observation freshness is recorded without semantic churn, and older/conflicting identity cannot overwrite newer verified data.

#### Scenario: Partial provider or index failure
- **WHEN** one provider, bucket or room index fails
- **THEN** successful genuine observations remain admissible, stale/fallback/inferred entries are excluded from durable admission, and existing stored entries remain intact
- **AND** partial success is not reported as a complete observation.

#### Scenario: Observed event passes its known end
- **WHEN** a stored provider event reaches its declared end window with no actual ongoing game evidence
- **THEN** it becomes archive-eligible without requiring that provider to respond
- **AND** individual games or unused rounds are not fabricated as completed.

#### Scenario: Historical archive during provider outage
- **WHEN** a spectator opens Archive while the external provider is unreachable
- **THEN** normal search/count/global ordering/pagination operate on stored database metadata
- **AND** no unrelated online-provider warning is displayed or remote request required
- **AND** any database retrieval failure is explicit.

#### Scenario: Bounded backfill
- **WHEN** available provider catalogue observations are initially admitted
- **THEN** the owner-approved scope, exact identities and count, freshness and any conflicts are recorded
- **AND** no claim of complete historical acquisition or offline game availability is made.
