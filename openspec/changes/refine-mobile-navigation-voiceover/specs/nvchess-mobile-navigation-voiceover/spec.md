## ADDED Requirements
### Requirement: Stable accessible mobile navigation
The mobile modal SHALL present grouped large controls and the original brand without document layout shifts.
#### Scenario: Pointer and keyboard navigation
- **WHEN** the menu opens or closes repeatedly on mobile
- **THEN** its outer geometry stays stable, keyboard focus is visibly restored, pointer focus has no distracting initial outline, and reduced-motion mode bypasses animation.
#### Scenario: Constrained viewport
- **WHEN** the user has a narrow, landscape or enlarged-text viewport
- **THEN** content scrolls within the dialog when needed without horizontal overflow, and theme/contrast/settings/help remain reachable.

### Requirement: One accessible tournament row
The application SHALL expose one complete accessible link per tournament card across Live, Upcoming and Archive.
#### Scenario: Screen reader swipe
- **WHEN** navigation traverses tournament cards
- **THEN** each card has one meaningful accessible name, no duplicate traversable title/provider/date fragments, and its whole visual row remains activatable by pointer and keyboard.
