## ADDED Requirements

### Requirement: Bounded current and featured discovery
The system SHALL combine the curated Chess.com home feed and a bounded current
search, preserve featured completed entries, deduplicate slug identity, and retain
genuine valid events despite missing optional counts.

#### Scenario: Current event absent from featured home
- **WHEN** a valid bounded current event is not curated on home
- **THEN** it is discoverable with its source-backed window and optional metadata
- **AND** known zero-count top-level noise or overlong windows are excluded without excluding legitimate returned rooms.

### Requirement: Partial source and identity integrity
The system SHALL preserve valid surviving source observations and prior verified
entries on partial coverage, refuse contradictory same-slug numeric identities
as durable observations, and keep provider coverage available internally.

#### Scenario: A malformed or conflicting current entry is returned
- **WHEN** one source request fails or a current shape or stable identity conflicts
- **THEN** genuinely valid observations remain available, internal coverage becomes partial, and the conflict is not durably promoted.

### Requirement: Bounded provider work
The system SHALL cap current search at 50, past search at 20 with provider endDate
sort, and index expansion attempts at 12 per bucket within the shared admission
deadline. It SHALL avoid repeating current searches for an already observed
absence of schedules and preserve database-owned archive reads.

#### Scenario: An index cap or deadline is reached
- **WHEN** additional index expansion cannot be safely completed
- **THEN** a known parent may remain a labelled source fallback, but shall not be admitted as a durable room identity.

#### Scenario: An observed room is opened
- **WHEN** catalogue metadata has already established no schedule data
- **THEN** room details are retrieved through the existing room path without restarting either live search slice.

#### Scenario: Index order changes across a cap
- **WHEN** a previously expanded index becomes capped or a prior fallback is expanded
- **THEN** verified provider membership retains known child rooms without duplicating the redundant fallback parent
- **AND** previously observed but currently unrefreshed child identities are not re-admitted as fresh observations.
