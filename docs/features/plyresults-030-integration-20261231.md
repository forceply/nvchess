# PlyResults 0.3.0 isolated beta integration

Base protected beta: `f3d610098c34716c4858c3922d73dfcd8a4928dd`. Source/runtime dependency changes are limited to this local successor. No publication or deployment by this change's author.

## Immutable package admission

Published registry tarball `plyresults@0.3.0`: SHA-256 `14d21d4ca7ecbaf938d0df8390016dfa74fdadf1274f9e2a87e5b8190574cca9`; npm SRI `sha512-uPqZXBy1LH2cOKlxthDne57zi/tJVPedvfx2me+Tl1MnhSUHSfcnmBspo424SOkUYlGQBC1T3Q+iDddufasu9w==`. Installed and archived WASM both SHA-256 `eec3af5b1e15adaac1fb9a41371b2cda0aa8d7ee423743cc330763de8b48f49b`. Only PlyResults dependency changed; no unrelated lock updates.

## Runtime contract

- Use the existing server-side bounded Events envelope transport and matching request/room scope; native schema 2 projects the original input and owns player identities, pairings, scoring, byes, ranking eligibility and provenance. No assertion of complete coverage; no new fetch paths. Official Chess-results links keep precedence.
- Qualified unofficial integration is explicitly distinguished from published official results; provisional results are labeled. Missing native standings remain unavailable; no guessed placement or unsupported scores. Scoped player IDs are stable detail links, not starting numbers. Unpaired placeholder raw lexemes remain in JSON but do not create opponent/game score rows; non-played awards and forfeits are labeled.
- Raw clock metadata remains in the stored/published legacy field; server projection attaches the recognized canonical fact to current, archive, and detail responses. An old Chess.com archived 180+2 is shown as 3+2 without schema migration or catalogue fetch; 180 alone is 3+0. Conflicting or unknown labels are not interpreted. The browser uses JSON; local production traces contain WASM for all four relevant server routes and no WASM or parser API markers in client chunks.
- Mobile pairings use readable list rows with both names, board and result visible, rather than horizontal clipping; desktop retains semantic table.

## Local qualification

Published package, Node v24.24.0 (CI will separately exercise supported Node 22), Next.js 16.1.6, local Chromium headless binary. Typecheck, all 136 offline tests passed (2 unchanged skips; external live tests excluded), production build passed. Strict OpenSpec 1.13.0: 17/17 changes passed. New change independently passes 1.16.0; 1.16.0 full set has an unchanged historic migration warning failure (four overlong requirements), not a new defect. No live provider data or credentials used. The new actual route fixture browser suite passed at 1440×900 and 390×844: canonical server API schema and clock, both scoped player names, provisional labels, no invented start rank or knockout standings, no external requests or document/pairing overflow. Desktop/mobile catalogue and Information suites passed; all 20 palette/color vision contrast variants passed. Mobile pairings screenshot manually reviewed after the layout correction. A warmed local standalone clock normalization diagnostic (30 batches of 100 synthetic calls) measured 0.80 ms median, 7.29 ms p95; not a complete route latency benchmark or a performance marketing claim.

Additional broad browser smoke passed all 3 local profiles (1920×999 owner, 1801×1021 desktop, 390×844 mobile), using actual production routes, board, results, keyboard, engine and personal-edit workflows.
Hosted exact Node 22 Chromium/WebKit qualification, protected beta review, actual source availability and production release are separate gates and not asserted here. No new Neon migration or data mutations.
