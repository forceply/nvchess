import { useContext, useEffect, useRef } from "react";
import { FaChevronRight } from "react-icons/fa";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {originFromPath,withBrowseOrigin} from "../lib/broadcast/navigation";
import {tournamentPresentation} from "../lib/broadcast/tournament-metadata";
import TournamentsContext from "@/context/TournamentsContext";
import TournamentArtwork from "./TournamentArtwork";

export default function TournamentItem({ item, focus, showStatus=true }) {
  const origin=originFromPath(usePathname());
  const {curTournament}=useContext(TournamentsContext);
  const tournamentLink=useRef<HTMLAnchorElement>(null);
  const isCurrent=curTournament===item.tour.id;
  const view=tournamentPresentation(item);
  const secondary=[view.location,view.format||view.timeControl].filter(Boolean);
  const directory=item.directory?.kind==="index";
  const roundCount=directory?undefined:view.displayRounds;
  const statusLabel=showStatus?({live:"Live",upcoming:"Upcoming",finished:"Finished"} as Record<string,string>)[item.status]:undefined;

  const accessibleName=[item.tour.name,view.location,view.format||view.timeControl,view.dates,roundCount?roundCount+" "+(roundCount===1?"round":"rounds"):undefined,directory?"Event sections":undefined,view.provider,statusLabel].filter(Boolean).join(". ");
  useEffect(()=>{
    if(focus)tournamentLink.current?.focus();
  },[focus]);

  return (
    <Link prefetch={false}
      ref={tournamentLink}
      href={withBrowseOrigin(`/live/${encodeURIComponent(item.tour.id)}`,origin)+(directory?(origin?"&":"?")+"kind=index":"")}
      className="nv-tournament-link"
      aria-label={accessibleName}
      aria-current={isCurrent?"true":undefined}
    >
      <TournamentArtwork src={view.artwork} provider={view.provider}/>
      <div className="nv-tournament-main" aria-hidden="true">
        <strong className="nv-tournament-title">{item.tour.name}</strong>
        {secondary.length>0&&<span className="nv-tournament-secondary">{secondary.join(" · ")}</span>}
        <span className="nv-tournament-provider">{view.provider}{statusLabel?` · ${statusLabel}`:""}</span>
      </div>
      <div className="nv-tournament-trailing" aria-hidden="true">
        {view.dates&&<span>{view.dates}</span>}
        {roundCount&&<small>{roundCount} {roundCount===1?"round":"rounds"}</small>}
      </div>
      <FaChevronRight className="nv-tournament-arrow" aria-hidden="true"/>
    </Link>
  );
}
