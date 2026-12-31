"use client";
import Link from "next/link";
import RoundsList from "../../../components/RoundsList";
import TournamentResults from "../../../components/TournamentResults";
import type {ResultView} from "../../../lib/results/contracts";
import { useEffect, useContext, useState } from "react";
import TournamentsContext from "../../../context/TournamentsContext";
import { useParams } from "next/navigation";

function TournamentPage() {
  const params = useParams();
  const [view,setView]=useState<"rounds"|ResultView>("rounds");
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
    <section className="nv-event-hub"><Link prefetch={false} className="nv-back-link" href="/">← Broadcasts</Link>
      <h1 className="nv-page-title">{getTournamentTitle(tour_id)||"Tournament"}</h1>
      <nav aria-label="Tournament views" className="nv-event-views">
        {([['rounds','Rounds'],['standings','Standings'],['pairings','Pairings'],['starting_list','Starting list'],['schedule','Schedule']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}
      </nav>
      {view==='rounds'?<RoundsList tour_id={tour_id}/>:tour_id?<TournamentResults key={tour_id+":"+view} tourId={tour_id} view={view}/>:<p>Broadcast not found.</p>}
    </section>
  );
}

export default TournamentPage;
