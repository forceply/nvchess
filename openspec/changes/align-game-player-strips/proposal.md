# Align game player strips

## Why
The leading Back control offsets the top player's identity from the lower player, and differing end actions offset live clocks.

## What Changes
- Replace the general game-route navbar with a contextual Back and Home logo toolbar; no added row or duplicated player names. Show the result centrally on desktop and beside the board on constrained mobile widths.
- Reserve equal end-action width for live clocks; retain existing single Back, Flip and Enter move controls.
- Verify geometry on both orientations and mobile without extra document overflow.

## Impact
Presentation only; no source, game or shortcut changes.
