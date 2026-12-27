"use client";

import { useContext } from "react";
import TournamentItem from "./TournamentItem";
import TournamentsContext from "../context/TournamentsContext";
import Spinner from "./shared/Spinner";

function TournamentsList({ items }) {
  const { curTournament, tournaments, isLoadingTour } =
    useContext(TournamentsContext);

  const list = items || tournaments;

  const targetIndex =
    curTournament && list
      ? list.findIndex((item) => item.tour && item.tour.id === curTournament)
      : -1;

  const effectiveTarget = targetIndex >= 0 ? targetIndex : 0;

  if (!isLoadingTour && (!list || list.length === 0))
    return <p>There are currently no tournaments</p>;

  return isLoadingTour ? (
    <Spinner />
  ) : (
    <div className="feedback-list">
      {list.map((item, i) => (
        <TournamentItem
          key={item.tour.id}
          item={item}
          focus={item.focus || i === effectiveTarget}
        />
      ))}
    </div>
  );
}

export default TournamentsList;
