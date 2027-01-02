"use client";
import EmptyState from "../../../../../components/shared/EmptyState";
import { useEffect, useContext } from "react";
import { useParams } from "next/navigation";
import TournamentsContext from "../../../../../context/TournamentsContext";
import PgnViewer from "../../../../../components/PgnViewer";
import {gameIndexForId} from "../../../../../lib/broadcast/game-navigation";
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

  const gameIndex=roundSnapshot?.roundId===round_id?gameIndexForId(gameIds,gameId):-1;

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

  const selected=gameIndex>=0?roundSnapshot?.games[gameIndex]:undefined;
  const noHistory=selected?.history&&selected.history!=="verified-full"&&selected.history!=="retained-stale";
  const historyLabel=selected?.history==="pairing-only"?"Pairing published; moves not available yet":selected?.history==="result-only"?"Result published; moves unavailable":"Moves unavailable";
  // Only the admitted standard played score is represented here. Non-played
  // awards/forfeits and missing or contradictory scores have no score display.
  const score=selected?.history==="result-only"?(selected.result==="1-0"?{visual:"1–0",spoken:"White 1, Black 0"}:selected.result==="0-1"?{visual:"0–1",spoken:"White 0, Black 1"}:selected.result==="1/2-1/2"?{visual:"½–½",spoken:"Draw, White one half, Black one half"}:null):null;
  return isLoadingRnd ? (
    <Spinner />
  ) : (
    <>
      {roundError&&<p className="nv-inline-status" role="status">{roundError}</p>}
      {selected?.history==="retained-stale"&&<p className="nv-inline-status" role="status">Showing last verified moves. Current history unavailable.</p>}
      {noHistory?(score?<div className="nv-empty-state nv-history-result" data-fill="true"><div role="status"><strong className="nv-history-score" aria-hidden="true">{score.visual}</strong><span className="sr-only">Result: {score.spoken}.</span><p>Moves unavailable</p></div></div>:<EmptyState kind="games" label={historyLabel} fill/>):gameIndex>=0&&gamesPGN[gameIndex]?<PgnViewer key={`${round_id}:${gameIds[gameIndex]??gameIndex}`} gameIndex={gameIndex}/>:roundSnapshot?<EmptyState kind="games" label="Game unavailable" fill/>:roundError?<EmptyState kind="error" label="Game unavailable" fill action={<button onClick={()=>fetchRoundGames(round_id,tour_id)}>Try again</button>}/>:<Spinner/>}
    </>
  );
}

export default GamePage;
