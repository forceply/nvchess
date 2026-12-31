## ADDED Requirements
### Requirement: Aligned game player strips
The game board SHALL align both player identity start positions and live clock trailing edges, including after board flip, without introducing redundant focusable controls or extra vertical rows.

#### Scenario: Review or follow game with round link
- **WHEN** the game shows a Back to round action beside its top player
- **THEN** the bottom player uses an equivalent noninteractive spacer
- **AND** the player names and color indicators begin at the same logical position
- **AND** both live clocks share the same trailing edge independently of end-action labels.

#### Scenario: Flip board
- **WHEN** orientation is flipped
- **THEN** player identity and clock columns remain aligned without new controls.
