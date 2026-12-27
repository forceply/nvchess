export interface NVBOpts {
  pieces?: boolean;
  files?: boolean;
  comments?: boolean;
  colors?: boolean;
  signs?: boolean;
}

export interface PlayerInfo {
  name?: string;
  title?: string;
  rating?: number;
  team?: string;
  isLichessUser?: boolean;
}

export type BoardColor = "white" | "black";

const FILES = "abcdefgh";
const SAN_PIECE_SYMBOLS = "NBRQK";

const FILE_MAP_EXPLICIT: Record<string, string> = {
  a: "Anna",
  b: "Bella",
  c: "Cesar",
  d: "David",
  e: "Eva",
  f: "Felix",
  g: "Gustav",
  h: "Hektor",
};

const PIECE_MAP_EXPLICIT_ENG: Record<string, string> = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

const COLOR_MAP_EXPLICIT_ENG: Record<"w" | "b", string> = {
  b: "Black",
  w: "White",
};

const DESC_ORDER = ["k", "q", "r", "b", "n", "p"] as const;

export interface BoardDescription {
  white: string[];
  black: string[];
}

export interface NavSquare {
  id: string;
  text: string;
}

/**
 * Parse the piece placement portion of a FEN string into a map of square -> { type, color }.
 */
export function parseFenPlacement(
  fen: string
): Map<string, { type: string; color: "w" | "b" }> {
  const pieces = new Map<string, { type: string; color: "w" | "b" }>();
  if (!fen) return pieces;

  const placement = fen.trim().split(/\s+/)[0] || "";
  const ranks = placement.split("/");

  for (let rIdx = 0; rIdx < Math.min(8, ranks.length); rIdx++) {
    const rankNum = 8 - rIdx;
    let fileIdx = 0;
    for (const ch of ranks[rIdx]) {
      if (ch >= "1" && ch <= "8") {
        fileIdx += parseInt(ch, 10);
      } else if (fileIdx < 8) {
        const lower = ch.toLowerCase();
        if (lower in PIECE_MAP_EXPLICIT_ENG) {
          const color: "w" | "b" = ch < "a" ? "w" : "b";
          const square = `${FILES[fileIdx]}${rankNum}`;
          pieces.set(square, { type: lower, color });
        }
        fileIdx++;
      }
    }
  }

  return pieces;
}

/**
 * Build `#nvboard-desc` piece lists matching the exact pre-migration order (k, q, r, b, n, p)
 * and phrasing ("<Piece> at <square>").
 */
export function buildBoardDescription(fen: string): BoardDescription {
  const pieces = parseFenPlacement(fen);
  const grouped: Record<"w" | "b", Record<string, string[]>> = {
    w: {},
    b: {},
  };

  pieces.forEach((piece, square) => {
    const label = `${PIECE_MAP_EXPLICIT_ENG[piece.type]} at ${square}`;
    if (!grouped[piece.color][piece.type]) {
      grouped[piece.color][piece.type] = [];
    }
    grouped[piece.color][piece.type].push(label);
  });

  const white: string[] = [];
  const black: string[] = [];

  for (const pt of DESC_ORDER) {
    if (grouped.w[pt]) white.push(...grouped.w[pt]);
    if (grouped.b[pt]) black.push(...grouped.b[pt]);
  }

  return { white, black };
}

/**
 * Build `#nvboard-nav` 64-square entries in orientation order, matching pre-migration
 * empty ("e4") and occupied ("White Pawn at e4") labels.
 */
export function buildNavSquares(
  fen: string,
  orientation: BoardColor
): NavSquare[] {
  const pieces = parseFenPlacement(fen);
  const squares: NavSquare[] = [];

  for (let i = 1; i <= 8; i++) {
    const rank = orientation === "white" ? 9 - i : i;
    for (let j = 0; j < 8; j++) {
      const file = orientation === "black" ? 7 - j : j;
      const sq = `${FILES[file]}${rank}`;
      const piece = pieces.get(sq);
      const text = piece
        ? `${COLOR_MAP_EXPLICIT_ENG[piece.color]} ${PIECE_MAP_EXPLICIT_ENG[piece.type]} at ${sq}`
        : sq;
      squares.push({ id: sq, text });
    }
  }

  return squares;
}

