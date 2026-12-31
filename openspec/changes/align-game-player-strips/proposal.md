# Align game player strips

## Why
The leading Back control offsets the top player's identity from the lower player, and differing end actions offset live clocks.

## What Changes
- Replace the general nested broadcast-route navbar with a contextual Back and Home logo toolbar; no added row or duplicated player names. Tournament, round, and match pages share the same contextual toolbar; top-level browsing retains category navigation. The parent link carries an explicit originating category, with safe known-event status fallback on direct links. Show the result centrally on desktop and beside the board on constrained mobile widths.
- Reserve equal end-action width for live clocks; retain existing single Back, Flip and Enter move controls.
- Verify geometry on both orientations and mobile without extra document overflow.

## Impact
Presentation only; no source, game or shortcut changes.

Archive presentation remains independent of the current catalogue; real archive retrieval errors or database fallback remain explicit without unrelated Chess.com status notices.
