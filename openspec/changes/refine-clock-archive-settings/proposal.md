# Refine clocks, archive paging, and Settings navigation

## Why
Clock color does not identify the side, pre-game clocks lack useful known initial allocations, archive pagination is text-heavy, and Settings repeats a page heading/back control outside the adaptive header.

## Scope
- Use contrasting color-specific clock surfaces and distinguish known current side-to-move from recorded historical review. Show initial time-control allocations only before any official moves when source evidence is unambiguous; actual reported clock samples take precedence.
- Use real archive query/page/limit URLs with bounded 20/50/100 page sizes and centered numbered navigation, including a compact mobile subset; preserve search and handle changed page counts.
- Reuse the existing adaptive inner-page header for Settings, preserving safe internal origin and same-tab game preference/workspace behavior; hide redundant visual title inside the page.

No provider scraping, data mutation, dependency upgrade, or unrelated feature change.
