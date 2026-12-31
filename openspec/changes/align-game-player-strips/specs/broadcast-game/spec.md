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

### Requirement: Contextual broadcast navigation
Nested tournament, round, match, and game pages SHALL expose one compact contextual Back and Home toolbar replacing the top-level category navigation. Existing accessibility, theme, help, and settings controls remain reachable.

#### Scenario: Navigate into a tournament from a category
- **WHEN** a visitor opens a tournament from Live, Upcoming, or Archive and navigates deeper
- **THEN** parent links preserve that originating category and relevant match parent
- **AND** no duplicate page-level Back link is rendered.

#### Scenario: Open a direct deep link
- **WHEN** there is no originating category in the URL
- **THEN** the parent route is deterministic
- **AND** tournament parent uses the known event status, with Live as a safe fallback until the source is known.

#### Scenario: View archive with a current provider outage
- **WHEN** the archive request returns records independently of the current catalogue
- **THEN** the archive list uses its own loading and error state
- **AND** no current-provider notice is displayed
- **AND** actual archive retrieval failures and archive database fallback remain actionable and explicit.
