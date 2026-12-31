# Enrich tournament discovery and information

## Why

Discovery is legible but generic. Available provider metadata and artwork are already
persisted in the Lichess catalogue; Chess.com's catalogue supplies explicit event
artwork and some room facts that NVChess currently discards. Spectators should be able
to identify the event and find its location, schedule and source links without
leaving the tournament workspace.

## What changes

- Add a URL-addressable Information view beside Rounds and Standings.
- One accessible vertical list on Live, Upcoming and Archive: meaningful provider
  artwork with a deterministic decorative fallback, event title, concise available
  venue/format, provider, scheduled date and round count. No repeat category badge,
  card grid, hidden keyboard targets or information inside artwork alone.
- Render only supplied facts and clearly labelled navigational links. Label
  scheduled dates as such; never infer an exact venue, format, or finishing time.
- Preserve exact same-event Chess.com metadata from catalogue to room detail and
  durable archive. The existing JSON fields carry metadata without migration.
- Restrict artwork to observed provider media hosts and paths, no image proxy or
  rehosting. Lazy decode, no referrer, graceful fallback with CORS/COEP failure.
- For archive Information reads, use the durable catalogue only. Do not query
  online catalogues merely to enrich an archived event.

## Boundaries
No scraping new endpoints, data copies, schema changes, new tab strips for game
views, result parser alterations, production deployment or release. Browser
qualification on synthetic fixtures is distinct from physical assistive technology
and successful publication of external artwork.


## Owner-approved design refinement

Use a warm grayscale default chrome (paper/charcoal, neutral surfaces and
selection) because green causes visual discomfort for the owner. Keep light,
dark, high contrast, OS color scheme and forced-color modes, contrast-qualified
text and strong shape/outline focus, and preserve board/piece/evaluation palettes
and semantics. Semantic live text remains discernible without hue.

Keep a usable catalogue free of internal coverage diagnostic panels in every
category. Provider coverage headers/logging remain intact. A fully unavailable
catalogue uses a concise message and retry; archive operation remains independent
of live provider diagnostics.
