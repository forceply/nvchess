## ADDED Requirements
### Requirement: Accessible speech preferences
NVChess SHALL persist validated independent piece and file pronunciation, move speech detail and comment options and apply them to its native board/promotion labels, notation/PV accessible names and existing single move announcement without altering canonical SAN or PGN.
#### Scenario: Configured board and moves
- **WHEN** the user selects letters and phonetic files
- **THEN** a white knight on b1 has one concise label Bella 1 white N, an empty e4 is Eva 4, and speech labels/move announcements respect settings after reload.
### Requirement: Useful offline board preferences
NVChess SHALL provide validated offline board themes and persistent existing sound controls without fetching remote chess piece art or duplicating app appearance controls.
#### Scenario: Board theme and reset
- **WHEN** the user chooses a board theme or resets game settings
- **THEN** the native renderer reflects the setting, local piece assets remain available, and navbar theme/high contrast is unaffected by game reset.
### Requirement: Discoverable keyboard help
NVChess SHALL offer an accessible About and keyboard shortcut control and full shortcut reference while retaining contextual keyboard navigation.
#### Scenario: Close help
- **WHEN** a keyboard user opens and closes help
- **THEN** Escape closes without trapping focus, restoring trigger focus outside games, or replay focus in a game.
