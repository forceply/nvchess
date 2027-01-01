## ADDED Requirements

### Requirement: Actual player identity and separated game facts
Game rows SHALL show actual White and Black names using the shared title/name/rating hierarchy, with optional reported team and ECO. Missing values SHALL NOT become fabricated names, titles, ratings or ECO. The result and ECO SHALL be visually distinct from the player name, with result following ECO at the trailing edge. Each row SHALL remain one keyboard-operable link with complete accessible name.

#### Scenario: Render mixed metadata
- **WHEN** a round contains titled and untitled players with reported or absent ratings and opening codes
- **THEN** the list SHALL show the actual identities with optional title and rating separately, and render only reported valid ECO
- **AND** ordinary lists SHALL omit redundant dots while retaining color identity in each link label; the team match view and board player strips SHALL retain color marks
- **AND** tag-like strings in move comments SHALL NOT supply metadata
- **AND** the narrow screen SHALL present both players and facts without horizontal overflow.

### Requirement: Stable category navigation during desktop search
Expanding browse search SHALL use the free space between the category navigation and the appearance controls on desktop. The shared field-only search SHALL expand to the left of the unchanged trigger and preserve the header height and content position at every supported viewport. Desktop category positions SHALL remain stationary; only intersecting category links may yield visibility on constrained desktop. Mobile SHALL retain the compact search-focused layout with unchanged trigger geometry.

#### Scenario: Expand and dismiss browse search
- **WHEN** the visitor opens search by its button or shortcut
- **THEN** the input SHALL receive focus, with no overlapping desktop controls or horizontal document overflow
- **AND** search and close SHALL occupy the exact same location, and a pointer double click SHALL NOT immediately close the newly opened field
- **AND** all three browse pages SHALL use the identical visible field-only shell, with no standalone Search button
- **AND** Archive SHALL commit changed queries via bounded debounce or Enter without duplicate server requests or stealing input focus
- **AND** Explicit X or Escape SHALL close the search, clear query and active filter, and restore focus to the trigger
- **AND** a deliberate outside pointer action SHALL dismiss only an empty search without stealing destination focus; nonempty queries and keyboard traversal SHALL remain open.

### Requirement: Right-aligned ForcePly mark
The minimal footer SHALL retain About and applicable Refresh at the left, and the existing verified ForcePly mark link at the right. Its accessible name and dark/high-contrast behavior SHALL be preserved.

#### Scenario: Narrow footer
- **WHEN** the footer is rendered in narrow or dark layout
- **THEN** the ForcePly link SHALL remain the rightmost independent action with an accessible name.
