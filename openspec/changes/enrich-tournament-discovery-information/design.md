# Metadata and visual design

Read-only beta database sample, 2026-12-31: 3,569 Lichess events; 3,478 explicit
image URLs (97.5%), 3,448 locations (96.6%), 3,433 time controls, 3,417 formats,
2,385 website links. Lichess information keys include location, timeZone, tc,
fideTC/fideTc, format, website, standings, players and regulations. The image
URLs use image.lichess1.org (2,713) and image.lichess.org (765). Lichess describes
these fields in [its broadcast help](https://lichess.org/broadcast/help).
113 persisted Chess.com events lacked imagery and venue. The existing catalogue
search result actually contains imageUrl, mainV2ImageUrl and bannerImageUrl; the
existing index and room payload contain eventType, timeControl, officialUrl,
playerCount and roundCount when populated. The observed media CDN has CORS and
Cross-Origin-Resource-Policy headers. Lichess asset retrieval returned
HTTP 403 from both engineering environments; do not bypass it, do not rehost.
Browser direct requests may succeed depending on source policy; otherwise the
decorative fallback remains. The provider media URL is not asserted as copyright
permission or an official organizer logo. No provider images reside in the repo.

Use exact provider URLs only and omit malformed/insecure external links. Parent
catalogue art applies to a room only if actual numeric room membership was
verified. Hydration preserves missing optional fields for the same exact identity
only. No additional list detail calls, no image CDN requests from the server,
lazy browser loading (and no referrer), deterministic fallback, empty alt text
because event identity remains textual. Do not render text from arbitrary markup.
Use browser-provided default font scaling and one row link, with visible strong
focus and large title/control sizes. Leave existing selected tab semantics and
origin intact. Information links are normal browser links and labelled as
opening a new tab; links with duplicate destinations are shown only once.
Historical missing metadata is not backfilled by an unbounded provider crawl.

Archive entry and archived deep links no longer initiate the current-catalogue request
through the shared client shell. Return to Live/Upcoming starts that catalogue on
demand. Provider coverage remains in headers and existing server receipts; usable
catalogues do not render technical status panels. Explicit user navigation into a
broadcast round may still request its actual games.

The footer current-catalogue Refresh action is visible only in Live and Upcoming,
not in Archive, archived detail or unrelated screens. The action never represents
an archive refresh.
