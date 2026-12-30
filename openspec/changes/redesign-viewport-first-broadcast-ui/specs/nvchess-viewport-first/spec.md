## ADDED Requirements
### Requirement: Broadcast-first viewport and layout stability
The redesigned beta SHALL maximize useful screen real estate and provide coherent large accessible interface across broadcast routes.
#### Scenario: Desktop game
- **WHEN** a user opens a game at a ordinary desktop viewport
- **THEN** player information, maximal square board and replay toolbar fit the viewport, with notation and engine independently scrollable rather than the document overflowing.
#### Scenario: Engine streaming
- **WHEN** the user enables/disables Stockfish or depth, PV and annotation content changes
- **THEN** reserved widget/board/toolbar geometry remains stable and all PV lines remain visible or independently scrollable and selectable.
#### Scenario: Mobile and magnification
- **WHEN** a narrow/touch or magnified viewport applies
- **THEN** the board fits width, controls/text remain large, Moves and Analysis are discoverable, no horizontal document overflow occurs, and meaningful vertical scrolling is permitted.
### Requirement: Structured notation and immediately available replay
The scoresheet and replay SHALL honor the move tree and contextual focus without requiring an initial pointer action.
#### Scenario: Official game and branches
- **WHEN** notation shows white and black moves, comments and variations
- **THEN** each pair has one visual move number, black-first positions are unambiguous, comments and variation groups are separate and labeled, official/personal/detached identity remains distinct, and the selected move stays visible.
#### Scenario: Initial and contextual keyboard focus
- **WHEN** a direct game route has loaded or focus returns from board, notation, analysis or controls
- **THEN** unclaimed replay arrows work without prior click; Escape/Backspace return focus to replay without moving, and contextual exploration and ordinary text editing retain their own keys.
### Requirement: Semantically accurate standings columns
Standings SHALL show match points only for confirmed team participants with at least one present match-points fact; individual standings SHALL label game points as Points and retain missing facts as unavailable, not zero.
#### Scenario: Individual or team standings
- **WHEN** the results view reports individual participants or team participants without match points
- **THEN** the table omits the match-points column; when team match points are present it displays them without inventing missing values.
### Requirement: Verified beta-only visual quality
The redesigned beta SHALL qualify on rendered browsers with isolated public fixtures and preserve the production site.
#### Scenario: Qualification and rollout
- **WHEN** the redesigned beta is prepared
- **THEN** actual populated route screenshots and desktop/mobile/WebKit, keyboard, live-update, analysis and source tests pass before protected beta deployment; production and physical assistive-technology claims remain separately gated.
