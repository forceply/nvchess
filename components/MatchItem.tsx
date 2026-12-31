"use client";
import { useEffect, useRef, useContext } from "react";
import Link from "next/link";
import {validOrigin,withBrowseOrigin} from "../lib/broadcast/navigation";
import Card from "./shared/Card";
import { useParams,useSearchParams } from "next/navigation";
import TournamentsContext from "../context/TournamentsContext";

function MatchItem({
  match_id,
  title,
  live,
  focus,
  tour_id: tourIdProp,
  round_id: roundIdProp,
}: {
  match_id: number;
  title: string;
  live?: boolean;
  focus?: boolean;
  tour_id?: string;
  round_id?: string;
}) {
  const params = useParams();
  const origin=validOrigin(useSearchParams().get("from"));
  const rawTourId = params?.tour_id;
  const rawRoundId = params?.round_id;
  const tourIdFromParam = Array.isArray(rawTourId) ? rawTourId[0] : rawTourId;
  const roundIdFromParam = Array.isArray(rawRoundId) ? rawRoundId[0] : rawRoundId;

  const { curTournament, curRound, tournaments } = useContext(TournamentsContext);

  let resolvedRoundId = roundIdProp || roundIdFromParam || curRound;
  const parentTour = (tournaments || []).find((t: any) =>
    t?.rounds?.some((r: any) => r?.id === resolvedRoundId)
  );
  let resolvedTourId = tourIdProp || tourIdFromParam || curTournament || parentTour?.tour?.id;

  if (typeof window !== "undefined") {
    const parts = window.location.pathname.split("/").filter(Boolean);
    if (parts[0] === "live") {
      if (!resolvedTourId && parts[1]) {
        resolvedTourId = parts[1];
      }
      if (!resolvedRoundId && parts[2]) {
        resolvedRoundId = parts[2];
      }
    }
  }

  const match_link = useRef<HTMLAnchorElement>(null);

  const linkText = `${match_id + 1}. ${title}${live ? " LIVE" : ""}`;

  useEffect(() => {
    if (focus && match_link.current) {
      match_link.current.focus();

    }
  }, [focus]);

  const matchHref =
    resolvedTourId && resolvedRoundId ? `/live/${resolvedTourId}/${resolvedRoundId}/match/${match_id}` : "#";

  return (
    <Link prefetch={false}
      ref={match_link}
      href={withBrowseOrigin(matchHref,origin)}
      className="text-display nv-match-link"
    >
      <Card className="card">
        <span className="nv-card-index">{match_id+1}</span><span className="nv-card-title">{title}</span>{live&&<span className="nv-live-badge">Live</span>}
      </Card>
    </Link>
  );
}

export default MatchItem;
