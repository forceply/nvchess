"use client";
import { useEffect, useContext, useMemo, useState } from "react";
import BrowseSearch from "../../components/BrowseSearch";
import TournamentsList from "../../components/TournamentsList";
import TournamentsContext from "../../context/TournamentsContext";
import { deriveClientStatus } from "../../utils/broadcastStatus";

function getStartAt(item) {
  const roundStarts = (item.rounds || [])
    .map((r) => (typeof r.startsAt === "number" ? r.startsAt : null))
    .filter((v) => v !== null);
  if (roundStarts.length > 0) return Math.min(...roundStarts);
  return typeof item.tour?.startsAt === "number" ? item.tour.startsAt : 0;
}

export default function FuturePage() {
  const [query,setQuery]=useState("");
  const { setCurRound, setPageTitle, tournaments, isLoadingTour, chesscomCoverageByStatus } =
    useContext(TournamentsContext);

  useEffect(() => {
    setPageTitle("Future Broadcasts");
    setCurRound("");
  }, [setCurRound, setPageTitle]);

  const upcoming = useMemo(() => {
    return (tournaments || [])
      .filter((item) => deriveClientStatus(item) === "upcoming")
      .sort((a, b) => getStartAt(a) - getStartAt(b));
  }, [tournaments]);

  return (
    <>
      <BrowseSearch title="Upcoming broadcasts" label="Search broadcasts" value={query} onChange={setQuery}/>
      {!isLoadingTour&&chesscomCoverageByStatus?.upcoming&&chesscomCoverageByStatus.upcoming!=="fresh"&&
        <details className="nv-page-caption"><summary>Broadcast source details</summary><p>Chess.com upcoming catalogue {chesscomCoverageByStatus.upcoming==="stale"?"may be stale":chesscomCoverageByStatus.upcoming==="partial"?"has incomplete entries":"is unavailable"}.</p></details>}
      <TournamentsList items={upcoming} query={query} />
    </>
  );
}
