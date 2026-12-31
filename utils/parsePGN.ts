function universalSplitPGN(pgn: string) {
  if (!pgn || typeof pgn !== "string") return [];
  let splitted = pgn.split(/\r\n\r\n|\n\n/);
  let result = splitted
    .map((item: string, i) => {
      if (i % 2 === 0 && splitted[i + 1] !== undefined) {
        return item + "\n\n\n" + splitted[i + 1];
      }
      return undefined;
    })
    .filter((item): item is string => item !== undefined);

  // remove the last element if it is empty
  const last = result[result.length - 1];
  if (!last || !last.trim()) result.pop();

  return result;
}

// simple split for lichess api pgn's format
function splitPGN(pgn: string): string[] {
  if (!pgn || typeof pgn !== "string") return [];
  const normalized = pgn.trim();
  if (!normalized) return [];

  // Split by double or triple newlines followed by [Event or [White
  const games = normalized
    .split(/(?:\r?\n){2,}(?=\[Event\s|\[White\s)/i)
    .map((item) => item.trim())
    .filter(Boolean);

  if (games.length > 0) return games;

  // Fallback to splitting on 2+ newlines
  return normalized
    .split(/(?:\r?\n){2,}/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinPGN(pgnGames: string[]): string {
  return (pgnGames || []).join("\r\n\r\n\r\n");
}

function getGameIdentifier(pgn: string): string {
  if (!pgn || typeof pgn !== "string") return "";
  const boardMatch = pgn.match(/\[Board\s+"([^"]+)"\]/i);
  const whiteMatch = pgn.match(/\[White\s+"([^"]+)"\]/i);
  const blackMatch = pgn.match(/\[Black\s+"([^"]+)"\]/i);

  const board = boardMatch ? boardMatch[1].trim() : "";
  const white = whiteMatch ? whiteMatch[1].trim().toLowerCase() : "";
  const black = blackMatch ? blackMatch[1].trim().toLowerCase() : "";

  if (white && black) {
    return board ? `b${board}:${white}_vs_${black}` : `${white}_vs_${black}`;
  }
  if (board) {
    return `board:${board}`;
  }
  const idx = pgn.indexOf("[Result");
  const hdr = idx === -1 ? pgn.split(/\r?\n\r?\n/)[0] || "" : pgn.substring(0, idx);
  return hdr.replace(/\s+/g, " ").trim();
}

function getMoveCount(pgn: string): number {
  if (!pgn || typeof pgn !== "string") return 0;
  const parts = pgn.trim().split(/\r?\n\r?\n/);
  if (parts.length <= 1) return 0;
  const movetext = parts.slice(1).join(" ");
  const moveNumberMatches = movetext.match(/\b\d+\./g);
  if (moveNumberMatches && moveNumberMatches.length > 0) {
    const lastNumStr = moveNumberMatches[moveNumberMatches.length - 1];
    const num = parseInt(lastNumStr, 10);
    const lastIdx = movetext.lastIndexOf(lastNumStr);
    const afterLast = movetext.slice(lastIdx + lastNumStr.length).trim();
    const tokens = afterLast
      .split(/\s+/)
      .filter(
        (t) =>
          t &&
          !t.startsWith("{") &&
          !t.startsWith("$") &&
          t !== "*" &&
          t !== "1-0" &&
          t !== "0-1" &&
          t !== "1/2-1/2"
      );
    return (num - 1) * 2 + tokens.length;
  }
  return 0;
}

function updatePGN(
  pgn: string | string[],
  patches: string | string[]
): string[] {
  let patchGames: string[];
  if (typeof patches === "string") patchGames = splitPGN(patches);
  else patchGames = patches || [];

  if (!pgn || pgn.length === 0) return patchGames;

  let pgnGames: string[];
  if (typeof pgn === "string") pgnGames = splitPGN(pgn);
  else pgnGames = pgn || [];

  if (patchGames.length === 0) return pgnGames;

  const patchKeys = patchGames.map(getGameIdentifier);
  const updatedArr = new Array(patchGames.length).fill(false);

  // 1. In-place update preserving exact board order
  const updPgnGames = pgnGames.map((game) => {
    const curKey = getGameIdentifier(game);
    if (!curKey) return game;
    for (let i = 0; i < patchKeys.length; i++) {
      if (patchKeys[i] && patchKeys[i] === curKey) {
        updatedArr[i] = true;
        const patchGame = patchGames[i];

        // Guard against stale or truncated stream updates downgrading an ongoing game
        const curRes = getResult(game);
        const patchRes = getResult(patchGame);
        if (curRes === "*" && patchRes === "*") {
          const curMoves = getMoveCount(game);
          const patchMoves = getMoveCount(patchGame);
          if (curMoves > 0 && patchMoves < curMoves) {
            // Existing game already has more moves — do not downgrade
            return game;
          }
        }

        return patchGame;
      }
    }
    return game;
  });

  // 2. Append only genuinely new games
  for (let i = 0; i < patchGames.length; i++) {
    if (!updatedArr[i] && patchGames[i]) {
      updPgnGames.push(patchGames[i]);
    }
  }

  return updPgnGames;
}

function getValue(line: string): string {
  let value = "";
  if (!line || typeof line !== "string") return value;

  let matches = line.match(/"(.*?)"/);
  if (matches) {
    value = matches[1];
  }
  return value;
}

function getResult(pgn: string): string {
  let result = "";
  if (!pgn || typeof pgn !== "string" || !pgn.trim()) return result;

  const lines = pgn.split("\n");
  const resultTag = "[Result";
  lines.forEach((line) => {
    if (line.startsWith(resultTag)) {
      result = getValue(line);
    }
  });

  return result;
}

function gameTitle(pgn: string, includeResult = true): string {
  let title = "";
  if (!pgn || typeof pgn !== "string" || !pgn.trim()) return "No games yet";

  const lines = pgn.split("\n");

  const whiteNameTag = "[White ";
  const blackNameTag = "[Black ";
  const whiteEloTag = "[WhiteElo";
  const blackEloTag = "[BlackElo";
  const whiteTitleTag = "[WhiteTitle";
  const blackTitleTag = "[BlackTitle";
  const resultTag = "[Result";
  const ecoTag = "[ECO";

  let whiteName = "";
  let blackName = "";
  let whiteElo = "";
  let blackElo = "";
  let whiteTitle = "";
  let blackTitle = "";
  let result = "";
  let eco = "";

  lines.forEach((line) => {
    if (line.startsWith(whiteNameTag)) whiteName = getValue(line);
    else if (line.startsWith(blackNameTag)) blackName = getValue(line);
    else if (line.startsWith(whiteEloTag)) whiteElo = " " + getValue(line);
    else if (line.startsWith(blackEloTag)) blackElo = " " + getValue(line);
    else if (line.startsWith(whiteTitleTag)) whiteTitle = getValue(line) + " ";
    else if (line.startsWith(blackTitleTag)) blackTitle = getValue(line) + " ";
    else if (line.startsWith(ecoTag)) eco = getValue(line) + " ";
    else if (line.startsWith(resultTag)) {
      result = " " + getValue(line);
      if (result === " *") result = " LIVE";
    }
  });

  if (whiteName === "" || blackName === "") return "No games yet";

  title =
    whiteTitle +
    whiteName +
    whiteElo +
    " - " +
    blackTitle +
    blackName +
    blackElo +
    (includeResult ? result : "");

  if (eco && eco !== "? ") title += " " + eco;

  return title;
}

function gameShortTitle(pgn: string, includeResult = true, shortenNames = true): string {
  let title = "";
  if (!pgn || typeof pgn !== "string" || !pgn.trim()) return "";

  const lines = pgn.split("\n");

  const whiteNameTag = "[White ";
  const blackNameTag = "[Black ";

  const whiteTitleTag = "[WhiteTitle";
  const blackTitleTag = "[BlackTitle";
  const resultTag = "[Result";

  let whiteName = "";
  let blackName = "";

  let whiteTitle = "";
  let blackTitle = "";
  let result = "";

  lines.forEach((line) => {
    if (line.startsWith(whiteNameTag)) whiteName = getValue(line);
    else if (line.startsWith(blackNameTag)) blackName = getValue(line);
    else if (line.startsWith(whiteTitleTag)) whiteTitle = getValue(line) + " ";
    else if (line.startsWith(blackTitleTag)) blackTitle = getValue(line) + " ";
    else if (line.startsWith(resultTag)) {
      result = " " + getValue(line);
      if (result === " *") result = "";
    }
  });

  if (whiteName === "" || blackName === "") return "No games yet";

  title =
    whiteTitle +
    (shortenNames ? whiteName.split(",")[0] : whiteName) +
    " - " +
    blackTitle +
    (shortenNames ? blackName.split(",")[0] : blackName) +
    (includeResult ? result : "");

  return title;
}

function validPGN(pgn: string): boolean {
  return gameTitle(pgn) !== "No games yet";
}
export {
  updatePGN,
  splitPGN,
  gameTitle,
  gameShortTitle,
  universalSplitPGN,
  validPGN,
  getResult,
  getGameIdentifier,
  getMoveCount,
};
