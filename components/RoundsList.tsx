import {FaChevronRight} from "react-icons/fa";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {validOrigin,withBrowseOrigin} from "../lib/broadcast/navigation";
import EmptyState from "./shared/EmptyState";
import { useContext } from "react";
import TournamentsContext from "../context/TournamentsContext";
import RoundItem from "./RoundItem";
import Spinner from "./shared/Spinner";

function RoundsList({ tour_id,directoryHint=false }: { tour_id?: string;directoryHint?:boolean }) {
  const origin=validOrigin(useSearchParams().get("from"));
  const { curRound, rounds, isLoadingTour, isLoadingRnd, curTournament, tournaments } =
    useContext(TournamentsContext);

  const effectiveTourId = tour_id || curTournament;

  const activeTour = (tournaments || []).find(
    (item: any) => item?.tour?.id === effectiveTourId
  );

  const effectiveRounds =
    activeTour && Array.isArray(activeTour.rounds) && activeTour.rounds.length > 0
      ? activeTour.rounds
      : rounds;

  const sortedRounds = [...(effectiveRounds || [])].sort((x: any, y: any) => {
    if (x.slug && y.slug && !isNaN(Number(x.slug)) && !isNaN(Number(y.slug))) {
      return Number(x.slug) - Number(y.slug);
    }
    if (!x.startsAt) return 1;
    if (!y.startsAt) return -1;
    return x.startsAt - y.startsAt;
  });

  const targetIndex =
    curRound && sortedRounds.length > 0
      ? sortedRounds.findIndex((item: any) => item.id === curRound)
      : -1;

  const effectiveTarget = targetIndex >= 0 ? targetIndex : 0;

  if (isLoadingTour || (isLoadingRnd && sortedRounds.length === 0))
    return <Spinner />;

  if (directoryHint||activeTour?.directory?.kind==="index") {const children=activeTour?.directory?.children;if(!children?.length)return <EmptyState kind="rounds" label="Event sections unavailable"/>;return <div className="nv-list" role="list" aria-label="Event sections">{children.map(child=><div role="listitem" key={child.id}><Link className="nv-directory-link" prefetch={false} href={withBrowseOrigin("/live/"+encodeURIComponent(child.id),origin)}><strong>{child.name}</strong><FaChevronRight aria-hidden="true"/></Link></div>)}</div>;}

  if (!sortedRounds || sortedRounds.length === 0)
    return <EmptyState kind="rounds" label="No rounds yet"/>;

  return (
    <div className="nv-list" role="list">
      {sortedRounds.map((item: any, i: number) => (
        <div role="listitem" key={item.id}><RoundItem
          item={item}
          tour_id={effectiveTourId}
          focus={targetIndex>=0&&i===effectiveTarget}
        /></div>
      ))}
    </div>
  );
}

export default RoundsList;
