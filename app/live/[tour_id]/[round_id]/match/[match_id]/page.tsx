"use client";
import Link from "next/link";
import { useEffect, useContext } from "react";
import TournamentsContext from "../../../../../../context/TournamentsContext";
import { useParams, useRouter } from "next/navigation";
import GamesList from "../../../../../../components/GamesList";
import Spinner from "../../../../../../components/shared/Spinner";
import Card from "../../../../../../components/shared/Card";
import { FaBackward } from "react-icons/fa";
import {
  groupRoundByMatch,
  matchTitle,
} from "../../../../../../utils/broadcastTeams";

function MatchPage() {
  const params = useParams();
  const rawTourId = params?.tour_id;
  const rawRoundId = params?.round_id;
  const rawMatchId = params?.match_id;
  const tour_id = Array.isArray(rawTourId) ? rawTourId[0] : rawTourId;
  const round_id = Array.isArray(rawRoundId) ? rawRoundId[0] : rawRoundId;
  const rawMatch = Array.isArray(rawMatchId) ? rawMatchId[0] : rawMatchId;
  const matchIndex = Number(rawMatch);

  const {
    isLoadingTour,
    isLoadingRnd,
    fetchRoundGames,
    setPageTitle,
    setGameIndex,
    setCurMatch,
    curRound,
    gamesPGN,roundSnapshot,roundError,
    RENDER_DEBUG,
  } = useContext(TournamentsContext);

  const router = useRouter();

  useEffect(() => {
    if (round_id) {
      // Same-round returns (browser Back) keep gameIndex/curMatch for focus
      // restore; a different round resets them. Remember the opened match so
      // the matches list re-focuses this row when navigating back.
      if (curRound && curRound !== round_id) {
        setGameIndex(0);
        setCurMatch(
          Number.isFinite(matchIndex) && matchIndex >= 0 ? matchIndex : null
        );
      } else if (Number.isFinite(matchIndex) && matchIndex >= 0) {
        setCurMatch(matchIndex);
      }
      if (RENDER_DEBUG) console.log("MatchPage useEffect is called");
      fetchRoundGames(round_id, tour_id);
    }
  }, [round_id, tour_id]);

  const grouped = groupRoundByMatch(gamesPGN || []);
  const isUngroupedRow =
    Number.isFinite(matchIndex) &&
    matchIndex === grouped.matches.length &&
    grouped.ungroupedIndexes.length > 0;
  const match =
    Number.isFinite(matchIndex) &&
    matchIndex >= 0 &&
    matchIndex < grouped.matches.length
      ? grouped.matches[matchIndex]
      : null;
  const boardIndexes = match
    ? match.boardIndexes
    : isUngroupedRow
      ? grouped.ungroupedIndexes
      : [];
  const title = match
    ? matchTitle(match)
    : isUngroupedRow
      ? `Ungrouped boards (${grouped.ungroupedIndexes.length})`
      : "";

  useEffect(() => {
    if (title) {
      setPageTitle(title);
    }
  }, [title, setPageTitle]);

  if (isLoadingTour || isLoadingRnd) {
    return <Spinner />;
  }

  if(!roundSnapshot&&roundError)return <div className="nv-empty"><p role="status">{roundError}</p><button onClick={()=>fetchRoundGames(round_id,tour_id)}>Try again</button></div>;
  if(!roundSnapshot)return <Spinner/>;
  if (!match && !isUngroupedRow) {
    return (
      <Card>
        <div className="grid place-items-center">
          <p className="mb-4">Match not found in this round</p>
          <button
            onClick={() => router.back()}
            className="nv-action nv-action-primary"
          >
            <FaBackward className="mr-2" />
            <span>Go Back</span>
          </button>
        </div>
      </Card>
    );
  }

  return (
    <section className="nv-event-hub"><Link prefetch={false} className="nv-back-link" href={`/live/${tour_id}/${round_id}`}>← Round</Link><h1 className="nv-page-title">{title}</h1>
      <GamesList
        tour_id={tour_id}
        round_id={round_id}
        filterIndexes={boardIndexes}
      />
    </section>
  );
}

export default MatchPage;
