## ADDED Requirements

### Requirement: Personal variations isolated from official game
The system SHALL keep official game snapshots read-only and maintain personal variation identity and edits separately.

#### Scenario: Verified personal variations isolated from official game
- **WHEN** the official game advances while a spectator explores a personal branch
- **THEN** the branch, viewed position, focus and notation persist; explicit return live jumps to the latest verified official position

### Requirement: Contextual modern keyboard navigation
The system SHALL use the modern scoped shortcut contract with Backspace return-to-replay and normal move editing, no bracket/G or classic preset.

#### Scenario: Verified contextual modern keyboard navigation
- **WHEN** a user presses Backspace in board, notation or engine navigation, then in a nonempty dedicated move buffer
- **THEN** the former returns to replay without changing position, the latter removes one character; empty dedicated buffer exits and ordinary text inputs retain browser behavior

### Requirement: Mobile accessible board activation
The system SHALL support actual VoiceOver touch exploration and standard square activation, legal move selection, promotion, and concise piece-square speech on a single board.

#### Scenario: Verified mobile accessible board activation
- **WHEN** a VoiceOver user explores E2, double taps it, explores E4, then double taps E4
- **THEN** E2 white pawn and E4 are spoken once without row/column boilerplate, legal e2e4 enters a personal variation, and no accidental move occurs during exploration

### Requirement: Accessible engine and notation
The system SHALL render selectable nested variations and accessible local/provider evaluations, with explicit controlled insertion of engine lines.

#### Scenario: Verified accessible engine and notation
- **WHEN** a user explores an engine PV while following a live game
- **THEN** the selected candidate and preview can be read and navigated without writing to either tree; explicit add inserts a validated personal variation only
