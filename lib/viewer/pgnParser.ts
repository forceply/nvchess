import { Chess, INITIAL_FEN } from "gigachess/chessjs";
import { parsePgn, type PgnMove } from "gigachess/pgn";
import type { BoardColor, PlayerInfo } from "./nvAnnouncer";
import {gameClockControl,type GameClockControl} from "./initialClock";

export interface Clocks {
  white?: number;
  black?: number;
}

export interface ClockSample {seconds:number;reportedAtPly:number;}
export type ClockSamples=Partial<Record<BoardColor,ClockSample>>;

export interface ParsedComments {
  texts: string[];
  clock?: number;
  emt?: number;
}

export interface ViewerInitialData {
  path: string;
  ply: number;
  fen: string;
  turn: BoardColor;
  fullmoves: number;
  check: boolean;
  comments: string[];
  clocks: Clocks;
  clockSamples?: ClockSamples;
}

export interface ViewerMoveData {
  path: string;
  ply: number;
  san: string;
  uci: string;
  from: string;
  to: string;
  promotion?: string;
  fen: string;
  turn: BoardColor;
  check: boolean;
  comments: string[];
  startingComments: string[];
  nags: number[];
  clocks: Clocks;
  clockSamples?: ClockSamples;
  emt?: number;
}

export interface ViewerMoveNode {
  data: ViewerMoveData;
  children: ViewerMoveNode[];
}

export interface ViewerMetadata {
  externalLink?: string;
  isLichess: boolean;
  gameClockControl: GameClockControl;
  timeControl?: {
    initial: number;
    increment: number;
  };
}

export interface ViewerGame {
  initial: ViewerInitialData;
  rootChildren: ViewerMoveNode[];
  mainline: ViewerMoveNode[];
  /** True only when the actual PGN parsed successfully and contained no moves. */
  noOfficialMoves: boolean;
  nodeByPath: Map<string, ViewerMoveNode>;
  players: {
    white: PlayerInfo;
    black: PlayerInfo;
  };
  metadata: ViewerMetadata;
  hasPlayerName: boolean;
  title: string;
}

/**
 * Parse PGN comment strings, extracting `[%clk H:MM:SS]` (and Chess.com `[%clk MM:SS]`
 * normalized to `0:MM:SS`) and `[%emt ...]` while stripping command tags from visible text.
 */
export function parseViewerComments(strings: string[]): ParsedComments {
  const texts: string[] = [];
  let clock: number | undefined;
  let emt: number | undefined;

  for (const raw of strings) {
    if (!raw) continue;
    // Normalize [%clk MM:SS] to [%clk 0:MM:SS]
    const normalized = raw.replace(
      /\[%clk\s+(\d{1,2}):(\d{2})\]/gi,
      (_m, mins, secs) => `[%clk 0:${String(mins).padStart(2, "0")}:${secs}]`
    );

    const clkMatch = raw.match(
      /\[%clk\s+(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d+))?\]/i
    );
    if (clkMatch) {
      const hours = parseInt(clkMatch[1] || "0", 10);
      const mins = parseInt(clkMatch[2], 10);
      const secs = parseInt(clkMatch[3], 10);
      const total=hours*3600+mins*60+secs+(clkMatch[4]?Number("0."+clkMatch[4]):0);
      if(secs<60&&(!clkMatch[1]||mins<60)&&Number.isFinite(total)&&total<=7*24*3600)clock=total;
    }

    const emtMatch = normalized.match(
      /\[%emt\s+(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.\d+)?\]/i
    );
    if (emtMatch) {
      const hours = parseInt(emtMatch[1] || "0", 10);
      const mins = parseInt(emtMatch[2], 10);
      const secs = parseInt(emtMatch[3], 10);
      emt = hours * 3600 + mins * 60 + secs;
    }

    // Strip [%clk ...], [%emt ...], [%cal ...], [%csl ...], [%eval ...] tags from spoken/shown comments
    const cleaned = normalized
      .replace(/\[%(?:clk|emt|cal|csl|eval)\s+[^\]]*\]/gi, "")
      .trim();
    if (cleaned) {
      texts.push(cleaned);
    }
  }

  return { texts, clock, emt };
}

function makeClocks(prev: Clocks, turnAfterMove: BoardColor, clk?: number): Clocks {
  if (clk === undefined) return { ...prev };
  return turnAfterMove === "white"
    ? { ...prev, black: clk }
    : { ...prev, white: clk };
}

