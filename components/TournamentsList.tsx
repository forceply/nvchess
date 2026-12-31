"use client";

import { useContext } from "react";
import TournamentItem from "./TournamentItem";
import TournamentsContext from "../context/TournamentsContext";
import Spinner from "./shared/Spinner";

function TournamentsList({ items, query="", showStatus=false, independent=false }) {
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

  if(catalogueError&&(!list||list.length===0))return <div className="nv-empty"><p role="status">{catalogueError}</p><button onClick={()=>fetchTournaments()}>Try again</button></div>;
  if (!isLoadingTour && supplied.length===0)
    return <p role="status">No broadcasts in this category.</p>;

  return isLoadingTour ? (
    <Spinner />
  ) : (
    <div className="nv-list" role="list" aria-label="Broadcast tournaments">
      {catalogueError&&<p role="status">{catalogueError}</p>}
      {!list.length&&<p role="status">No matching broadcasts.</p>}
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
