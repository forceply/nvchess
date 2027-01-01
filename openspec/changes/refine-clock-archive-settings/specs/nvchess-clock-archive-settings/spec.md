## ADDED Requirements

### Requirement: Color and evidence distinguish clock values
White's clock SHALL use dark digits on a light surface and Black's light digits on a dark surface, with readable inactive contrast, fixed geometry and reduced-motion support. Highlighted live side-to-move SHALL rely on fresh reported clock evidence at the latest official position; historical review SHALL convey viewed side-to-move separately and never imply ticking.

#### Scenario: Pre-game initial time allocation
- **WHEN** successfully parsed official PGN has no moves at a valid initial position and the game has not completed
- **THEN** matching actual samples or sidecars SHALL override any unused initial allocation
- **AND** the valid explicit game time control SHALL take precedence over structured tournament control
- **AND** unsupported or ambiguous control SHALL NOT imply an allocation, and stale or started games SHALL NOT receive invented historical values
- **AND** accessible provenance SHALL describe initial time control without adding visible clock labels.

#### Scenario: Review and orientation
- **WHEN** a visitor flips, replays or leaves a live game
- **THEN** color and data SHALL follow the player, previous values SHALL remain evidence-bound, and neutral or viewed historical state SHALL NOT claim the timer is running.

### Requirement: Numbered responsive archive navigation
Archive SHALL provide one compact top page-size control and one centered numbered bottom paginator when needed. Query/page/size SHALL be represented in bounded real internal URL state, with previous/next, current page and gaps; narrow layouts SHALL avoid overflow and duplicate visible sets.

#### Scenario: Navigate and change size
- **WHEN** a visitor selects a page or changes page size
- **THEN** the same committed search SHALL be preserved, size changes SHALL return to page one, and browser back/forward SHALL restore prior URL state
- **AND** a changed search SHALL begin at page one, page count SHALL be announced nonvisually, and expired oversized page requests SHALL be corrected to the final real page.

### Requirement: Shared adaptive Settings header
Settings SHALL use the existing adaptive contextual header with back, centered title and existing appearance/help controls. The page SHALL not repeat a visual title or Back control.

#### Scenario: Return to originating context
- **WHEN** Settings is opened from game or archive
- **THEN** Back SHALL restore the exact allowed local origin including query
- **AND** direct or invalid origin SHALL return to Live, preserving the existing same-tab preference/workspace rules.