function parseFullmoves(fen: string): number {
  const parts = fen.trim().split(/\s+/);
  const parsed = parseInt(parts[5] || "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function safeCreateChess(fen?: string): Chess {
  if (fen) {
    try {
      return new Chess(fen);
    } catch {
      // Fallback to standard starting position on malformed FEN
    }
  }
  return new Chess(INITIAL_FEN);
}

function buildMoveList(
  startFen: string,
  pgnMoves: PgnMove[],
  parentPath: string,
  initialClocks: Clocks,
  initialClockSamples:ClockSamples,
  metadata: ViewerMetadata,
  nodeByPath: Map<string, ViewerMoveNode>
): ViewerMoveNode[] {
  if (!pgnMoves || pgnMoves.length === 0) return [];

  const chess = safeCreateChess(startFen);
  let clocks: Clocks = { ...initialClocks };
  let clockSamples:ClockSamples={...initialClockSamples};
  const rootNodes: ViewerMoveNode[] = [];
  let prevNode: ViewerMoveNode | null = null;

  for (let i = 0; i < pgnMoves.length; i++) {
    const pgnMove = pgnMoves[i];
    const fenBefore = chess.fen();
    const clocksBefore = { ...clocks };
    const samplesBefore={...clockSamples};

    let played = null;
    try {
      played = chess.move(pgnMove.san);
    } catch {
      played = null;
    }
    if (!played) {
      // Stop this branch on first illegal move (matches legacy chessops behavior)
      break;
    }

    const afterFen = chess.fen();
    const turnAfter: BoardColor = chess.turn() === "w" ? "white" : "black";
    const fullmovesAfter = chess.moveNumber();
    const ply = (fullmovesAfter - 1) * 2 + (turnAfter === "white" ? 0 : 1);

    const parsedComments = parseViewerComments(pgnMove.comments || []);
    const parsedStarting = parseViewerComments(pgnMove.startingComments || []);

    clocks = makeClocks(clocks, turnAfter, parsedComments.clock);
    if(parsedComments.clock!==undefined)clockSamples={...clockSamples,[turnAfter==="white"?"black":"white"]:{seconds:parsedComments.clock,reportedAtPly:ply}};
    if (ply < 2 && metadata.timeControl) {
      clocks = {
        white: metadata.timeControl.initial,
        black: metadata.timeControl.initial,
        ...clocks,
      };
    }

    const stepPath =
      i === 0
        ? parentPath
          ? `${parentPath}.0`
          : "0"
        : `${prevNode!.data.path}.0`;

    const uci = `${played.from}${played.to}${played.promotion || ""}`;
    const node: ViewerMoveNode = {
      data: {
        path: stepPath,
        ply,
        san: played.san,
        uci,
        from: played.from,
        to: played.to,
        promotion: played.promotion,
        fen: afterFen,
        turn: turnAfter,
        check: chess.isCheck(),
        comments: parsedComments.texts,
        startingComments: parsedStarting.texts,
        nags: pgnMove.nags || [],
        clocks: { ...clocks },
        clockSamples:{...clockSamples},
        emt: parsedComments.emt,
      },
      children: [],
    };

    nodeByPath.set(stepPath, node);

    if (prevNode === null) {
      rootNodes.push(node);
    } else {
      prevNode.children.push(node);
    }

    // Attach RAV variations as sibling alternatives to `node` (children of `prevNode`, or rootNodes)
    if (pgnMove.variations && pgnMove.variations.length > 0) {
      for (let vIdx = 0; vIdx < pgnMove.variations.length; vIdx++) {
        const varTree = pgnMove.variations[vIdx];
        const varBasePath = prevNode
          ? `${prevNode.data.path}.v${vIdx + 1}`
          : `v${vIdx + 1}`;
        const varNodes = buildMoveList(
          fenBefore,
          varTree.moves,
          varBasePath,
          clocksBefore,
          samplesBefore,
          metadata,
          nodeByPath
        );
        if (varNodes.length > 0) {
          if (prevNode === null) {
            rootNodes.push(varNodes[0]);
          } else {
            prevNode.children.push(varNodes[0]);
          }
        }
      }
    }

    prevNode = node;
  }

  return rootNodes;
}

function makeMetadata(
  headers: Map<string, string>,
  lichess: string | false
): ViewerMetadata {
  const site = headers.get("gameurl")??headers.get("site");
  const clockControl=gameClockControl(headers.get("timecontrol"));
  const timeControl=clockControl.state==="known"?clockControl.value:undefined;
  return {
    externalLink: site && /^https?:\/\//i.test(site) ? site : undefined,
    isLichess: Boolean(lichess && site?.startsWith(lichess)),
    timeControl,gameClockControl:clockControl,
  };
}

function makePlayers(
  headers: Map<string, string>,
  metadata: ViewerMetadata
): { white: PlayerInfo; black: PlayerInfo } {
  const makePlayer = (color: BoardColor): PlayerInfo => {
    const name = headers.get(color);
    const eloRaw = headers.get(`${color}elo`);
    const rating = eloRaw ? parseInt(eloRaw, 10) || undefined : undefined;
    return {
      name,
      title: headers.get(`${color}title`),
      rating,
      team: headers.get(`${color}team`) || undefined,
      isLichessUser:
        metadata.isLichess &&
        Boolean(name?.match(/^[a-z0-9][a-z0-9_-]{0,28}[a-z0-9]$/i)),
    };
  };

  return {
    white: makePlayer("white"),
    black: makePlayer("black"),
  };
}

/**
 * Parse a single-game PGN string into a structured `ViewerGame` backed by `gigachess`.
 */
export function parseViewerGame(
  pgn: string,
  lichess: string | false = "https://lichess.org"
): ViewerGame {
  const res = parsePgn(pgn || "*");
  const tree = res.ok
    ? res.value
    : { headers: new Map<string, string>(), moves: [] as PgnMove[] };

  const headers = new Map<string, string>();
  tree.headers.forEach((value, key) => {
    headers.set(key.toLowerCase(), value);
  });

  const startFen = headers.get("fen") || INITIAL_FEN;
  const startChess = safeCreateChess(startFen);
  const canonicalStartFen = startChess.fen();
  const metadata = makeMetadata(headers, lichess);

  // Extract any game-level starting comments attached to the first move
  const initialCommentStrings =
    tree.moves.length > 0 && tree.moves[0].startingComments
      ? tree.moves[0].startingComments
      : [];
  const initialComments = parseViewerComments(initialCommentStrings);

  const initialClocks: Clocks = {
    white: metadata.timeControl?.initial ?? initialComments.clock,
    black: metadata.timeControl?.initial ?? initialComments.clock,
  };

  const initial: ViewerInitialData = {
    path: "",
    ply: 0,
    fen: canonicalStartFen,
    turn: startChess.turn() === "w" ? "white" : "black",
    fullmoves: parseFullmoves(canonicalStartFen),
    check: startChess.isCheck(),
    comments: initialComments.texts,
    clocks: initialClocks,
    clockSamples:{},
  };

  const nodeByPath = new Map<string, ViewerMoveNode>();
  const rootChildren = buildMoveList(
    canonicalStartFen,
    tree.moves,
    "",
    initialClocks,
    {},
    metadata,
    nodeByPath
  );

  // Walk mainline (always children[0])
  const mainline: ViewerMoveNode[] = [];
  let cursor: ViewerMoveNode | undefined = rootChildren[0];
  while (cursor) {
    mainline.push(cursor);
    cursor = cursor.children[0];
  }

  const players = makePlayers(headers, metadata);
  const hasPlayerName = Boolean(
    (players.white.name && players.white.name !== "?") ||
      (players.black.name && players.black.name !== "?")
  );
  const title = hasPlayerName
    ? `${players.white.name || "?"} - ${players.black.name || "?"}`
    : "game";

  return {
    initial,
    rootChildren,
    mainline,noOfficialMoves:res.ok&&tree.moves.length===0,
    nodeByPath,
    players,
    metadata,
    hasPlayerName,
    title,
  };
}

export function getParentPath(path: string): string {
  if (!path) return "";
  const idx = path.lastIndexOf(".");
  return idx === -1 ? "" : path.slice(0, idx);
}

export function getPathAtMainlinePly(
  game: ViewerGame,
  ply: number | "last"
): string {
  if (game.mainline.length === 0) return "";
  if (ply === "last") {
    return game.mainline[game.mainline.length - 1].data.path;
  }
  if (ply <= 0) return "";
  const target = Math.min(ply, game.mainline.length);
  return game.mainline[target - 1].data.path;
}

export function getNextPath(game: ViewerGame, currentPath: string): string {
  if (!currentPath) {
    return game.rootChildren[0]?.data.path || "";
  }
  const node = game.nodeByPath.get(currentPath);
  return node?.children[0]?.data.path || currentPath;
}

export function canStepTo(
  game: ViewerGame,
  currentPath: string,
  to: "first" | "prev" | "next" | "last"
): boolean {
  if (to === "first" || to === "prev") {
    return currentPath !== "";
  }
  if (!currentPath) {
    return game.rootChildren.length > 0;
  }
  const node = game.nodeByPath.get(currentPath);
  return Boolean(node?.children[0]);
}
