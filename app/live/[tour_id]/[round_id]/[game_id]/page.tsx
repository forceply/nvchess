"use client";
import { useEffect, useContext } from "react";
import { useParams, useRouter } from "next/navigation";
import TournamentsContext from "../../../../../context/TournamentsContext";
import PgnViewer from "../../../../../components/PgnViewer";
import Spinner from "../../../../../components/shared/Spinner";
import Stream from "../../../../../components/Stream";
import { gameShortTitle } from "../../../../../utils/parsePGN";

function GamePage() {
  const params = useParams();
  const rawTourId = params?.tour_id;
  const rawRoundId = params?.round_id;
  const rawGameId = params?.game_id;

  const tour_id = Array.isArray(rawTourId)
    ? decodeURIComponent(rawTourId[0])
    : rawTourId
    ? decodeURIComponent(rawTourId)
    : undefined;
  const round_id = Array.isArray(rawRoundId)
    ? decodeURIComponent(rawRoundId[0])
    : rawRoundId
    ? decodeURIComponent(rawRoundId)
    : undefined;
  const gameIndex = Array.isArray(rawGameId)
    ? Number(rawGameId[0])
    : Number(rawGameId);

  const {
    fetchRoundGames,
    setGameIndex,
    isLoadingRnd,
    streaming,
    gamesPGN,
    setPageTitle,
    RENDER_DEBUG,
  } = useContext(TournamentsContext);

  const router = useRouter();

  useEffect(() => {
    if (RENDER_DEBUG) console.log("RoundPage useEffect is called");
    if (Number.isFinite(gameIndex)) {
      setGameIndex(gameIndex);
    }
    if (round_id) {
      fetchRoundGames(round_id, tour_id);
    }
  }, [gameIndex, round_id, tour_id]);

  useEffect(() => {
    if (
      Number.isFinite(gameIndex) &&
      gamesPGN &&
      gamesPGN.length > gameIndex &&
      gamesPGN[gameIndex]
    ) {
      setPageTitle(gameShortTitle(gamesPGN[gameIndex]));
    }
  }, [gamesPGN, gameIndex, setPageTitle]);

  return isLoadingRnd ? (
    <Spinner />
  ) : (
    <>
      {streaming && round_id && <Stream round={round_id} />}
      <PgnViewer gameIndex={gameIndex} />
    </>
  );
}

export default GamePage;
