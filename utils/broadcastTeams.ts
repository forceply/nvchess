/**
 * Team-match grouping for broadcast team events (Olympiad, leagues).
 * Existing implementation carried over from the previous NVChess source tree.
 *
 * Pure client-side derivation from PGN WhiteTeam/BlackTeam tags —
 * no new network call. Active only for team rounds (see isTeamRound);
 * every other round keeps the flat games list.
 *
 * Normalization is case/whitespace only — trailing numbers are significant
 * (Uzbekistan != Uzbekistan 2). Match keys are UNORDERED normalized pairs,
 * so `Israel - USA` holds ALL boards between the two teams in both colour
 * directions; the title uses first-seen display order.
 */

export interface TeamMatch {
  /** Stable unordered key of the sorted normalized pair. */
  key: string;
  teamA: string;
  teamB: string;
  /** Board indexes (into the round gamesPGN array) in original order. */
  boardIndexes: number[];
  scoreA: number;
  scoreB: number;
  live: boolean;
}

export interface GroupedRound {
  matches: TeamMatch[];
  ungroupedIndexes: number[];
}

/** Read a raw PGN header value, e.g. getPgnTagValue(pgn, "WhiteTeam"). */
export function getPgnTagValue(pgn: string, tag: string): string {
  if (!pgn || typeof pgn !== "string" || !tag) return "";
  const lines = pgn.split("\n");
  const prefix = `[${tag}`;
  for (const line of lines) {
    if (line.startsWith(prefix)) {
      const matches = line.match(/"(.*?)"/);
      if (matches) return matches[1];
    }
  }
  return "";
}

/** Collapse case + whitespace runs; never strips trailing numbers. */
export function normalizeTeamName(name: string | undefined): string {
  if (!name) return "";
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Display form: trimmed with collapsed inner whitespace. */
export function displayTeamName(name: string | undefined): string {
  if (!name) return "";
  return name.replace(/\s+/g, " ").trim();
}

/** Canonical UNORDERED pair key: both colour directions merge into one match. */
export function teamMatchKey(a: string, b: string): string {
  const [first, second] = a <= b ? [a, b] : [b, a];
  return first + "" + second;
}

/** Board points contributed by one Result tag. */
export function resultPoints(result: string | undefined): {
  white: number;
  black: number;
  live: boolean;
} {
  const r = (result || "").trim();
  if (r === "1-0") return { white: 1, black: 0, live: false };
  if (r === "0-1") return { white: 0, black: 1, live: false };
  if (r === "1/2-1/2" || r === "1/2 - 1/2" || r === "½-½") {
    return { white: 0.5, black: 0.5, live: false };
  }
  return { white: 0, black: 0, live: true };
}

/**
 * Group round games (PGN strings) into team matches (UNORDERED pairs);
 * games missing either team tag go ungrouped.
 */
export function groupRoundByMatch(gamesPGN: string[]): GroupedRound {
  const byKey = new Map<
    string,
    { teamA: string; teamB: string; boardIndexes: number[] }
  >();
  const ungroupedIndexes: number[] = [];
  (gamesPGN || []).forEach((game, index) => {
    const whiteDisplay = displayTeamName(getPgnTagValue(game, "WhiteTeam"));
    const blackDisplay = displayTeamName(getPgnTagValue(game, "BlackTeam"));
    if (!whiteDisplay || !blackDisplay || normalizeTeamName(whiteDisplay)===normalizeTeamName(blackDisplay)) {
      ungroupedIndexes.push(index);
      return;
    }
    const key = teamMatchKey(
      normalizeTeamName(whiteDisplay),
      normalizeTeamName(blackDisplay)
    );
    let entry = byKey.get(key);
    if (!entry) {
      entry = {
        teamA: whiteDisplay,
        teamB: blackDisplay,
        boardIndexes: [],
      };
      byKey.set(key, entry);
    }
    entry.boardIndexes.push(index);
  });
  const matches: TeamMatch[] = [];
  byKey.forEach((entry, key) => {
    let scoreA = 0;
    let scoreB = 0;
    let live = false;
    const normA = normalizeTeamName(entry.teamA);
    entry.boardIndexes.forEach((boardIndex) => {
      // Merged pair: attribute points to the correct side — a board where
      // teamA played Black credits teamA with the BLACK points.
      const pts = resultPoints(getPgnTagValue(gamesPGN[boardIndex], "Result"));
      if (pts.live) live = true;
      const whiteIsA =
        normalizeTeamName(
          displayTeamName(getPgnTagValue(gamesPGN[boardIndex], "WhiteTeam"))
        ) === normA;
      scoreA += whiteIsA ? pts.white : pts.black;
      scoreB += whiteIsA ? pts.black : pts.white;
    });
    matches.push({
      key,
      teamA: entry.teamA,
      teamB: entry.teamB,
      boardIndexes: [...entry.boardIndexes],
      scoreA,
      scoreB,
      live,
    });
  });
  // Round order, not alphabetical: Map insertion follows first-seen board
  // order in the round PGNs, and boardIndexes inside each match keep
  // original PGN order (board 1..N). Never re-sort.
  return { matches, ungroupedIndexes };
}

/** Format a team score with a colon, trimming trailing .0 (3:1, 2.5:1.5). */
export function formatMatchScore(a: number, b: number): string {
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(n));
  return fmt(a) + ":" + fmt(b);
}

/** Row title for a match, e.g. "Israel - USA 3:1". */
export function matchTitle(match: TeamMatch): string {
  return `${match.teamA} - ${match.teamB} ${formatMatchScore(
    match.scoreA,
    match.scoreB
  )}`;
}

export type TeamTableSource = {
  roundTeamTable?: unknown;
  itemTeamTable?: unknown;
  tourTeamTable?: unknown;
};

/**
 * Team-round gate: true when the tournament payload flags teamTable on the
 * round, the tournament envelope, or the tour — OR when at least one loaded
 * game carries both WhiteTeam and BlackTeam tags (PGN fallback, works even
 * when the metadata source is stale or unreachable).
 */
export function isTeamRound(
  source: TeamTableSource,
  gamesPGN: string[]
): boolean {
  if (
    source.roundTeamTable === true ||
    source.itemTeamTable === true ||
    source.tourTeamTable === true
  ) {
    return true;
  }
  return (gamesPGN || []).some(
    (game) =>
      displayTeamName(getPgnTagValue(game, "WhiteTeam")) !== "" &&
      displayTeamName(getPgnTagValue(game, "BlackTeam")) !== ""
  );
}

/**
 * Resolve teamTable flags for a round from the tournaments payload,
 * considering round detail, tournament envelope and tour.
 */
export function teamTableSourceForRound(
  tournaments: any[],
  tourId: string | undefined,
  roundId: string | undefined
): TeamTableSource {
  if (!tourId || !roundId) return {};
  for (const item of tournaments || []) {
    if (item?.tour?.id !== tourId) continue;
    const rounds = item?.rounds || [];
    const round = rounds.find((r: any) => r?.id === roundId);
    return {
      roundTeamTable: (round as any)?.teamTable,
      itemTeamTable: (item as any)?.teamTable,
      tourTeamTable: (item?.tour as any)?.teamTable,
    };
  }
  return {};
}
