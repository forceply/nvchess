"use client";
import { useEffect, useContext } from "react";
import { useParams } from "next/navigation";
import TournamentsContext from "../../../../../context/TournamentsContext";
import PgnViewer from "../../../../../components/PgnViewer";
import Spinner from "../../../../../components/shared/Spinner";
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
  const gameId=Array.isArray(rawGameId)?rawGameId[0]:rawGameId;

  const {
    fetchRoundGames,
    setGameIndex,
    isLoadingRnd,
    streaming,
    gamesPGN, gameIds, roundSnapshot, roundError,
    setPageTitle,
    RENDER_DEBUG,
  } = useContext(TournamentsContext);

  const gameIndex=gameId&&/^\d+$/.test(gameId)?Number(gameId):gameIds.indexOf(gameId??"");

  useEffect(() => {
    if (RENDER_DEBUG) console.log("RoundPage useEffect is called");
    if (Number.isInteger(gameIndex)&&gameIndex>=0) {
      setGameIndex(gameIndex);
    }
    if (round_id) {
      fetchRoundGames(round_id, tour_id);
    }
  }, [round_id, tour_id]);
  useEffect(()=>{if(gameIndex>=0)setGameIndex(gameIndex)},[gameIndex,setGameIndex]);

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
      {roundError&&<p className="nv-inline-status" role="status">{roundError}</p>}
      {gameIndex>=0&&gamesPGN[gameIndex]?<PgnViewer key={`${round_id}:${gameIds[gameIndex]??gameIndex}`} gameIndex={gameIndex} backHref={tour_id&&round_id?`/live/${encodeURIComponent(tour_id)}/${encodeURIComponent(round_id)}`:undefined}/>:roundSnapshot?<p role="status">This game is not available in the current round snapshot.</p>:roundError?<div className="nv-empty"><button onClick={()=>fetchRoundGames(round_id,tour_id)}>Try again</button></div>:<Spinner/>}
    </>
  );
}

export default GamePage;
