"use client";
import RoundsList from "../../../components/RoundsList";
import { useEffect, useContext } from "react";
import TournamentsContext from "../../../context/TournamentsContext";
import { useParams } from "next/navigation";

function TournamentPage() {
  const params = useParams();
  const rawTourId = params?.tour_id;
  const tour_id = Array.isArray(rawTourId)
    ? decodeURIComponent(rawTourId[0])
    : rawTourId
    ? decodeURIComponent(rawTourId)
    : undefined;

  const {
    selectTournament,
    setPageTitle,
    getTournamentTitle,
    isLoadingTour,
    setGameIndex,
    RENDER_DEBUG,
  } = useContext(TournamentsContext);

  useEffect(() => {
    if (RENDER_DEBUG) console.log("TournamentPage useEffect is called");
    if (tour_id) {
      selectTournament(tour_id);
      setPageTitle(getTournamentTitle(tour_id));
    }
    setGameIndex(0);
  }, [tour_id]);

  return (
    <>
      <RoundsList tour_id={tour_id} />
    </>
  );
}

export default TournamentPage;
