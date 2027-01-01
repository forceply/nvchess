## ADDED Requirements
### Requirement: Accessible native mobile broadcast workbench
The game surface SHALL preserve a stable board, truthful clocks, and thumb-reachable replay navigation when the analysis pane changes, without page-level scroll at ordinary supported mobile sizes. Expanded analysis and existing notation are internally scrollable. The existing ScoreSheet implementation SHALL remain unchanged.
#### Scenario: Live engine updates
- **WHEN** engine principal variations change or the analysis view expands
- **THEN** board and replay dock geometry remains stable and all analysis controls remain reachable
#### Scenario: Origin selection
- **WHEN** a user activates a valid side-to-move piece on the board
- **THEN** the selected piece/square is announced concisely without a move announcement; an invalid initial selection is not retained
#### Scenario: Initial clock
- **WHEN** a game has no official moves and a known valid opening time allocation
- **THEN** each missing clock displays that value with initial-source provenance and no invented countdown; recorded values take precedence
### Requirement: Stable same-round game navigation
The adaptive game header SHALL provide adjacent game navigation and a clearly labeled round/team game picker based only on verified game identities and preserve the original ordered scope.
#### Scenario: Adjacent game during analysis
- **WHEN** a user navigates to an adjacent game and returns
- **THEN** the exact game identity is selected and per-game replay/personal analysis is safely reconciled; no late update from an unrelated game may overwrite it
#### Scenario: First or last game
- **WHEN** the current game has no preceding or following game
- **THEN** the unavailable arrow is absent with a reserved layout slot and the displayed count matches admitted game IDs
#### Scenario: Narrow viewport game picker
- **WHEN** the user opens the game count on mobile
- **THEN** a responsive accessible rounded picker lists current round/team games in stable order, with internal scrolling, current indication, dismissal and focus restoration
