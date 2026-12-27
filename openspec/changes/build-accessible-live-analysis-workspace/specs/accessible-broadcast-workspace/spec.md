## ADDED Requirements

### Requirement: Personal variations isolated from official game
The system SHALL keep provider-owned official game snapshots and main-line nodes/edges/order/metadata read-only to local users, before and after completion, and maintain personal variation identity and edits separately. Edits and promotion SHALL be restricted to personal branches; no personal variation SHALL replace, reorder or delete an official continuation. The system SHALL preserve personal annotations and distinct identities even when subsequent official moves match personal moves.

#### Scenario: Verified personal variations isolated from official game
- **WHEN** the official game advances while a spectator explores a personal branch
- **THEN** the branch, viewed position, focus and notation persist; explicit return live jumps to the latest verified official position

#### Scenario: Official main line is immutable even after completion
- **WHEN** a user attempts to promote a personal variation above an official continuation, delete/reorder an official move, or perform equivalent commands directly against the state reducer in a live or completed broadcast
- **THEN** controls are absent or disabled, the command is rejected or a documented no-op, official nodes/edges/order/metadata remain unchanged, and edits among eligible personal siblings still work

#### Scenario: Provider later plays a previously analyzed move
- **WHEN** official play appends the same legal move as an existing personal variation at the same anchor
- **THEN** the official continuation appears once in its proper place, personal branch identities/annotations survive and neither the user selection nor the official main line is corrupted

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

### Requirement: Explicit follow-live and inspection state
The system SHALL maintain explicit per-game follow-live versus inspection state, independent of position equality or latest ply. Verified provider appends SHALL advance the board only while following. Historical navigation, personal analysis or engine preview SHALL enter inspection before further updates. While inspecting, incoming moves SHALL update the official line without modifying the user's exact viewed board, notation selection, personal tree, orientation, focus or preview. The system SHALL offer an accessible Return to Live action that resumes following without discarding personal work.

#### Scenario: Follow live then inspect history during multi-move update
- **WHEN** a spectator follows a live game, receives verified moves, then navigates to an earlier official node and receives a further multi-move append with duplicate or stale events
- **THEN** the first update advances the board once, later updates extend the official line once without changing the inspected board, selection or focus, and Return to Live jumps to the latest verified official node and resumes following

#### Scenario: Authoritative correction during personal or engine analysis
- **WHEN** a trusted provider correction replaces or shortens the official continuation during personal branch exploration or engine preview
- **THEN** the official revision is updated, detached anchors and analysis descendants remain navigable with clear status, current board/selection/focus/preview are preserved while inspecting, and neither personal history nor the old context needed to interpret it is silently rewritten or discarded

### Requirement: Broadcast-context analysis only
The system SHALL provide the same accessible analysis workspace for live and archived broadcast games, with board replay, legal branching, engine preview, and official-only or combined PGN/FEN export in that context. It SHALL NOT introduce a standalone arbitrary PGN/FEN analysis workspace or general-purpose chess workstation.

#### Scenario: Completed broadcast game is analyzed
- **WHEN** a spectator opens a historic game and explores a personal variation
- **THEN** the same analysis interaction and official main-line protections apply, no live subscription is started, and the spectator can return to the final official position.
