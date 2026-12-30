import { useContext } from "react";
import TournamentsContext from "../context/TournamentsContext";
import GameItem from "./GameItem";
import Spinner from "./shared/Spinner";
import { gameTitle } from "../utils/parsePGN";
import Card from "./shared/Card";
import { useRouter } from "next/navigation";
import { FaBackward } from "react-icons/fa";

function GamesList({
  tour_id,
  round_id,
  filterIndexes,
}: {
  tour_id?: string;
  round_id?: string;
  /** Optional subset of gamesPGN indexes to render (team match view). */
  filterIndexes?: number[];
}) {
  const { gamesPGN, gameIndex,gameIds, roundError,roundSnapshot,curTournament,curRound,fetchRoundGames } = useContext(TournamentsContext);
  const router = useRouter();

  const effectiveTourId = tour_id || curTournament;
  const effectiveRoundId = round_id || curRound;

  const visibleIndexes =
    filterIndexes && filterIndexes.length > 0
      ? filterIndexes.filter(
          (i) => typeof i === "number" && i >= 0 && gamesPGN && i < gamesPGN.length
        )
      : (gamesPGN || []).map((_, i) => i);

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

  if(roundError&&!gamesPGN?.length)return <div className="nv-empty"><p role="status">{roundError}</p><button onClick={()=>fetchRoundGames(effectiveRoundId,effectiveTourId)}>Try again</button></div>;
  if(!roundSnapshot)return <Spinner/>;
  return !gamesPGN || gamesPGN.length === 0 ? (
    <Card>
      <div className="grid place-items-center">
        <p className="mb-4">There are currently no games in this round</p>
        <button
          onClick={() => router.back()}
          className="w-30 btn btn-primary btn-lg"
        >
          <FaBackward className="mr-2" />
          <span>Go Back</span>
        </button>
      </div>
    </Card>
  ) : (
    <div className="feedback-list">
      {visibleIndexes.map((i) => {
        const game = gamesPGN[i];
        return (
          <GameItem
            key={gameIds?.[i]??i}
            game_id={i}
            title={gameTitle(game)}
            tour_id={effectiveTourId}
            round_id={effectiveRoundId}
            focus={curRound===effectiveRoundId&&gameIndex>0&&i===targetIndex}
          />
        );
      })}
    </div>
  );
}

export default GamesList;
