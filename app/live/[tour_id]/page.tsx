"use client";
import EmptyState from "../../../components/shared/EmptyState";
import RoundsList from "../../../components/RoundsList";
import TournamentResults from "../../../components/TournamentResults";
import TournamentInformation from "../../../components/TournamentInformation";
import type {ResultView} from "../../../lib/results/contracts";
import { useEffect, useContext } from "react";
import TournamentsContext from "../../../context/TournamentsContext";
import { useParams,usePathname,useSearchParams,useRouter } from "next/navigation";

function TournamentPage() {
  const params = useParams();
  const path=usePathname(),query=useSearchParams(),router=useRouter();
  const asked=query.get("view");
  type TournamentView="rounds"|"information"|ResultView;
  const view: TournamentView=asked==="information"||asked==="standings"||asked==="pairings"||asked==="starting_list"||asked==="schedule"?asked:"rounds";
  const detail=(view==="standings"||view==="starting_list")&&Boolean(query.get("participant"));
  const setView=(next:TournamentView)=>{const q=new URLSearchParams(query.toString());["participant","q","page","focus"].forEach(k=>q.delete(k));if(next==="rounds")q.delete("view");else q.set("view",next);router.replace(path+(q.size?"?"+q.toString():""),{scroll:false})};
  const fromArchive=query.get("from")==="archive";
  const directoryHint=query.get("kind")==="index";
  const archiveInformation=view==="information"&&fromArchive;
  const rawTourId = params?.tour_id;
  const tour_id = Array.isArray(rawTourId)
    ? decodeURIComponent(rawTourId[0])
    : rawTourId
    ? decodeURIComponent(rawTourId)
    : undefined;

  const {
    tournaments,selectTournament,
    setPageTitle,
    getTournamentTitle,
    isLoadingTour,
    setGameIndex,
    RENDER_DEBUG,
  } = useContext(TournamentsContext);

  useEffect(() => {
    if (RENDER_DEBUG) console.log("TournamentPage useEffect is called");
    if (tour_id) {
      selectTournament(tour_id,{archiveMetadataOnly:archiveInformation,archiveDetail:fromArchive&&!directoryHint,directory:directoryHint});
      setPageTitle(getTournamentTitle(tour_id));
    }
    setGameIndex(0);
  }, [tour_id,archiveInformation,fromArchive,directoryHint]);

  const directory=(tournaments||[]).find(t=>t.tour.id===tour_id)?.directory;
  const directoryMode=directory?.kind==="index"||directoryHint;
  return (
    <section className="nv-event-hub">
      {!detail&&<h1 className="sr-only">{getTournamentTitle(tour_id)||"Tournament"}</h1>}
      {!detail&&!directoryMode&&<nav aria-label="Tournament views" className="nv-event-views">
        {([['rounds','Rounds'],['information','Information'],['standings','Standings'],['pairings','Pairings'],['starting_list','Starting list'],['schedule','Schedule']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={view===id} aria-label={id==="information"?label:undefined} onClick={()=>setView(id)}>{id==="information"?<><span className="nv-view-long">{label}</span><span className="nv-view-short" aria-hidden="true">Info</span></>:label}</button>)}
      </nav>}
      {directoryMode?<RoundsList tour_id={tour_id} directoryHint={true}/>:view==='rounds'?<RoundsList tour_id={tour_id}/>:view==='information'&&tour_id?<TournamentInformation tourId={tour_id}/>:tour_id&&view!=='information'?<TournamentResults key={tour_id+":"+view} tourId={tour_id} view={view}/>:<EmptyState kind="info" label="Broadcast not found"/>}
    </section>
  );
}

export default TournamentPage;
