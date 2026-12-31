# Completed provider catalogue — regression investigation

Observed 2026-12-31 at 00:32 UTC against protected beta ec86b592: current catalogue HTTP 200 with 151 records (Lichess 66 reported live / 50 upcoming; Chess.com 0 live / 35 upcoming). Archive search "FIDE World Rapid" returned 27 rows, all Lichess from Neon. No change in relevant provider/cache/archive source between previous beta 710ad150 and ec86b592; the latent omission surfaced when the featured event ended. The API cache discarded finished rows and the successful Archive path used the persisted Lichess database only.

The existing Chess.com read-only home search returned HTTP 200 with four featured events, including the 2026 FIDE World Rapid and Blitz Championships. Existing index reads returned these six genuine room sections:
- 2026-fide-world-blitz-championships-open-finals — ended Dec 30 23:55 UTC
- 2026-fide-world-blitz-championships-womens-finals — ended Dec 30 23:55 UTC
- 2026-fide-world-blitz-championships-open — ended Dec 30 18:15 UTC
- 2026-fide-world-blitz-championships-womens — ended Dec 30 18:00 UTC
- 2026-fide-world-rapid-championships-open — ended Dec 28 18:00 UTC
- 2026-fide-world-rapid-championships-womens — ended Dec 28 18:00 UTC

FIDE confirms [Rapid Dec 26–28, Blitz Dec 29–30](https://www.fide.com/ticket-sales-for-the-fide-world-rapid-blitz-championships-now-open/). Live absence is expected; loss of the genuine completed broadcast from Archive is not.

The fix does not add provider endpoint discovery, source scraping, persistent ingestion, schema changes, authentication changes or personal data. The recent provider catalogue is bounded by the existing home, upcoming and past feeds; it is not a complete Chess.com historical archive. Actual provider API windows and scope decide inclusion. The cache retains last known rows on failure, reports partial/stale coverage, and avoids pretending an undated malformed event is live. Persisted Lichess rows are reclassified at read time using the existing contract. Full merged archive paging/count/search uses a single parameterized SQL statement and provider-scoped IDs.

An isolated temporary PostgreSQL 17 instance using the repository schema successfully tested seven merged candidate IDs across three pages, duplicate exclusion, global ordering, count, empty page and search, then shut down and removed temporary storage. The test uses only synthetic records and an explicitly named Unix-socket cluster; no actual app database was touched. Source-level adversarial tests verify completed featured room discovery, independent identities, 429 coalescing/backoff, partial index retention and malformed timestamps.

Actual protected beta 68b9249: archive search "2026 FIDE World" returned exactly six finished Chess.com rooms with current live catalogue excluding all six. Detail for the open finals returned eight finished rounds and one unused scheduled placeholder, no ongoing games; the event was incorrectly labelled live because the mapper reopened a completed room whenever a partial round remained. The narrow follow-up preserves explicit ended room status while retaining genuine started unresolved games and never inventing completion for the unused round.

The generic partial warning on the Live screen was traced by one normal read of the existing catalogue: home 4 events and past 20 events with complete indices; upcoming 20 events, one advertised five-room event (2nd Annual New York Metro Area Scholastic Chess Championships) returned HTTP 404 from its existing index. The genuinely upcoming parent event remains listed, but its room coverage is incomplete. Per-status coverage now attributes that failure only to upcoming discovery. Live remains quiet; relevant incomplete-source details are collapsed and accessible, rather than a misleading warning on an unrelated page.
