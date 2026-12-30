# Chess.com results admission: December 30, 2026

## Actual observation and fix
On December 30 the existing room POST for `2026-fide-world-blitz-championships-open-finals` returned HTTP 200 (21,356 bytes, SHA-256 `ab623d129584d5e51f69c1d721daa17ff4659763336cd94f3f04f32e4b6dc6e3`). All 24 observed game sides carried positive FIDE identities; none carried account usernames. Four distinct player/FIDE identities, twelve game observations (eleven played, one unplayed), nine round slots, explicit knockout format. The scalar and nested player IDs agreed. No usable explicit Chess-results link was present. The raw observation is not redistributed.

The prior production beta results endpoint returned unsupported because of missing usernames. The candidate accepts genuine FIDE identities without manufacturing usernames, through the same installed published PlyResults 0.2.1 native WASM runtime. A local test of the **actual** observation through the production projection returned starting list 4, pairings 12, schedule 9, all experimental; standings explicitly unsupported. One local diagnostic measured 15.0 ms first view, 1.8 ms pairings, 1.1 ms schedule, not a benchmark. The committed anonymized fixture preserves factual round structure, results, identity relationships and missing usernames but replaces identifiers/names; no original provider bytes or player metadata are included.

Independent public official sources: [FIDE event](https://worldrapidandblitz.fide.com/) distinguishes Swiss and knockout stages. [Official KO table](https://s1.chess-results.com/tnr1576578.aspx?SNode=S0&art=29&flag=30&lan=1&rd=2&turdet=YES) gives the final 2.5–0.5 score. Knockout placements cannot be obtained by generic Swiss points/Sonneborn-Berger sorting (the semifinal eliminations are not distinct ranks merely because game scores differ). The adapter does not invent placements, infer a cross-provider link, or relabel observations as official results.

## Swiss coverage
The same existing room transport for `2026-fide-world-blitz-championships-open` returned 2,190 observations, 19 rounds, 233 distinct valid FIDE identities, four black observations without FIDE identities, and an explicit Chess-results link (3,649,125 bytes, SHA-256 `fbc9f0861f5cbb108b9f82b45e791f4152b7c1c4a44e22558ed7ad432`). Beta already returned official Chess-results standings with 150 typed rows, coverage unknown.

The exact existing canonical Chess-results download for tnr1562609, art=1, redirected to the allowed S2 shard and returned genuine XLSX HTTP200, SHA-256 `ac8f38532bce47ba6fab777ae462182c9a8ac528ecd053839b1172890be7026d`. Independent worksheet XML inspection counted 162 physical rows and exactly the 150 consecutive rank values 1–150; native PlyResults parsed all 150 with unknown coverage. This is a source export limit, not evidence of parser row loss. The observed Chess.com participant count cannot be silently equated to official standings coverage.

## Upstream handoff (not implemented here)
- Support canonical partial result projections when only some game identities or round references are admissible, preserving unambiguous observations and reporting quarantine/coverage. Current strict canonical API returns unsupported for inconsistent identities; do not recreate this algorithm in NVChess.
- Research authentic published knockout art=29/bracket/final placement semantics, with explicit event/section source links, forfeits and draw-odds/Armageddon handling. Do not infer ranks from game sums.
- Qualify whether official export pagination or another documented complete artifact is available, preserve source scope and distinguish missing from unobserved fields.
- If future real rooms contain only numerical internal IDs, establish their scope and stability from actual observations and add typed native identity support. They are not usernames; the present observed room does not need that extension.

No fetching behavior, provider authorization, cache or public result DTO changed, and no upstream package modified.
