## ADDED Requirements
### Requirement: Accessible product introduction
The About page SHALL communicate the broadcast-first product purpose and genuine current features through a concise, accessible hierarchy, with a clearly illustrative noninteractive visual and no false release or assistive-technology claims.

#### Scenario: Read About on desktop or mobile
- **WHEN** the page is opened
- **THEN** its heading, primary browse action, meaningful feature cards, founder motivation, and source/license information are available without horizontal overflow
- **AND** the decorative board does not create an extra interactive chessboard in screen-reader or keyboard navigation
- **AND** the protected beta and remaining physical-device qualification are described honestly.

#### Scenario: Learn how to navigate
- **WHEN** the visitor follows the keyboard guide action
- **THEN** the existing shared shortcut guide is reachable, and links to browsing and game settings work.

### Requirement: Compact desktop category search
On desktop the expanded category search SHALL be a modest field between the category navigation and appearance controls. The logo, selected category and appearance controls remain visible when there is room; narrow layouts use the existing single-row search-focused mode.

#### Scenario: Search in a desktop viewport
- **WHEN** search is opened on a desktop wide enough for normal category tabs
- **THEN** the category tabs, active state, logo and appearance controls remain usable
- **AND** search does not consume an entire row or introduce horizontal overflow.

### Requirement: Centered nested context
Tournament, round, match, and game pages SHALL center their actual source-derived context title in the existing toolbar; no duplicate visible page heading is rendered. Semantic page headings remain available. A game title includes both players and its known result without inventing unknown results.

#### Scenario: View a nested page at desktop or mobile width
- **WHEN** the matching source information is present
- **THEN** the toolbar displays the correct tournament, round, match or player names
- **AND** long names truncate visually with the complete accessible text and title
- **AND** constrained mobile screens retain reachable appearance, settings and guidance in the navigation menu, while player strips preserve names for visual color assignment.

#### Scenario: Read round or match list
- **WHEN** a round list is viewed on a wide display
- **THEN** the round name starts at the left and its actual status/date occupies the right column
- **AND** narrow displays wrap that information beneath the name without truncating the source status.
