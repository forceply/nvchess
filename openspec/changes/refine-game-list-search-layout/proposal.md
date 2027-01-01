# Refine game-list identities and stable desktop search

## Why
Game list rows concatenate title, name, rating and opening code into one string, and expanding the desktop search displaces the category navigation even when free header space exists.

## What changes
- Use the same player identity hierarchy in the game list and board. Preserve actual color/name, optional title badge, rating and supplied team; visually separate reported ECO and result facts. Keep a single full-row keyboard link.
- Preserve centered Live, Upcoming and Archive positions while expanded search fits in the available header track. Keep the existing compact desktop fallback and mobile search-focused mode.
- Right-align the existing verified ForcePly mark in the minimal footer, retaining About and contextual Refresh.

## Impact
Presentation only; no provider requests, publication, official game mutation, dependency or database changes.
