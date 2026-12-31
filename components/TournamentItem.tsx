import { useEffect, useContext, useRef } from "react";
import PropTypes from "prop-types";
import Card from "./shared/Card";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {originFromPath,withBrowseOrigin} from "../lib/broadcast/navigation";
import TournamentsContext from "@/context/TournamentsContext";

function TournamentItem({ item, focus, showStatus=true }) {
  const origin=originFromPath(usePathname());
  const { curTournament } = useContext(TournamentsContext);
  const tournament_link = useRef(null);
  const isCurrent = curTournament == item.tour.id;

useEffect(() => {
    if (focus && tournament_link.current) {
      tournament_link.current.focus();

    }
  }, [focus]);

  return (
    <Link prefetch={false}
      ref={tournament_link}
      href={withBrowseOrigin(`/live/${encodeURIComponent(item.tour.id)}`,origin)}
      className="text-display"
      aria-current={isCurrent ? "true" : undefined}
    >
      <Card><div className="nv-event-card"><strong className="nv-card-title">{item.tour.name}</strong><small>{showStatus?(item.status==="live"?"Live · ":item.status==="upcoming"?"Upcoming · ":item.status==="finished"?"Finished · ":""):""}{item.tour.id.startsWith("chesscom:")?"Chess.com":"Lichess"}{Array.isArray(item.rounds)?(" · "+item.rounds.length+" rounds"):""}{(item.tour.startsAt||item.rounds?.[0]?.startsAt)?(" · "+new Date(item.tour.startsAt||item.rounds[0].startsAt).toLocaleDateString()):""}</small></div></Card>
    </Link>
  );
}

TournamentItem.propTypes = {
  item: PropTypes.object.isRequired,
};

export default TournamentItem;
