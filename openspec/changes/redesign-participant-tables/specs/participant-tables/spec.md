## ADDED Requirements
### Requirement: Meaningful native desktop columns
The standings and starting-list views SHALL derive a consistent table schema from the entire typed source view, showing meaningful participant facts and all populated source score/tie-break columns without a hidden accordion. Missing, unknown and not-applicable facts are not fabricated. A meaningful zero score remains zero; a rating zero is unrated. Individual events SHALL NOT show match points.

#### Scenario: Read standings on desktop
- **WHEN** the source provides rating, federation, points and tie-break values
- **THEN** the native table displays those values in separate readable columns
- **AND** exact source tie-break names remain available in visible and accessible headers
- **AND** an entirely unpopulated or redundant semantic column is omitted.

### Requirement: Compact mobile detail navigation
The mobile view SHALL present rank or starting number, participant name and relevant score or rating as an accessible list of links to a dedicated detail view. The detail shows meaningful facts from the exact identified source row, not an inferred name match.

#### Scenario: Open and return to a participant
- **WHEN** the visitor opens a uniquely identified participant from a filtered list
- **THEN** the URL identifies the originating table and source row
- **AND** the detail title and available fields reflect that exact row
- **AND** contextual Back restores the list, search, page and row focus.

#### Scenario: Missing or ambiguous identity
- **WHEN** the requested source identity is no longer uniquely present
- **THEN** the page reports that details are unavailable and permits returning to the table without choosing another participant by name.
