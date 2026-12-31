# Restore actual current Chess.com broadcast discovery

## Why
The curated home feed is not the current-event catalogue. It can contain completed
featured events while omitting genuine live tournaments. Preserve featured/archive
discovery while adding the bounded current feed, without creating false events,
excessive detail traffic, or suppressing valid sparse metadata.

## What changes
- Merge the existing home result with `timeFilter: current, size: 50` in stable
  home-first order; retain concluded featured events and deduplicate slugs.
- Exclude explicit zero-count top-level current noise and known overlong windows;
  do not reject genuine events solely for an absent optional player count. Keep
  legitimate season-long events and legitimate zero-count expanded upcoming rooms.
- Use `sortBy: endDate, size: 20` for the bounded past slice; local archive ordering
  remains authoritative.
- Keep 10-second search timeouts, 15-second total bucket admission deadline and at
  most 12 index expansion attempts per bucket. Coalesce concurrent bucket/index
  requests, preserve successful slices and previous verified items on partial
  observations, and never make fallback parents durable room identities.
- Preserve provider-artwork identity admission and source metadata. Refuse
  contradictory same-slug stable identities as durable observations; malformed
  current shapes or partial sources remain internal partial coverage.
- Cache observed absent schedules in the existing bounded schedule cache to avoid
  repeated duplicate live searches when opening already observed room details.

No new endpoint, raw third-party fixture publication, schema migration, broad
historical crawl, release, beta merge or production deployment is authorized by
this change.
