# Rehearsal qualification (not a release or registry pin)

Base deployed beta: `fcb76b4d39a1d9a6620a0f8c3b5c0e69a505f24b`; settings hydration acceptance test ancestor `349c729f466a7bb1dd2e917a4594a26365250d10`.
Runtime checkpoint `2fdf1c830e294401d535eb218d81a2039d36bbe3`, tree `e41cebcf2a5b8977e58afea5d780773438b0f472`. Source bundle SHA256 `abb1a9561dfd655d290c59a7b5cd81cda3e1ee671bed2c003335ed579ddb8803`. This receipt is a later documentation-only child.

The exact upstream hosted rehearsal archive from PlyResults release-prep `705b13f`, run 53246165098 artifact 18443734822, npm tgz 439024 bytes, SHA256 `f322debe457af4698e484bde138731ee2d0c1db6f0f62ac66bc77ad189cebf35` was installed only into the isolated ignored node_modules for this rehearsal. Tracked package manifest/lock remain 0.3.0. No actual npm 0.4.0 registry pin or publication is asserted; independent registry readback and the exact final locked package graph are mandatory before deployment.

## Actual local results

- TypeScript typecheck and production build succeeded. Full offline unit run passed 185 tests in 33 suites; two explicit skips (one suite) and the live provider test excluded by the documented offline command. Node native-WASM classifier uses the exact raw byte ranges including duplicate-key conflicts.
- Authored room fixture: 13 explicit child rooms, zero true rounds; duplicate-key entry excluded, partial catalogue honestly reported. Actual 500-board room fixture: 500 stable game IDs, 0 history sockets for roster, 1 history socket and 1 close for focused last board, 1 total room observation across list and selection, exact legal two-ply history and no other full histories. Source-derived previous 500-socket fanout is an upper bound, not a live measured baseline.
- Same-ID failure retains previous legal history; an admitted shorter correction replaces it. Unknown/mismatched/duplicate/gapped history identities rejected, no empty replay unless bound. Bounded queue and concurrent scope tests pass. Current exact scheduler: 4 concurrent process-wide, 2 concurrent per round, 4 starts per round per rolling 30 seconds, queue 32 and 128 tracked round scopes. No process-wide rolling start-rate or distributed cap is claimed; a separate process-rate option is evaluated before deployment.
- Actual legacy HTTP handlers share one partial room observation, return 409 for both round export and stream, and open 0 sockets; invalid path returns 400. Complete whole-round export is available only when all rows are verified and nonstale. This compatibility limitation is explicit; no partial export masquerades as full.
- Source-aware final played score guard: eight native parser cases, standard played score preserved; aborted/cancelled/live/unknown/unplayed and nonstandard forfeit/bye do not turn raw result text into a played PGN score. The canonical parser retains source-reported raw result evidence, and the roster's result-only state does not imply a played score. The app does not yet expose a distinct compact label for every nonstandard points convention.
- Strict OpenSpec1.16.0 targeted validation passed. Existing ordinary offline CI now includes the six source-aware browser cases and artifact; no publish or new external network workflow.

## Transport evidence limits

One separately approved normal archived public game request observed 159 contiguous plies with explicit matching numeric game identity and CBN, response 766ms; see design. No raw payload or identity retained. Does not prove every live or corrected game. No further deliberate real provider probes. A first local browser start accidentally omitted CI=1, causing a DB fallback log; immediately stopped before browser results and no provider response or additional game socket observed. Cannot prove whether normal catalogue fallback attempted an external request. Corrected browser session uses all three CI/synthetic flags and requires successful synthetic directory preflight; no fallback logging. User-space WebKit wrapper required the pinned browser dependency path. This cloud runner prohibits network namespace creation, unlike actual public offline hosted CI; do not claim physical network isolation or actual iPhone VoiceOver acceptance.

## Exact final browser regression

Runtime 2fdf production build passed. Final browser source-aware six cases passed Chromium + WebKit at 1440, 390 and 320 widths; five prior list/search cases passed. Full prior broad suite at a963 runtime also passed earlier (clock/archive/settings, tournament information, PlyResults 0.3 compatibility, older full mobile smoke Chromium/WebKit, native phone). The final a963→2fdf runtime delta is the canonical played score guard, with the legacy HTTP and browser CI integration tests.

A final native rerun first observed WebKit 360×800 picker at 804.76px bottom during its entrance transform even after a fixed 230ms delay. Corrected test-only commit `49a94a12e6771d37cb3c2d8fb490d1fc2cfd5f0a` waits on real CSS animation state and zero translation; unchanged ≤1px bottom, fit-content/clamp, focus, touch and no-overflow assertions. Both narrow cases passed, then **all 14 complete native mobile/desktop cases passed** (7 each Chromium/WebKit), including actual keyboard/replay, adjacent game/personal variation, engine, initial clock and polling. No app runtime, GigaBoard or notation change in this test correction.

Machine-readable final receipts: native mobile SHA256 `e687ec87e37d116601c5068253ed001f56ffed3400c3fce17d117ee58fd6b8a6` (14 rows); source-aware SHA256 `abf2c338281961e87378f54674151d06b0fd4324f7d570214fdf548888bc4851` (6 rows). Final actual synthetic startup log has only Next startup, no fallback. Network namespace unavailable locally; hosted isolated offline CI is still mandatory.

## Remaining gates

Actual published exact package and locked clean consumer, exact final ordinary hosted CI with genuine isolated network, root review, provider concurrent rate policy decision and beta-only deployment verification. No production refresh, no notation redesign, no official claim about nonstandard awarded results.
