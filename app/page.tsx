"use client";
import { useEffect, useContext, useMemo } from "react";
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
  const { setCurRound, setPageTitle, tournaments } =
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
      <h1 className="nv-page-title">Live broadcasts</h1>
      <TournamentsList items={liveTournaments} />
    </>
  );
}
