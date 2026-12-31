# Align game player strips

## Why
The leading Back control offsets the top player's identity from the lower player, and differing end actions offset live clocks.

## What Changes
- Share the leading back-control slot when a round link exists, without adding a redundant control.
- Reserve equal end-action width for live clocks; retain existing single Back, Flip and Enter move controls.
- Verify geometry on both orientations and mobile without extra document overflow.

## Impact
Presentation only; no source, game or shortcut changes.
