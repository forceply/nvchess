"use client";
import { useContext } from "react";
import { FaExternalLinkAlt, FaInfoCircle } from "react-icons/fa";
import TournamentsContext from "../context/TournamentsContext";
import { tournamentPresentation } from "../lib/broadcast/tournament-metadata";
import TournamentArtwork from "./TournamentArtwork";
import Spinner from "./shared/Spinner";

export default function TournamentInformation({tourId}:{tourId:string}){
  const {tournaments,isLoadingRnd,isLoadingTour}=useContext(TournamentsContext);
  const item=(tournaments||[]).find((x:any)=>x?.tour?.id===tourId);
  if(!item){
    if(isLoadingRnd||isLoadingTour)return <Spinner/>;
    return <p role="status" className="nv-empty">Tournament information unavailable.</p>;
  }
  const view=tournamentPresentation(item);
  return <section className="nv-tournament-information" aria-label="Tournament information">
    <div className="nv-information-overview" data-artwork={Boolean(view.artwork)}>
      <div className="nv-information-art">
        {view.artwork&&<TournamentArtwork provider={view.provider} src={view.artwork} large/>}
        <span className="nv-information-source">Broadcast source: {view.provider}</span>
      </div>
      <div className="nv-information-facts">
        <h2>Event details</h2>
        {view.facts.length>0?<dl>{view.facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>:
          <p className="nv-information-missing"><FaInfoCircle aria-hidden="true"/> No event details supplied by the broadcast source.</p>}
      </div>
    </div>
    {view.featuredPlayers&&<section className="nv-information-players"><h2>Featured players</h2><p>{view.featuredPlayers}</p></section>}
    {view.links.length>0&&<section className="nv-information-links">
      <h2>Links</h2>
      <ul>{view.links.map(link=><li key={link.href}><a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<span className="sr-only"> (opens in a new tab)</span><FaExternalLinkAlt aria-hidden="true"/></a></li>)}</ul>
    </section>}
  </section>;
}
