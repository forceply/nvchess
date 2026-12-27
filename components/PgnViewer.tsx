"use client";

import React, {
  useState,
  useEffect,
  useContext,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { Chessboard, useChessGame } from "gigaboard";
import { cburnett } from "gigaboard/pieces/cburnett";
import { brown } from "gigaboard/themes/brown";
import TournamentsContext from "../context/TournamentsContext";
import Spinner from "./shared/Spinner";
import useStockfish from "../hooks/useStockfish";
import EngineAnalysis from "./EngineAnalysis";
import { getResult } from "../utils/parsePGN";
import {
  parseViewerGame,
  getParentPath,
  getPathAtMainlinePly,
  getNextPath,
  canStepTo,
  type ViewerGame,
  type ViewerMoveNode,
  type ViewerMoveData,
} from "../lib/viewer/pgnParser";
import {
  buildBoardDescription,
  buildNavSquares,
  formatClock,
  formatMoveAnnouncement,
  formatPlayerAriaLabel,
  type BoardColor,
  type NVBOpts,
} from "../lib/viewer/nvAnnouncer";
import {
  createStepwiseScroll,
  startEventRepeater,
  shouldSuppressViewerKeyNav,
} from "../lib/viewer/gestures";
import "../scss/lichess-pgn-viewer.scss";
import "../scss/nvboard.css";

interface PgnViewerProps {
  gameIndex: number;
  spinner?: boolean;
}

function PgnViewer({ gameIndex, spinner = true }: PgnViewerProps) {
  const { gamesPGN, streaming, curGameUpdated, RENDER_DEBUG } =
    useContext(TournamentsContext);

  const currentPgn =
    gamesPGN && gamesPGN.length > gameIndex ? gamesPGN[gameIndex] || "" : "";

  const gameResult = useMemo(() => {
    if (!currentPgn) return "*";
    return (
      getResult(currentPgn) ||
      currentPgn.trim().split(/\s+/).slice(-1)[0] ||
      "*"
    );
  }, [currentPgn]);

  const isLive = Boolean(streaming && gameResult === "*");

  const nvbConfig: NVBOpts = useMemo(
    () => ({
      comments: !spinner,
    }),
    [spinner]
  );

  const game: ViewerGame | null = useMemo(() => {
    if (!currentPgn) return null;
    return parseViewerGame(currentPgn, "https://lichess.org");
  }, [currentPgn]);

  const [currentPath, setCurrentPath] = useState<string>("");
  const [orientation, setOrientation] = useState<BoardColor>("white");
  const [pane, setPane] = useState<"board" | "menu" | "pgn">("board");
  const [statusText, setStatusText] = useState<string>("");

  const containerRef = useRef<HTMLDivElement>(null);
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const movesRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  const prevGameIndexRef = useRef<number | null>(null);
  const prevPgnRef = useRef<string>("");
  const prevMainlineLenRef = useRef<number>(0);
  const currentPathRef = useRef<string>(currentPath);
  const gameRef = useRef<ViewerGame | null>(game);
  const autoScrollRequestedRef = useRef<boolean>(false);

  currentPathRef.current = currentPath;
  gameRef.current = game;

  // Persistent MIT GigaBoard model synced declaratively via positionFen
  const boardModel = useChessGame();

  // Derive active node/data from currentPath
  const activeNode = useMemo(() => {
    if (!game || !currentPath) return null;
    return game.nodeByPath.get(currentPath) || null;
  }, [game, currentPath]);

  const curFen = activeNode
    ? activeNode.data.fen
    : game?.initial.fen ||
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const curTurn: BoardColor = activeNode
    ? activeNode.data.turn
    : game?.initial.turn || "white";
  const curClocks = activeNode
    ? activeNode.data.clocks
    : game?.initial.clocks || {};

  // Stockfish engine analysis
  const { evaluation, isReady, startAnalysis, stopAnalysis } = useStockfish();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const lastAnalyzedFenRef = useRef("");

  const toggleAnalysis = useCallback(() => {
    setIsAnalyzing((prev) => {
      const next = !prev;
      if (next) {
        lastAnalyzedFenRef.current = curFen;
        startAnalysis(curFen);
      } else {
        stopAnalysis();
      }
      return next;
    });
  }, [curFen, startAnalysis, stopAnalysis]);

  useEffect(() => {
    if (isAnalyzing && isReady && curFen !== lastAnalyzedFenRef.current) {
      lastAnalyzedFenRef.current = curFen;
      startAnalysis(curFen);
    }
  }, [isAnalyzing, isReady, curFen, startAnalysis]);

  // Helper to announce a position/move into #sr-status
  const announceForPath = useCallback(
    (targetGame: ViewerGame, path: string, resultStr: string, cfg: NVBOpts) => {
      const node = path ? targetGame.nodeByPath.get(path) : undefined;
      if (!node) {
        setStatusText("Initial position");
        return;
      }
      const d = node.data;
      const moveColor: "w" | "b" = d.turn === "black" ? "w" : "b";
      const lastMainlinePath =
        targetGame.mainline.length > 0
          ? targetGame.mainline[targetGame.mainline.length - 1].data.path
          : "";
      const text = formatMoveAnnouncement({
        ply: d.ply,
        color: moveColor,
        san: d.san,
        uci: d.uci,
        promotion: d.promotion,
        check: d.check,
        comments: d.comments,
        lastMove: path === lastMainlinePath,
        gameResult: resultStr,
        config: cfg,
      });
      setStatusText(text);
    },
    []
  );

  // Sync game loads & live-stream updates while preserving orientation and user ply
  useEffect(() => {
    if (!game || !currentPgn) return;

    const isSameGame = prevGameIndexRef.current === gameIndex;
    if (isSameGame && streaming && prevPgnRef.current === currentPgn) {
      return;
    }

    const oldMainlineLen = prevMainlineLenRef.current;
    const oldPath = currentPathRef.current;

    prevGameIndexRef.current = gameIndex;
    prevPgnRef.current = currentPgn;
    prevMainlineLenRef.current = game.mainline.length;

    let nextPath = "";
    let shouldAnnounce = false;

    if (!isSameGame) {
      // Fresh game selected
      nextPath = isLive ? getPathAtMainlinePly(game, "last") : "";
      shouldAnnounce = isLive;
      setPane("board");
      if (isLive) {
        setTimeout(() => {
          statusRef.current?.focus();
        }, 0);
      }
    } else if (streaming) {
      // Live update for the same game
      const oldPly = oldPath
        ? oldPath.split(".").filter((seg) => !seg.startsWith("v")).length
        : 0;
      const wasAtLastPly = oldPly >= oldMainlineLen;
      if (wasAtLastPly) {
        nextPath = getPathAtMainlinePly(game, "last");
        shouldAnnounce = true;
      } else {
        // Keep user's exact inspection ply without interrupting speech
        nextPath = game.nodeByPath.has(oldPath)
          ? oldPath
          : getPathAtMainlinePly(game, oldPly);
        shouldAnnounce = false;
      }
    } else {
      nextPath = isLive ? getPathAtMainlinePly(game, "last") : "";
      shouldAnnounce = isLive;
    }

    autoScrollRequestedRef.current = true;
    setCurrentPath(nextPath);
    if (shouldAnnounce) {
      announceForPath(game, nextPath, gameResult, nvbConfig);
    } else if (!isSameGame) {
      setStatusText("");
    }
  }, [
    game,
    currentPgn,
    gameIndex,
    streaming,
    curGameUpdated,
    isLive,
    gameResult,
    nvbConfig,
    announceForPath,
    RENDER_DEBUG,
  ]);

  const toPath = useCallback(
    (nextPath: string, focusContainer = true) => {
      const g = gameRef.current;
      if (!g) return;
      setCurrentPath(nextPath);
      setPane("board");
      autoScrollRequestedRef.current = true;
      announceForPath(g, nextPath, gameResult, nvbConfig);
      if (focusContainer) {
        containerRef.current?.focus();
      }
    },
    [announceForPath, gameResult, nvbConfig]
  );

  const goTo = useCallback(
    (to: "first" | "prev" | "next" | "last", focusContainer = true) => {
      const g = gameRef.current;
      if (!g) return;
      const cur = currentPathRef.current;
      let target = cur;
      if (to === "first") target = "";
      else if (to === "prev") target = getParentPath(cur);
      else if (to === "next") target = getNextPath(g, cur);
      else if (to === "last") target = getPathAtMainlinePly(g, "last");
      toPath(target, focusContainer);
    },
    [toPath]
  );

  const flipBoard = useCallback(() => {
    setOrientation((prev) => (prev === "white" ? "black" : "white"));
    setPane("board");
  }, []);

  // Global document keyboard shortcuts (100% parity with legacy pgn-viewer/main.ts)
  useEffect(() => {
    const onDocumentKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "[") goTo("prev");
      else if (e.key === "ArrowDown" || e.key === "]") goTo("next");
      else if (e.key === "Backspace") goTo("first");
      else if (e.key === "Dead") goTo("last");
      else if (e.key === "Shift") {
        statusRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onDocumentKeyDown, false);
    return () => {
      document.removeEventListener("keydown", onDocumentKeyDown, false);
    };
  }, [goTo]);

  // Viewer-scoped keyboard shortcuts (ArrowLeft, ArrowRight, f)
  const handleViewerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (shouldSuppressViewerKeyNav(e.nativeEvent)) return;
      if (e.key === "ArrowLeft") goTo("prev");
      else if (e.key === "ArrowRight") goTo("next");
      else if (e.key === "f") flipBoard();
    },
    [goTo, flipBoard]
  );

  // Non-touch mouse wheel stepwise scrolling over board
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el || typeof window === "undefined" || "ontouchstart" in window) {
      return;
    }
    const onWheel = createStepwiseScroll((e: WheelEvent, scroll: boolean) => {
      e.preventDefault();
      if (e.deltaY > 0 && scroll) goTo("next", false);
      else if (e.deltaY < 0 && scroll) goTo("prev", false);
    });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [goTo]);

  // Auto-scroll active move into view in move list
  useEffect(() => {
    if (!autoScrollRequestedRef.current || !movesRef.current) return;
    autoScrollRequestedRef.current = false;
    const cont = movesRef.current;
    const target = cont.querySelector<HTMLElement>(".current");
    if (!target) {
      cont.scrollTop = currentPath === "" ? 0 : 99999;
      return;
    }
    cont.scrollTop =
      target.offsetTop - cont.offsetHeight / 2 + target.offsetHeight;
  }, [currentPath, game]);

  // Accessible board description & orientation-aware 64-square navigation list
  const boardDesc = useMemo(() => buildBoardDescription(curFen), [curFen]);
  const navSquares = useMemo(
    () => buildNavSquares(curFen, orientation),
    [curFen, orientation]
  );

  // PGN download URL when PGN pane is open
  const pgnDownloadUrl = useMemo(() => {
    if (pane !== "pgn" || !currentPgn || typeof window === "undefined") {
      return "";
    }
    const blob = new Blob([currentPgn], { type: "text/plain" });
    return window.URL.createObjectURL(blob);
  }, [pane, currentPgn]);

  useEffect(() => {
    return () => {
      if (pgnDownloadUrl) {
        window.URL.revokeObjectURL(pgnDownloadUrl);
      }
    };
  }, [pgnDownloadUrl]);

  const renderPlayerStrip = (side: "top" | "bottom") => {
    if (!game) return null;
    const color: BoardColor =
      side === "bottom"
        ? orientation
        : orientation === "white"
        ? "black"
        : "white";
    const player = game.players[color];
    const ariaLabel = formatPlayerAriaLabel(color, player);
    const clock = curClocks[color];

    const personContent = (
      <>
        {player.title && (
          <span className="lpv__player__title">{player.title}</span>
        )}
        <span className="lpv__player__name">{player.name}</span>
        {player.rating && (
          <span className="lpv__player__rating">({player.rating})</span>
        )}
        {player.team && (
          <span className="lpv__player__team"> {player.team}</span>
        )}
      </>
    );

    return (
      <div className={`lpv__player lpv__player--${side}`}>
        {player.isLichessUser && player.name ? (
          <a
            className="lpv__player__person ulpt user-link"
            href={`https://lichess.org/@/${player.name}`}
            aria-label={ariaLabel}
          >
            {personContent}
          </a>
        ) : (
          <span
            className="lpv__player__person"
            tabIndex={0}
            role="group"
            aria-label={ariaLabel}
          >
            {personContent}
          </span>
        )}
        {typeof clock !== "undefined" && (
          <div
            className={`lpv__player__clock${color === curTurn ? " active" : ""}`}
            aria-description={`${color} time`}
            tabIndex={0}
          >
            {formatClock(clock)}
          </div>
        )}
      </div>
    );
  };

  const renderDirButton = (
    to: "first" | "prev" | "next" | "last",
    icon: string
  ) => {
    const disabled =
      pane === "board" && game ? !canStepTo(game, currentPath, to) : false;
    return (
      <button
        type="button"
        className={`lpv__controls__goto lpv__controls__goto--${to} lpv__fbt icon icon-${icon}${
          disabled ? " disabled" : ""
        }`}
        title={`${to} move`}
        tabIndex={0}
        onMouseDown={(e) => {
          e.preventDefault();
          startEventRepeater(() => goTo(to), "mousedown");
        }}
        onTouchStart={(e) => {
          e.preventDefault();
          startEventRepeater(() => goTo(to), "touchstart");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            goTo(to);
          }
        }}
      />
    );
  };

  const renderMoveSpan = (move: ViewerMoveData) => {
    const isCurrent = currentPath === move.path;
    const isAncestor =
      currentPath !== "" &&
      currentPath !== move.path &&
      currentPath.startsWith(`${move.path}.`);
    const classes = [
      isCurrent ? "current" : "",
      isAncestor ? "ancestor" : "",
      move.nags.includes(1) ? "good" : "",
      move.nags.includes(2) ? "mistake" : "",
      move.nags.includes(3) ? "brilliant" : "",
      move.nags.includes(4) ? "blunder" : "",
      move.nags.includes(5) ? "interesting" : "",
      move.nags.includes(6) ? "inaccuracy" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <span
        key={move.path}
        role="button"
        data-path={move.path}
        className={`nv-move ${classes}`}
        onMouseDown={() => toPath(move.path)}
      >
        {move.san}
      </span>
    );
  };

  const renderVariationMoves = (startNode: ViewerMoveNode): React.ReactNode[] => {
    const els: React.ReactNode[] = [];
    let node: ViewerMoveNode | undefined = startNode;
    let variations: ViewerMoveNode[] = [];

    if (node.data.ply % 2 === 0) {
      const turnNum = Math.floor((node.data.ply - 1) / 2) + 1;
      els.push(
        <span key={`vidx-${node.data.path}`} className="nv-index">
          {turnNum}...
        </span>
      );
    }

    while (node) {
      const m = node.data;
      if (m.ply % 2 === 1) {
        const turnNum = Math.floor((m.ply - 1) / 2) + 1;
        els.push(
          <span key={`idx-${m.path}`} className="nv-index">
            {turnNum}.
          </span>
        );
      }
      els.push(renderMoveSpan(m));
      m.comments.forEach((c, idx) =>
        els.push(
          <span key={`c-${m.path}-${idx}`} className="nv-comment">
            {c}
          </span>
        )
      );
      variations.forEach((v, vIdx) => {
        els.push(
          <span key={`p-open-${m.path}-${vIdx}`} className="nv-paren">
            (
          </span>,
          ...renderVariationMoves(v),
          <span key={`p-close-${m.path}-${vIdx}`} className="nv-paren">
            )
          </span>
        );
      });
      variations = node.children.slice(1);
      node = node.children[0];
    }

    return els;
  };

  const renderMoveList = () => {
    if (!game) return null;
    const els: React.ReactNode[] = [];

    game.initial.comments.forEach((c, idx) => {
      els.push(
        <span key={`init-c-${idx}`} className="nv-comment">
          {c}
        </span>
      );
    });

    let node: ViewerMoveNode | undefined = game.rootChildren[0];
    let variations: ViewerMoveNode[] = game.rootChildren.slice(1);

    if (game.initial.turn === "black" && game.mainline[0]) {
      els.push(
        <span key="init-idx" className="nv-index">
          {game.initial.fullmoves}.
        </span>,
        <span key="init-empty" className="nv-move empty">
          ...
        </span>
      );
    }

    while (node) {
      const m = node.data;
      const oddMove = m.ply % 2 === 1;
      const turnNum = Math.floor((m.ply - 1) / 2) + 1;
      if (oddMove) {
        els.push(
          <span key={`idx-${m.path}`} className="nv-index">
            {turnNum}.
          </span>
        );
      }
      els.push(renderMoveSpan(m));

      const addEmpty =
        oddMove &&
        (variations.length > 0 || m.comments.length > 0) &&
        node.children.length > 0;
      if (addEmpty) {
        els.push(
          <span key={`empty1-${m.path}`} className="nv-move empty">
            ...
          </span>
        );
      }

      m.comments.forEach((c, idx) => {
        els.push(
          <span key={`c-${m.path}-${idx}`} className="nv-comment">
            {c}
          </span>
        );
      });

      variations.forEach((v, vIdx) => {
        els.push(
          <div key={`var-${m.path}-${vIdx}`} className="nv-variation">
            {v.data.startingComments.map((c, cIdx) => (
              <span key={`sc-${v.data.path}-${cIdx}`} className="nv-comment">
                {c}
              </span>
            ))}
            {renderVariationMoves(v)}
          </div>
        );
      });

      if (addEmpty) {
        els.push(
          <span key={`idx2-${m.path}`} className="nv-index">
            {turnNum}.
          </span>,
          <span key={`empty2-${m.path}`} className="nv-move empty">
            ...
          </span>
        );
      }

      variations = node.children.slice(1);
      node = node.children[0];
    }

    return els;
  };

  const isLoading = spinner && !game;

  return (
    <>
      {isLoading && <Spinner />}
      <div className="board">
        {game && (
          <>
            {/* Authoritative screen-reader status & board description (100% legacy parity) */}
            <div id="nvboard" className="sr-only">
              <div
                ref={statusRef}
                id="sr-status"
                aria-live="polite"
                role="status"
                tabIndex={0}
                className="sr-only"
              >
                {statusText}
              </div>
              <h2 className="sr-only">Board Description</h2>
              <div id="nvboard-desc" className="sr-only">
                <div>
                  <h3>White Pieces</h3>
                  {boardDesc.white.map((piece, idx) => (
                    <p key={`w-${idx}`}>{piece}</p>
                  ))}
                </div>
                <div>
                  <h3>Black Pieces</h3>
                  {boardDesc.black.map((piece, idx) => (
                    <p key={`b-${idx}`}>{piece}</p>
                  ))}
                </div>
              </div>
            </div>

            <div
              ref={containerRef}
              className={`lpv lpv--moves-auto lpv--players${
                pane !== "board" ? " lpv--menu" : ""
              }`}
              onKeyDown={handleViewerKeyDown}
            >
              {renderPlayerStrip("top")}

              <div
                ref={boardContainerRef}
                className="lpv__board"
                onClick={() => containerRef.current?.focus()}
              >
                {/* Orientation-aware 64-square screen-reader navigation layer */}
                <div id="nvboard-nav" className="sr-only">
                  {navSquares.map((sq) => (
                    <div
                      key={sq.id}
                      id={sq.id}
                      className="nvboard-square"
                    >
                      {sq.text}
                    </div>
                  ))}
                </div>

                {/* Visual MIT GigaBoard isolated from assistive tech to prevent double speech or ARIA grid collisions */}
                <div aria-hidden="true" className="nv-gigaboard-wrap">
                  <Chessboard
                    game={boardModel}
                    positionFen={curFen}
                    orientation={orientation}
                    pieces={cburnett}
                    theme={brown}
                    showCoordinates={false}
                    viewOnly={true}
                    sound={false}
                    haptics={false}
                    animation={{ durationMs: 0 }}
                  />
                </div>
              </div>

              {renderPlayerStrip("bottom")}

              <div className="lpv__controls">
                {pane !== "board" && renderDirButton("first", "step-backward")}
                {renderDirButton("prev", "left-open")}
                <button
                  type="button"
                  className={`lpv__fbt lpv__controls__menu icon${
                    pane !== "board" ? " active" : " icon-ellipsis-vert"
                  }`}
                  title="Toggle Menu"
                  tabIndex={0}
                  onClick={() =>
                    setPane((prev) => (prev === "board" ? "menu" : "board"))
                  }
                >
                  {pane === "board" ? undefined : "X"}
                </button>
                {renderDirButton("next", "right-open")}
                {pane !== "board" && renderDirButton("last", "step-forward")}
              </div>

              <div className="lpv__side">
                <div ref={movesRef} className="lpv__moves">
                  {renderMoveList()}
                </div>
              </div>

              {pane === "menu" && (
                <div className="lpv__menu lpv__pane">
                  <button
                    type="button"
                    className="lpv__menu__entry lpv__menu__flip lpv__fbt"
                    onClick={flipBoard}
                  >
                    Flip the board
                  </button>
                  <button
                    type="button"
                    className="lpv__menu__entry lpv__menu__pgn lpv__fbt"
                    onClick={() =>
                      setPane((prev) => (prev === "pgn" ? "board" : "pgn"))
                    }
                  >
                    Get PGN
                  </button>
                  {game.metadata.externalLink && (
                    <a
                      className="lpv__menu__entry lpv__fbt"
                      href={game.metadata.externalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {game.metadata.isLichess
                        ? "View on Lichess"
                        : "View on site"}
                    </a>
                  )}
                </div>
              )}

              {pane === "pgn" && (
                <div className="lpv__pgn lpv__pane">
                  <a
                    className="lpv__pgn__download lpv__fbt"
                    href={pgnDownloadUrl}
                    download={`${game.title}.pgn`}
                    tabIndex={0}
                  >
                    Download
                  </a>
                  <textarea
                    className="lpv__pgn__text"
                    readOnly
                    value={currentPgn}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <EngineAnalysis
        evaluation={evaluation}
        isReady={isReady}
        isAnalyzing={isAnalyzing}
        toggleAnalysis={toggleAnalysis}
      />
    </>
  );
}

export default PgnViewer;
