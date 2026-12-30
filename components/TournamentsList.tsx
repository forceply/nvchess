"use client";

import { useContext,useState } from "react";
import TournamentItem from "./TournamentItem";
import TournamentsContext from "../context/TournamentsContext";
import Spinner from "./shared/Spinner";

function TournamentsList({ items, searchable=true }) {
  const { curTournament, tournaments, isLoadingTour,catalogueError,fetchTournaments } =
    useContext(TournamentsContext);

  const [query,setQuery]=useState("");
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
    <div className="nv-list">
      {catalogueError&&<p role="status">{catalogueError}</p>}{searchable&&<label className="nv-search-label nv-list-top">Search broadcasts<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tournament name"/></label>}
      {!list.length&&<p role="status">No matching broadcasts.</p>}
      {list.map((item, i) => (
        <TournamentItem
          key={item.tour.id}
          item={item}
          focus={item.focus || (targetIndex>=0&&i===effectiveTarget)}
        />
      ))}
    </div>
  );
}

export default TournamentsList;
