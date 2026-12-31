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