/**
 * Format the spoken move announcement for `#sr-status`, preserving exact 1:1 parity
 * with legacy `nvBoard.announceMove`.
 */
export function formatMoveAnnouncement(args: {
  ply: number;
  color: "w" | "b";
  san?: string;
  uci?: string;
  promotion?: string;
  check?: boolean;
  comments?: string[];
  lastMove?: boolean;
  gameResult?: string;
  config?: NVBOpts;
}): string {
  const {
    ply,
    color,
    uci,
    promotion,
    check = false,
    comments = [],
    lastMove = false,
    gameResult = "*",
    config = {},
  } = args;
  let san = args.san || "";

  if (!ply || !san || !uci) {
    return "Initial position";
  }

  const num = Math.round(ply / 2);

  if (
    !config.pieces &&
    !config.files &&
    !config.comments &&
    !config.colors &&
    !config.signs
  ) {
    if (san === "O-O") san = "0-0";
    else if (san === "O-O-O") san = "0-0-0";
    let shortMove = color === "w" ? `${num}. ${san}` : san;
    if (lastMove) {
      shortMove += gameResult !== "*" ? ` ${gameResult}` : "";
    }
    return shortMove;
  }

  let move = "";
  const castles = san === "O-O" || san === "O-O-O";
  const piece =
    SAN_PIECE_SYMBOLS.indexOf(san.charAt(0)) !== -1
      ? san.charAt(0).toLowerCase()
      : "p";
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const capture = san.indexOf("x") !== -1;
  const cleanedSan = san.replace(/[+#!?]+$/, "");
  const promotionPiece = promotion
    ? promotion.toLowerCase()
    : cleanedSan.includes("=")
    ? cleanedSan.slice(-1).toLowerCase()
    : undefined;
  const mate = check && san.indexOf("#") !== -1;

  move += `${num}. ${COLOR_MAP_EXPLICIT_ENG[color]}`;
  if (!castles) {
    move += ` ${PIECE_MAP_EXPLICIT_ENG[piece]}`;
    move += ` from ${FILE_MAP_EXPLICIT[from.charAt(0)]} ${from.charAt(1)} `;
    move += capture ? "captures " : "to ";
    move += `${FILE_MAP_EXPLICIT[to.charAt(0)]} ${to.charAt(1)} `;
    move +=
      promotionPiece && PIECE_MAP_EXPLICIT_ENG[promotionPiece]
        ? `promotes to ${PIECE_MAP_EXPLICIT_ENG[promotionPiece]} `
        : "";
  } else {
    move += san === "O-O" ? "castles short " : "castles long ";
  }
  move += mate ? "mate" : check ? "check" : "";

  if (comments && comments.length > 0) {
    comments.forEach((comment) => {
      move += ` ${comment}`;
    });
  }

  if (lastMove) {
    move += gameResult !== "*" ? ` ${gameResult}` : "";
  }

  return move;
}

/**
 * Format clock seconds matching legacy `pgn-viewer/view/player.ts`.
 */
export function formatClock(seconds: number | undefined): string {
  if (!seconds && seconds !== 0) return "-";
  const date = new Date(seconds * 1000);
  const pad2 = (num: number) => (num < 10 ? "0" : "") + num;
  const baseStr = `${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}`;
  return seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${baseStr}` : baseStr;
}

/**
 * Format tab-stoppable player aria-label matching legacy `pgn-viewer/view/player.ts`.
 */
export function formatPlayerAriaLabel(
  color: BoardColor,
  player: PlayerInfo
): string {
  const parts = [
    player.title,
    player.name,
    player.rating ? String(player.rating) : undefined,
    player.team,
  ].filter((p): p is string => Boolean(p));
  return parts.length > 0 ? `${color} player: ${parts.join(", ")}` : `${color} player`;
}
