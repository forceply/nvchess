"use client";
import EmptyState from "./shared/EmptyState";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {useContext,useEffect,useMemo,useRef,useState} from "react";
import type {Standing} from "plyresults";
import TournamentsContext from "../context/TournamentsContext";
import {participantColumns,identifyParticipants,participantName,type Cell,type IdentifiedRow,type ParticipantColumn,type ParticipantView} from "../lib/results/participant-table";
import {detailHref,listPage} from "../lib/results/participant-navigation";

const size=25;
function DisplayCell({cell}:{cell:Cell}){return cell.missing&&cell.text!==cell.missing?<span><span aria-hidden="true">{cell.text}</span><span className="sr-only">{cell.missing}</span></span>:<>{cell.text}</>}
const colWidth=(col:ParticipantColumn)=>col.key==="rank"?4.5:col.key==="name"?0:col.key==="title"?4.5:col.key==="federation"?8:col.key==="club_or_city"?10:col.key==="fide_id"?7:col.key.startsWith("extra:")&&col.numeric?5.5:col.numeric?6.5:8;

export default function ParticipantTable({view,tourId}:{view:ParticipantView;tourId:string}){
 const path=usePathname(),query=useSearchParams(),{setResultDetailTitle}=useContext(TournamentsContext);
 const entry=query.get("participant"),focusKey=query.get("focus"),rawQuery=query.get("q")??"";
 const [search,setSearch]=useState(rawQuery),[page,setPage]=useState(()=>listPage(query.get("page")));
 const tableRef=useRef<HTMLDivElement>(null),previousEntry=useRef<string|null>(null);
 const columns=useMemo(()=>participantColumns(view),[view]);
 const rows=useMemo(()=>identifyParticipants(view),[view]);
 const filtered=useMemo(()=>rows.filter(({row})=>participantName(row.participant).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),[rows,search]);
 const pages=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,pages-1);
 const selected=entry?rows.find(r=>r.key===entry):undefined;
 const heading=selected?participantName(selected.row.participant):"Participant details";
 const label=view.kind==="standings"?"Standings":"Starting list",team=view.participant_kind==="team";
 const rank=columns.find(c=>c.key==="rank"),points=columns.find(c=>c.key===(view.kind==="starting_list"?"rating":"game_points")),matchPoints=columns.find(c=>c.key==="match_points");
 const replaceQuery=(updates:Record<string,string|null>)=>{const q=new URLSearchParams(window.location.search);q.set("view",view.kind);for(const [key,value] of Object.entries(updates))value==null||value===""?q.delete(key):q.set(key,value);window.history.replaceState(null,"",path+(q.size?"?"+q.toString():""));};
 useEffect(()=>{setSearch(rawQuery);setPage(listPage(query.get("page")));},[rawQuery,query]);
 useEffect(()=>{
  if(!entry)return;
  setResultDetailTitle({tourId,view:view.kind,key:entry,title:heading});
  return ()=>setResultDetailTitle((prior:any)=>prior?.tourId===tourId&&prior?.view===view.kind&&prior?.key===entry?null:prior);
 },[entry,heading,setResultDetailTitle,tourId,view.kind]);
 useEffect(()=>{
  if(entry){previousEntry.current=entry;return;}
  const target=focusKey||previousEntry.current;
  if(!target)return;
  const index=filtered.findIndex(r=>r.key===target);
  if(index<0){previousEntry.current=null;if(focusKey)replaceQuery({focus:null});return;}
  const targetPage=Math.floor(index/size);
  if(targetPage!==current){setPage(targetPage);replaceQuery({page:String(targetPage+1)});return;}
  const id=requestAnimationFrame(()=>{const el=Array.from(tableRef.current?.querySelectorAll<HTMLElement>("[data-participant-key]")??[]).find(e=>e.dataset.participantKey===target&&e.getClientRects().length>0);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:"nearest"});}previousEntry.current=null;if(focusKey)replaceQuery({focus:null});});
  return ()=>cancelAnimationFrame(id);
 },[entry,focusKey,filtered,current]);
 const hrefFor=(key:string)=>{const q=new URLSearchParams(query.toString());q.set("q",search);q.set("page",String(current+1));if(!search)q.delete("q");return detailHref(path,q,view.kind,key)};
 const noteOpen=(key:string)=>replaceQuery({q:search||null,page:String(current+1),focus:key});
 const participantLink=(row:IdentifiedRow,children:React.ReactNode)=>row.key?<Link prefetch={false} className="nv-participant-link" data-participant-key={row.key} href={hrefFor(row.key)} onClick={()=>noteOpen(row.key!)}>{children}</Link>:<span className="nv-participant-unlinked">{children}<span className="sr-only">, details unavailable for ambiguous identity</span></span>;
 if(entry){
  if(!selected)return <section className="nv-participant-detail"><h1 className="sr-only">Participant details</h1><p role="status">This participant could not be identified in the current published table. Return to the list and choose a current entry.</p></section>;
  return <section className="nv-participant-detail" aria-label={`${heading}, ${label.toLowerCase()} details`}><h1 className="sr-only">{heading}</h1><dl>{columns.filter(c=>c.key!=="name"&&(!c.cell(selected.row).missing||c.key==="rank"||c.key==="rating")).map(col=><div key={col.key}><dt>{col.label}{col.meaning&&<small className="nv-detail-meaning">{col.meaning}</small>}</dt><dd data-numeric={Boolean(col.numeric)}><DisplayCell cell={col.cell(selected.row)}/>{col.key==="rank"&&view.kind==="standings"&&(selected.row as Standing).rank_shared&&<span className="sr-only"> shared rank</span>}</dd></div>)}</dl></section>;
 }
 const minimum=columns.reduce((sum,col)=>sum+colWidth(col),15);
 const body=filtered.slice(current*size,(current+1)*size);
 return <div className="nv-participant-workspace" ref={tableRef}>
 <label className="nv-search-label">Find {team?"team":"player"}<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);replaceQuery({q:e.target.value||null,page:null,focus:null})}}/></label>
 {filtered.length>0&&<>
 <div className="nv-table-scroll nv-standings-scroll nv-participant-desktop" tabIndex={0} aria-label={label}>
  <table className="nv-results-table nv-standings-table nv-participant-table" style={{minWidth:`${minimum}rem`}}><colgroup>{columns.map(col=><col key={col.key} style={col.key==="name"?undefined:{width:`${colWidth(col)}rem`}}/>)}</colgroup><thead><tr>{columns.map(col=><th scope="col" key={col.key} data-numeric={Boolean(col.numeric)} title={col.meaning||undefined} aria-label={col.meaning?`${col.label}: ${col.meaning}`:undefined}>{col.label}{col.meaning&&col.meaning.length<=24&&<small className="nv-column-meaning">{col.meaning}</small>}</th>)}</tr></thead>
  <tbody>{body.map(item=><tr key={item.key??`ambiguous:${item.index}`}>{columns.map(col=>col.key==="name"?<td key={col.key}><strong>{participantLink(item,participantName(item.row.participant))}</strong></td>:<td key={col.key} data-numeric={Boolean(col.numeric)}><DisplayCell cell={col.cell(item.row)}/>{col.key==="rank"&&view.kind==="standings"&&(item.row as Standing).rank_shared&&<span className="sr-only"> shared rank</span>}</td>)}</tr>)}</tbody></table>
 </div>
 {columns.some(col=>col.meaning&&col.meaning.length>24)&&<details className="nv-participant-legend"><summary>Source score and tie-break definitions</summary><dl>{columns.filter(col=>col.meaning).map(col=><div key={col.key}><dt>{col.label}</dt><dd>{col.meaning}</dd></div>)}</dl></details>}
 <ul className="nv-participant-mobile" data-has-rank={Boolean(rank)} aria-label={label}>{body.map(item=><li key={item.key??`ambiguous:${item.index}`}>{participantLink(item,<>{rank&&<span className="nv-participant-rank"><span className="sr-only">{rank.label} </span><DisplayCell cell={rank.cell(item.row)}/></span>}<strong>{participantName(item.row.participant)}</strong>{(matchPoints||points)&&<span className="nv-participant-points">{[matchPoints,points].filter(Boolean).map(col=><span key={col!.key}><span className="sr-only">{col!.label} </span><DisplayCell cell={col!.cell(item.row)}/>{team&&<small aria-hidden="true">{col!.label}</small>}</span>)}</span>}<span className="nv-participant-chevron" aria-hidden="true">›</span></>)}</li>)}</ul>
</>}
 {!filtered.length&&<EmptyState kind={search?"search":"entries"} label={search?"No matching entries":"No published entries"}/>}
 {pages>1&&<div className="nv-pagination"><button type="button" disabled={current===0} onClick={()=>{setPage(current-1);replaceQuery({page:String(current),focus:null})}}>Previous</button><span>{current+1} / {pages}</span><button type="button" disabled={current+1>=pages} onClick={()=>{setPage(current+1);replaceQuery({page:String(current+2),focus:null})}}>Next</button></div>}
 </div>;
}
