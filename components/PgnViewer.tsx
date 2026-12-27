import { useState, useEffect, useContext, useRef } from "react";
import TournamentsContext from "../context/TournamentsContext";
import Spinner from "./shared/Spinner";
import start from "../pgn-viewer/main";
import { Color } from "chessops";
import { ShowPlayers, ShowMoves, Ply } from "../pgn-viewer/interfaces";
import "../scss/lichess-pgn-viewer.scss";
import "../scss/nvboard.css";
import { NVBOpts } from "../pgn-viewer/nvbinterfaces";
import useStockfish from "../hooks/useStockfish";
import EngineAnalysis from "./EngineAnalysis";
import { getResult } from "../utils/parsePGN";

function PgnViewer({ gameIndex, spinner = true }) {
  const { gamesPGN, streaming, curGameUpdated, RENDER_DEBUG } =
    useContext(TournamentsContext);
  // Manage 3rd party library board rendering
  const [boardLoading, setBoardLoading] = useState(spinner);
  const [lastMove, setLastMove] = useState("");

  //const [testStreaming, setTestStreaming] = useState(true)
  // variables to control the state of PgnViewerJS library
  const boardRef = useRef(null);
  const ctrl = useRef(null);
  const curGame = useRef(gameIndex);
  const prevPgnRef = useRef<string>("");

  const statusUpdated = useRef(false);

  const {
    evaluation,
    isReady,
    startAnalysis,
    stopAnalysis,
    setDepth
  } = useStockfish();

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const lastFen = useRef("");

  const toggleAnalysis = () => {
    setIsAnalyzing(!isAnalyzing);
    if (!isAnalyzing) {
      // Start analysis immediately if enabling
      if (ctrl.current) {
        const fen = ctrl.current().curData().fen;
        lastFen.current = fen;
        startAnalysis(fen);
      }
    } else {
      stopAnalysis();
    }
  };

  useEffect(() => {
    let interval;
    if (isAnalyzing) {
      interval = setInterval(() => {
        if (ctrl.current) {
          const fen = ctrl.current().curData().fen;
          if (fen !== lastFen.current) {
            lastFen.current = fen;
            startAnalysis(fen);
          }
        }
      }, 200);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing, startAnalysis]);

  // Trigger analysis when engine becomes ready if analyzing
  useEffect(() => {
    if (isAnalyzing && isReady && ctrl.current) {
      const fen = ctrl.current().curData().fen;
      // Only trigger if we haven't analyzed this FEN yet (or if lastFen is empty/stale)
      if (fen !== lastFen.current || lastFen.current === "") {
        lastFen.current = fen;
        startAnalysis(fen);
      }
    }
  }, [isAnalyzing, isReady, startAnalysis]);

  // Detach the board document key handler on unmount so no dead
  // controller survives navigation (the rebuild path above handles
  // replacement; this covers leaving the game view entirely).
  useEffect(() => {
    return () => {
      try {
        (ctrl.current as any)?.destroy?.();
      } catch {}
    };
  }, []);

  useEffect(() => {
    if (RENDER_DEBUG) console.log("PgnViewer useEffect called");

    if (statusUpdated.current) {
      statusUpdated.current = false;
      return;
    }

    const currentPgn =
      gamesPGN && gamesPGN.length > gameIndex ? gamesPGN[gameIndex] : "";

    // If board already exists, and streaming, and this game's PGN hasn't changed, skip rebuild
    if (ctrl.current && streaming && currentPgn && prevPgnRef.current === currentPgn) {
      return;
    }
    prevPgnRef.current = currentPgn;

    // static or 1st time streaming board generation
    if (gamesPGN && gamesPGN.length > 0 && gamesPGN[gameIndex] && boardRef.current) {
      const gameResutl = getResult(gamesPGN[gameIndex]) || gamesPGN[gameIndex].trim().split(/\s+/).slice(-1)[0];

      if (RENDER_DEBUG) console.log("updating board...");

      // const showMoves: ShowMoves = 'bottom'
      const showMoves: ShowMoves = "auto";

      const showPlayers: ShowPlayers = true;

      const isLive = Boolean(streaming && gameResutl === "*");
      let curPly: Ply | "last" = isLive ? "last" : 0;
      let orientation: Color = "white";
      // set orientation the same it was before
      if (ctrl.current) orientation = ctrl.current().orientation();

      let nvbcfg: NVBOpts = {
        comments: false,
      };
      // Spinner is off at the Analyze page, so use it as an indicator that we are there
      if (!spinner) nvbcfg.comments = true;
      let cfg = {
        pgn: gamesPGN[gameIndex],
        showMoves: showMoves,
        showPlayers: showPlayers,
        initialPly: curPly,
        orientation: orientation,
        drawArrows: false,
        chessground: {
          coordinates: false,
          animation: {
            enabled: false,
          },
        },
        online: isLive,
        gameResult: gameResutl,
        nvbconfig: nvbcfg,
      };
      const boardDiv = document.createElement("div");
      boardRef.current.innerHTML = "";
      boardRef.current.appendChild(boardDiv);

      if (curGame.current !== gameIndex) {
        curGame.current = gameIndex;
      } else if (streaming && ctrl.current) {
        const lastPly = ctrl.current().game.mainline.length;
        curPly = ctrl.current().path.size();

        if (curPly === lastPly) {
          cfg.online = true;
          cfg.initialPly = "last";
        } else {
          cfg.initialPly = curPly;
        }
      }

      console.log(cfg);
      // Drop the previous board's document key handler before replacing
      // its DOM; otherwise dead controllers keep redrawing on stray keys.
      try {
        (ctrl.current as any)?.destroy?.();
      } catch {}
      ctrl.current = start(boardDiv, cfg);

      if (boardLoading) {
        if (RENDER_DEBUG) console.log("setting boardLoading to false");
        setBoardLoading(false);
      }

      // //online = true
      // //curPlay = 1

      // const newLastPlay = base.getPgn().moves.length
      // if (online && newLastPlay > curPlay) {
      //     console.log('was: ' + lastMove)
      //     const status = document.getElementById("sr-status")
      //     setLastMove('Updated: ' + status.innerText)
      //     statusUpdated.current = true
      // }

      // if (RENDER_DEBUG) console.log('updating pgnv...')
      // pgnv.current = base
    }
  }, [
    gamesPGN,
    boardRef,
    setLastMove,
    streaming,
    curGameUpdated,
    gameIndex,
    lastMove,
    spinner,
    boardLoading,
    setBoardLoading,
    RENDER_DEBUG,
  ]);

  return (
    <>
      {boardLoading && <Spinner />}
      <div ref={boardRef} className={"board"} />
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
