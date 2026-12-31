"use client";
import Link from "next/link";
import { useEffect, useContext } from "react";
import TournamentsContext from "../../../../context/TournamentsContext";
import { useParams } from "next/navigation";
import GamesList from "../../../../components/GamesList";
import MatchesList from "../../../../components/MatchesList";
import Spinner from "../../../../components/shared/Spinner";
import {
  isTeamRound,
  teamTableSourceForRound,
} from "../../../../utils/broadcastTeams";

function RoundPage() {
  const params = useParams();
  const rawTourId = params?.tour_id;
  const rawRoundId = params?.round_id;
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

  const {
    isLoadingTour,
    isLoadingRnd,
    fetchRoundGames,
    setPageTitle,
    getRoundTitle,
    setGameIndex,
    setCurMatch,
    curRound,
    gamesPGN,
    tournaments,
    RENDER_DEBUG,
  } = useContext(TournamentsContext);

  useEffect(() => {
    if (round_id) {
      // Entering a different round resets the selected game and match, so
      // stale indexes from another round can't mis-focus the lists.
      // Returning to the same round (browser Back) keeps them for restore.
      if (curRound && curRound !== round_id) {
        setGameIndex(0);
        setCurMatch(null);
      }
      setPageTitle(getRoundTitle(round_id));
      if (RENDER_DEBUG) console.log("RoundPage useEffect is called");
      fetchRoundGames(round_id, tour_id);
    }
  }, [round_id, tour_id]);

  const teamEvent = isTeamRound(
    teamTableSourceForRound(tournaments, tour_id, round_id),
    gamesPGN
  );

  return isLoadingTour || isLoadingRnd ? (
    <Spinner />
  ) : (
    <section className="nv-event-hub"><Link prefetch={false} className="nv-back-link" href={`/live/${encodeURIComponent(tour_id||"")}`}>← Tournament</Link><h1 className="nv-page-title">{getRoundTitle(round_id)||"Round"}</h1>
      {teamEvent ? (
        <MatchesList tour_id={tour_id} round_id={round_id} />
      ) : (
        <GamesList tour_id={tour_id} round_id={round_id} />
      )}
    </section>
  );
}

export default RoundPage;
