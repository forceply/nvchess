## ADDED Requirements
### Requirement: Dense optional-search broadcast browsing
The browse pages SHALL render accessible one-item-per-row lists with primary text, source/date/round details when present, and hidden initial search. A single-status page SHALL NOT repeat its heading status on each event; genuinely mixed contexts MAY display per-row status.
#### Scenario: Open and close search
- **WHEN** the user activates the search icon or unmodified / outside editing
- **THEN** focus enters the inline search; Escape returns focus to the icon without discarding its text or filter.
### Requirement: Readable tournament and round tables
Tournament results SHALL use legible large names and scores, bounded column widths and only meaningful details; smaller viewports SHALL retain native table semantics and allow the results region itself to scroll rather than shrink or overflow the document.
#### Scenario: Desktop and mobile standings
- **WHEN** the user views a standings, pairings or schedule table
- **THEN** names/scores remain distinct and large, absent detail columns and single-page pagination are omitted, and source/missing-value semantics are unchanged.
### Requirement: Compact stable board workbench
The game SHALL display names on the board, retain an accessible title, and keep fixed viewport desktop widget geometry while providing three columns on wide desktop, two on medium and tabs on mobile.
#### Scenario: Finished game and engine updates
- **WHEN** an official result is complete or engine depth and PV change
- **THEN** no live catch-up button or stale live clock appears on a finished game, and the board and replay remain stable with separately scrollable notation and engine.
### Requirement: Guarded personal move entry
The game SHALL admit legal uniquely resolved SAN/UCI in ordinary replay mode without requiring a pointer or textbox, retaining an explicit mobile-accessible entry dialog and respecting contextual focus, modifiers and IME.
#### Scenario: Ambiguous or invalid prefix
- **WHEN** a user enters a partial, ambiguous or illegal move
- **THEN** position is unchanged unless a unique exact move is committed; ambiguity feedback, Backspace, Escape, Enter and four-second idle reset work without intercepting ordinary editing. Personal moves never rewrite official moves.
