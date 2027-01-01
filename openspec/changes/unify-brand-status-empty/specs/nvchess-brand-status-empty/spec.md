## ADDED Requirements
### Requirement: Responsive original brand
The app SHALL display the approved original vector mark or lockup without duplicate visible brand text.
#### Scenario: Responsive and themed presentation
- **WHEN** the visitor changes viewport size or theme
- **THEN** the matching accessible mark or lockup is displayed and footer controls do not overlap.

### Requirement: Actual catalogue receipts
The app SHALL display only a successfully admitted catalogue observation, and share a bounded regional cache and local cooldown across catalogue reads.
#### Scenario: Concurrent request and expiry
- **WHEN** identical catalogue views request an observation in the same local cooldown window
- **THEN** they join a pending read or reuse its genuine receipt, and another attempt waits at least 60 seconds.
#### Scenario: Partial or failed refresh
- **WHEN** the provider data is partial, stale or unavailable
- **THEN** the valid previous timestamp is retained where known, unavailable is honest if unknown, and no generic success text or invented timestamp appears.

### Requirement: Shared accessible visual states
The app SHALL use consistent loading and empty-state components rather than routine visible status prose.
#### Scenario: Loading and no matches
- **WHEN** a relevant view loads or has no matching entries
- **THEN** the loader has an accessible status and reduced-motion mode, and an empty view shows a meaningful icon and short label.
#### Scenario: Dedicated empty round
- **WHEN** the round has no games
- **THEN** the empty state occupies available center space without redundant Back controls or fixed height overflow.
