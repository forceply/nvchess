## ADDED Requirements

### Requirement: Source-backed tournament identity
The system SHALL present broadcast event title, provider and available provider-supplied
metadata in a single accessible list across Live, Upcoming and Archive.
It SHALL NOT promote a category label repeated on each row or infer a venue or
organizer from a title.

#### Scenario: A user discovers an event
- **WHEN** a user browses a list with mixed events and images
- **THEN** every event has a single keyboard-accessible link, textual identity and available concise facts
- **AND** absent, malformed or unavailable imagery leaves a stable decorative fallback without blocking navigation.

### Requirement: Tournament information workspace
The system SHALL expose an Information view alongside existing tournament views,
using only verified source-linked facts and safe navigational links, with no duplicate
destinations or mandatory visual decoding of artwork.

#### Scenario: Information for a completed archived event
- **WHEN** an archived event's Information view is opened directly from the archived category
- **THEN** it uses the stored catalogue independently of online coverage
- **AND** it displays the event's supplied facts, or succinctly indicates they are absent, with no invented venue, format, dates or external URL.

### Requirement: Bounded artwork and metadata admission
The system SHALL restrict artwork requests to a known provider CDN and safe URL
shape, avoid sending referrers or adding server-side proxies, preserve metadata
only on verified same-event hydration, and not alter results or archive identity.

#### Scenario: An external URL or metadata is unsuitable
- **WHEN** an image host, URL scheme, parent identity or optional field is invalid
- **THEN** it is omitted and navigation remains usable
- **AND** no untrusted image proxy or unbounded provider lookup is performed.

### Requirement: Calm high contrast without dependence on green
The system SHALL use warm neutral grayscale chrome as its ordinary light and dark
appearance. Selected states and focus SHALL remain discernible by contrast, shape
and semantic accessibility properties instead of hue alone. Existing board themes,
game piece colors and evaluation-bar semantics SHALL remain independent.

#### Scenario: A user cannot distinguish hues or finds green uncomfortable
- **WHEN** the user browses or opens an event in either ordinary theme or high contrast
- **THEN** the essential text, focus, active state, and navigation remain distinguishable without hue
- **AND** the board appearance preferences and game semantics are unchanged.

### Requirement: Clean usable catalogue
Provider coverage diagnostics SHALL remain in server observation and response metadata
without injecting technical warnings into a usable spectator catalogue.
A fully unavailable essential catalogue SHALL display one concise message and a retry
where supported; missing optional fields SHALL never prevent a meaningful event from
being listed.

#### Scenario: One provider catalogue is incomplete
- **WHEN** an upcoming page contains valid events while one provider observation is partial or stale
- **THEN** the valid events remain usable with a quiet source label and no technical diagnostic panel
- **AND** the server metadata retains its coverage evidence for engineering.

#### Scenario: An archived event is displayed
- **WHEN** a spectator opens Archive or an archived detail
- **THEN** the shell does not display an unrelated current-provider Refresh action.
