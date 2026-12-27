## 1. Implementation and qualification

- [ ] 1.1 Inventory alpha main/route/data contracts; reproduce three known issues (header-like comment split, shorter correction deferred, split UTF8) and quantify cold/warm provider/DB requests.
- [ ] 1.2 Implement typed identities, deterministic dedupe/mapping and versioned cached snapshots with last-good semantics; preserve deep links and source provenance.
- [ ] 1.3 Apply Neon isolated branch schema/index/migration, authenticated refresh, verified TLS and pooled connection changes; test rollback and invalidations without touching production.
- [ ] 1.4 Implement bounded streaming framing/reconnect/patch pipeline using GigaChess document primitives; preserve clocks, evals and annotations; handle stale/corrected games.
- [ ] 1.5 Run synthetic recorded-feed and network fault fixtures, concurrency/resource tests, request-count instrumentation and real provider smoke within documented approvals/rate limits; record exact results.

- [ ] 1.6 Prove provider append/reconnect/correction ordering jointly with workspace tests: no duplicate or stale update, no personal tree or inspected cursor mutation, exact official revision and detached-context preservation; no cross-game leakage.
