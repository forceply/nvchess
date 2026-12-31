"use client";
import { useEffect, useContext, useMemo, useState } from "react";
import BrowseSearch from "../components/BrowseSearch";
import TournamentsList from "../components/TournamentsList";
import TournamentsContext from "../context/TournamentsContext";
import { deriveClientStatus } from "../utils/broadcastStatus";

function getStartAt(item) {
  const roundStarts = (item.rounds || [])
    .map((r) => (typeof r.startsAt === "number" ? r.startsAt : null))
    .filter((v) => v !== null);
  if (roundStarts.length > 0) return Math.min(...roundStarts);
  return typeof item.tour?.startsAt === "number" ? item.tour.startsAt : 0;
}

export default function Home() {
  const [query,setQuery]=useState("");
  const { setCurRound, setPageTitle, tournaments, isLoadingTour, chesscomCoverage } =
    useContext(TournamentsContext);

  useEffect(() => {
    setPageTitle("Live Broadcasts");
    // Zero the current round id
    setCurRound("");
  }, [setCurRound, setPageTitle]);

  const liveTournaments = useMemo(() => {
    return (tournaments || [])
      .filter((item) => deriveClientStatus(item) === "live")
      .sort((a, b) => getStartAt(b) - getStartAt(a));
  }, [tournaments]);

  return (
    <>
      <BrowseSearch title="Live broadcasts" label="Search broadcasts" value={query} onChange={setQuery}/>
      {!isLoadingTour&&chesscomCoverage&&
        (chesscomCoverage==="fresh"
          ? !liveTournaments.some(item=>item.tour?.id?.startsWith("chesscom:"))&&<p className="nv-page-caption" role="status">Chess.com: no live broadcasts.</p>
          : <p className="nv-page-caption" role="status">Chess.com catalogue {chesscomCoverage==="stale"?"is stale":chesscomCoverage==="partial"?"is partially available":"is unavailable"}.</p>)}
      <TournamentsList items={liveTournaments} query={query} />
    </>
  );
}
