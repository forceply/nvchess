"use client";
import { useState, useEffect, useContext } from "react";
import PgnViewer from "../../components/PgnViewer";
import GamesList from "../../components/GamesSelect";
import UploadPGN from "../../components/UploadPGN";
import TournamentsContext from "../../context/TournamentsContext";

function AnalyzePage() {
  const [gameIndex, setGameIndex] = useState(0);
  const { setStreaming, setCurRound, setPageTitle } =
    useContext(TournamentsContext);

  useEffect(() => {
    // update page title
    setPageTitle("Analyze");
    // Turn off streaming if it was on before
    setStreaming(false);
    // Purge save last round id
    setCurRound("");
  }, [setStreaming, setCurRound, setPageTitle]);

  function selectHandler(selectedGame) {
    setGameIndex(selectedGame.target.value);
  }

  return (
    <>
      <UploadPGN />
      <GamesList gameIndex={gameIndex} selectHandler={selectHandler} />
      <PgnViewer gameIndex={gameIndex} spinner={false} />
    </>
  );
}

export default AnalyzePage;
