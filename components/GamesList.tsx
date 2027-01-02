import EmptyState from "./shared/EmptyState";
import { useContext,useRef } from "react";
import TournamentsContext from "../context/TournamentsContext";
import GameItem from "./GameItem";
import Spinner from "./shared/Spinner";
import { GameIdentityMemo } from "../lib/viewer/playerIdentity";

function GamesList({
  tour_id,
  round_id,
  filterIndexes,
  teamColors=false,teamLeft,
}: {
  tour_id?: string;
  round_id?: string;
  /** Optional subset of gamesPGN indexes to render (team match view). */
  filterIndexes?: number[];
  teamColors?: boolean;
  teamLeft?:string;
}) {
  const { gamesPGN, gameIndex,gameIds, roundError,roundSnapshot,curTournament,curRound,fetchRoundGames } = useContext(TournamentsContext);

  const effectiveTourId = tour_id || curTournament;
  const effectiveRoundId = round_id || curRound;

  const visibleIndexes =
    filterIndexes && filterIndexes.length > 0
      ? filterIndexes.filter(
          (i) => typeof i === "number" && i >= 0 && gamesPGN && i < gamesPGN.length
        )
      : (gamesPGN || []).map((_, i) => i);

  const memo=useRef(new GameIdentityMemo());
  memo.current.keep(gameIds||[]);
  const items=visibleIndexes.map(index=>({index,identity:memo.current.read(gameIds?.[index],gamesPGN[index])}));
  // Focus preservation: keep the selected game focused when returning
  // (browser Back), but only trust gameIndex for the current round.
  const targetIndex =
    curRound === effectiveRoundId &&
    typeof gameIndex === "number" &&
    visibleIndexes.includes(gameIndex)
      ? gameIndex
      : visibleIndexes.length > 0
        ? visibleIndexes[0]
        : 0;

  if(roundError&&!gamesPGN?.length)return <EmptyState kind="error" label={roundError} fill action={<button onClick={()=>fetchRoundGames(effectiveRoundId,effectiveTourId)}>Try again</button>}/>;
  if(!roundSnapshot)return <Spinner/>;
  return !gamesPGN || gamesPGN.length === 0 ? (
    <EmptyState kind="games" label="No games yet" fill/>
  ) : (
    <div className="nv-list nv-game-list" data-has-eco={items.some(item=>Boolean(item.identity.eco))} role="list">
      {items.map(({index:i,identity}) => {
        return (
          <div role="listitem" key={gameIds?.[i]??i}><GameItem
            game_id={i}
            identity={identity}
            showColors={teamColors}
            teamLeft={teamLeft}
            history={roundSnapshot?.games?.[i]?.history}
            result={roundSnapshot?.games?.[i]?.result}
            tour_id={effectiveTourId}
            round_id={effectiveRoundId}
            focus={curRound===effectiveRoundId&&gameIndex>0&&i===targetIndex}
          /></div>
        );
      })}
    </div>
  );
}

export default GamesList;
