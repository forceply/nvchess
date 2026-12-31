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
### Requirement: Board-integrated controls and compact variations
The game SHALL omit a separate secondary header, retain its accessible title, integrate back, entry, result and live controls in board player chrome, and keep the idle engine pane free from duplicate shortcut instructions. Variations SHALL use compact selectable move runs with indentation, concise disclosure and distinct personal/official identity.
#### Scenario: Continue the existing official line
- **WHEN** a legal typed move matches one already observed official child
- **THEN** navigation reuses that immutable child rather than making a duplicate personal branch; personal lines already created remain independent and a different move creates a personal branch.
#### Scenario: Expand a variation
- **WHEN** a user expands or selects a variation
- **THEN** the first move appears once in the expanded line, move numbers are compact and navigation/selection and commentary remain available.
