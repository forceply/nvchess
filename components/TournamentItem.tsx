import { useEffect, useContext, useRef } from "react";
import PropTypes from "prop-types";
import Card from "./shared/Card";
import Link from "next/link";
import TournamentsContext from "@/context/TournamentsContext";

function TournamentItem({ item, focus }) {
  const { curTournament } = useContext(TournamentsContext);
  const tournament_link = useRef(null);
  const isCurrent = curTournament == item.tour.id;

useEffect(() => {
    if (focus && tournament_link.current) {
      tournament_link.current.focus();
      const timer = setTimeout(() => {
        tournament_link.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [focus]);

  return (
    <Link
      ref={tournament_link}
      href={`/live/${encodeURIComponent(item.tour.id)}`}
      className="text-display"
      aria-current={isCurrent ? "true" : undefined}
    >
      <Card><div className="nv-event-card"><strong>{item.tour.name}</strong><small>{item.tour.id.startsWith("chesscom:")?"Chess.com":"Lichess"} · {item.rounds?.length??0} rounds</small></div></Card>
    </Link>
  );
}

TournamentItem.propTypes = {
  item: PropTypes.object.isRequired,
};

export default TournamentItem;
