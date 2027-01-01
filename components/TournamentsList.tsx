"use client";
import EmptyState from "./shared/EmptyState";

import { useContext } from "react";
import TournamentItem from "./TournamentItem";
import TournamentsContext from "../context/TournamentsContext";
import Spinner from "./shared/Spinner";

function TournamentsList({ items, query="", showStatus=false, independent=false,searchActive=false }) {
  const { curTournament, tournaments, isLoadingTour:catalogueLoading,catalogueError:currentCatalogueError,fetchTournaments } =
    useContext(TournamentsContext);

  const isLoadingTour=!independent&&catalogueLoading;
  const catalogueError=independent?null:currentCatalogueError;
  const supplied=items||tournaments||[];
  const list=supplied.filter(item=>(item.tour?.name??"").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  const targetIndex =
    curTournament && list
      ? list.findIndex((item) => item.tour && item.tour.id === curTournament)
      : -1;

  const effectiveTarget = targetIndex >= 0 ? targetIndex : 0;

  if(catalogueError&&!supplied.length)return <EmptyState kind="error" label="Broadcasts unavailable" fill action={<button onClick={()=>fetchTournaments(true)}>Try again</button>}/>;
  if (!isLoadingTour && supplied.length===0)
    return <EmptyState kind={query.trim()||searchActive?"search":"broadcasts"} label={query.trim()||searchActive?"No matching broadcasts":"No broadcasts yet"} fill/>;
  if(!isLoadingTour&&!list.length)return <EmptyState kind="search" label="No matching broadcasts" fill/>;

  return isLoadingTour ? (
    <Spinner />
  ) : (
    <div className="nv-list nv-tournament-list" role="list" aria-label="Broadcast tournaments">
      {list.map((item, i) => (
        <div role="listitem" key={item.tour.id}><TournamentItem
          item={item}
          showStatus={showStatus}
          focus={item.focus || (targetIndex>=0&&i===effectiveTarget)}
        /></div>
      ))}
    </div>
  );
}

export default TournamentsList;
