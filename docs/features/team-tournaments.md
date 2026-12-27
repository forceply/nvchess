# Team Tournaments

## Purpose

Team events (Olympiad, leagues) group round boards into team matches such as
`Israel - USA 3:1`. This document tracks how NV Chess detects team rounds,
renders the matches page, filters match games, shows the team in the game
view, and preserves list focus. Personal events are untouched: without
`WhiteTeam`/`BlackTeam` tags every round keeps the flat games list and the
board headers render exactly as before. Uses unordered-pair grouping in first-seen order.

## Team Detection

`isTeamRound(source, gamesPGN)` in `utils/broadcastTeams.ts` returns true when:

1. the tournament payload flags `teamTable === true` on the round, the
   tournament envelope, or the tour (`teamTableSourceForRound`, considering all three sources), OR
2. at least one loaded game carries both `WhiteTeam` and `BlackTeam` PGN tags
   (PGN fallback — works even when the metadata source is stale/unreachable).

## Grouping

`groupRoundByMatch(gamesPGN)` derives matches purely client-side, no network:

- Match keys are UNORDERED normalized pairs (case/whitespace only; trailing
  numbers significant, so `Uzbekistan != Uzbekistan 2`), meaning all boards
  between two teams merge into one match regardless of colour direction.
- Titles keep first-seen display order; `boardIndexes` keep original PGN
  order and are never re-sorted, so live-appended games extend existing
  matches without shifting earlier indexes.
- Board points follow the `Result` tag with correct-side attribution on
  merged pairs; any `*` board marks the match live. Scores format with a
  colon (`3:1`, `2.5:1.5`) via `formatMatchScore`/`matchTitle`.
- Games missing either team tag land in `ungroupedIndexes`, rendered as an
  `Ungrouped boards (N)` pseudo-match row.

## Pages and Routes

- Round page (`app/live/[tour_id]/[round_id]/page.tsx`) renders `MatchesList`
  for team rounds, `GamesList` otherwise.
- Match games live at `/live/[tour_id]/[round_id]/match/[match_id]`, where
  `match_id` is the index into `grouped.matches` (`matches.length` addresses
  the ungrouped pseudo-match). The page reuses `GamesList` with
  `filterIndexes={boardIndexes}` — game URLs stay global
  (`/live/.../<game_id>`), so the game view needs no changes. Invalid indexes
  render a "Match not found" card with Go Back.
- Live stream patches flow through the shared `gamesPGN` context state, so
  match lists and match games update automatically, same as the flat list.

## Team in the Game View

`pgn-viewer/pgn.ts` parses `WhiteTeam`/`BlackTeam` headers into the new
`Player.team` field (`pgn-viewer/interfaces.ts`). `pgn-viewer/view/player.ts`
renders it after the rating: `GM Fabiano, Caruana (2700) USA`. The span only
renders when the tag exists.

Player headers are also tab stops with full spoken labels, e.g.
`white player: GM, Fabiano, Caruana, 2700, USA` (absent parts skipped). The
plain span uses `tabIndex=0` + `role="group"` + `aria-label`; the Lichess-user
anchor keeps its link role and only gains the label.

## Focus Contract

Lists use the established anchor-focus pattern (`ref` + effect + 50ms
re-focus, first row focused when nothing is selected):

- `MatchesList` prefers the explicit `curMatch` context state (set when a
  match page mounts), falling back to the match holding `gameIndex`, then to
  row 0. State is only trusted for the current round and clamped to the
  current row count (live updates can change it).
- Entering a different round resets `gameIndex` (0) and `curMatch` (null) in
  the round/match page effects; same-round Back navigation keeps both, so
  match 4 → inside → Back re-focuses row 4, and game → Back re-focuses the
  game row in both flat and match-filtered lists.

## Files Involved

- `utils/broadcastTeams.ts`
- `components/MatchesList.tsx`
- `components/MatchItem.tsx`
- `components/GamesList.tsx` (`filterIndexes`, same-round focus guard)
- `app/live/[tour_id]/[round_id]/page.tsx`
- `app/live/[tour_id]/[round_id]/match/[match_id]/page.tsx`
- `context/TournamentsContext.tsx` (`curMatch`/`setCurMatch`)
- `pgn-viewer/interfaces.ts`, `pgn-viewer/pgn.ts`, `pgn-viewer/view/player.ts`
