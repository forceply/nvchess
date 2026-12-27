## 1. Implementation and qualification

- [ ] 1.1 Require independent published MIT PlyResults Rust and generated npm WASM release; record admitted source/version/digests, dependency notices and lawful fixture hashes (private provenance stays outside public repo); no duplicate TypeScript parser.
- [ ] 1.2 Integrate pinned npm WASM bindings in a server-only Next.js Node adapter; enforce bounded inputs and typed DTO mapping, verify canonical outputs/errors on every admitted fixture across native Rust, Node and Next.js production server; prove cold/warm metrics, memory and no client-bundle leakage.
- [ ] 1.3 Implement allowlisted provider fetch/cache/refresh, table-specific errors, Chess.com native room mapping and link-out fallback; test hostile URLs, redirects, oversized/archive/XML inputs, rate limit and offline stale behavior.
- [ ] 1.4 Design responsive global navigation, event/round/team match hub and accessible data tables with focus, source/freshness and mobile details; integrate existing live workspace without duplicating board state.
- [ ] 1.5 Run semantic/AT and desktop/mobile visual tests, 320px and 200% zoom, keyboard and device-specific readiness; audit sanitized public artifacts.

- [ ] 1.6 Verify global navigation offers Live, Upcoming and Archive, not a separate Analyze/Playground destination; handle legacy `/analyze` links accessibly in redesigned beta and verify archived game analysis uses the shared workspace. Do not introduce user accounts or broader workstation features in this change.
