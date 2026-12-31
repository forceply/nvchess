## ADDED Requirements
### Requirement: Aligned game player strips
The game board SHALL align both player identity start positions and live clock trailing edges, including after board flip, without introducing redundant focusable controls or extra vertical rows.

#### Scenario: Review or follow game with round link
- **WHEN** the game route opens
- **THEN** the game-specific toolbar replaces ordinary navigation with Back and Home, retaining appearance/help/settings access
- **AND** the player names and color indicators begin at the same logical position
- **AND** both live clocks share the same trailing edge independently of end-action labels
- **AND** a known result is shown in the toolbar on desktop or by the board on constrained mobile, never duplicating visible results.

#### Scenario: Flip board
- **WHEN** orientation is flipped
- **THEN** player identity and clock columns remain aligned without new controls.
