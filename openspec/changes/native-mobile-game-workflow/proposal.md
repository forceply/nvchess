# Native mobile game workflow

## Why
The physical iPhone feedback identifies disjoint tournament VoiceOver stops, an unstable menu, silent selected squares, blank starting clocks despite known time controls, page-scroll game workspace, and repeated round navigation just to change boards. A live broadcast viewer should prioritize board, player identities, authoritative clocks, replay, game discovery and predictable accessibility. The independently qualified mobile menu/card change is the foundation, not a separate deployment.

## What changes
- Preserve the grouped safe-area mobile menu and complete one-link tournament names.
- Announce only a legal side-to-move origin selection, distinguish rejected initial selection, keep move and square focus semantics separate.
- Show known initial clocks only before the standard initial position's first move, using actual game information or unambiguous tournament data; observed stamps supersede defaults.
- Use a fixed viewport workbench and thumb-reachable bottom replay dock in mobile portrait, a compact landscape side pane; internal analysis/moves scrolling and one-line primary engine PV by default with explicit expansion. Preserve existing notation component and semantics; future shared GigaBoard notation is out of scope.
- Navigate previous/next game within the existing stable round or verified team-match scope, with a compact count and accessible rounded picker panel/sheet. Preserve bounded same-tab game replay/personal variation state, no cross-game conflation or redundant feed fetch.
- Measure actual layout, interaction, bounded route/provider request count, and accessibility with Chromium and WebKit. Do not claim physical VoiceOver acceptance or provider clock ticking from emulation.

## Out of scope
Favorites, notifications, multiboard, provider reconciliation, speculative whole-round prefetch, and notation redesign. Separate measured cache improvements may be admitted only on their own correctness and comparable performance evidence. No production deployment.
