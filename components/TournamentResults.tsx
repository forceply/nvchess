"use client";
import {useEffect,useState} from "react";
import type {Game,Participant,Side,TournamentSnapshot,Fact} from "plyresults";
import ParticipantTable from "./ParticipantTable";
import {factValue,type ResultResponse,type ResultView} from "../lib/results/contracts";
const name=(p?:Participant|null)=>factValue(p?.name)??"Unknown participant";
const side=(s:Side)=>factValue(s.raw_label)??name(factValue(s.participant));
const show=(f?:Fact<string>)=>factValue(f)??"—";
const status=(s:string)=>s.replaceAll('_',' ');
function BoardGames({games}:{games:Game[]}){return <div className="nv-table-scroll" tabIndex={0} aria-label="Game pairings"><table className="nv-results-table nv-pairings-table"><colgroup><col className="nv-col-rank"/><col/><col/><col className="nv-col-score"/></colgroup><thead><tr><th scope="col">Board</th><th scope="col">White / first</th><th scope="col">Black / second</th><th scope="col">Result</th></tr></thead><tbody>{games.map((g,i)=><tr key={factValue(g.provider_id)??i}><td>{show(g.board)}</td><td>{side(g.first)}</td><td>{side(g.second)}</td><td>{factValue(g.result)??status(g.status)}</td></tr>)}</tbody></table></div>}
function Snapshot({snapshot,tourId}:{snapshot:TournamentSnapshot;tourId:string}){
 const view=snapshot.view;
 if(view.kind==='standings'||view.kind==='starting_list')return <ParticipantTable view={view} tourId={tourId}/>;
 if(view.kind==='pairings')return <>{view.rounds.map((r,i)=><details key={factValue(r.round.provider_id)??i} open={i===0} className="nv-result-round"><summary>{factValue(r.round.label)??`Round ${show(r.round.identifier)}`}</summary>{r.games.length>0&&<BoardGames games={r.games}/>} {r.matches.map((m,j)=><details key={factValue(m.table)??j}><summary>{side(m.first)} – {side(m.second)} · {factValue(m.result)??status(m.status)}</summary>{m.games.length>0?<BoardGames games={m.games}/>:<p>Board details are not available in this table.</p>}</details>)}{!r.games.length&&!r.matches.length&&<p>No published pairings.</p>}</details>)}</>;
 if(view.kind==='schedule')return <div className="nv-table-scroll" tabIndex={0} aria-label="Round schedule"><table className="nv-results-table nv-schedule-table"><colgroup><col/><col className="nv-col-date"/><col className="nv-col-score"/><col className="nv-col-status"/></colgroup><thead><tr><th scope="col">Round</th><th scope="col">Date</th><th scope="col">Time</th><th scope="col">Status</th></tr></thead><tbody>{view.rounds.map((r,i)=><tr key={factValue(r.provider_id)??i}><td>{factValue(r.label)??show(r.identifier)}</td><td>{show(r.scheduled.date)}</td><td>{show(r.scheduled.time)}</td><td>{factValue(r.status)??'—'}</td></tr>)}</tbody></table></div>;
 return <p>This table is available at its source.</p>;
}
export default function TournamentResults({tourId,view}:{tourId:string;view:ResultView}){
 const [result,setResult]=useState<ResultResponse|null>(null);const [retry,setRetry]=useState(0);
 useEffect(()=>{const ctl=new AbortController();setResult(null);fetch(`/api/broadcasts/${encodeURIComponent(tourId)}/results?view=${view}`,{signal:ctl.signal}).then(r=>r.json()).then(r=>{if(!ctl.signal.aborted)setResult(r)}).catch(()=>{if(!ctl.signal.aborted)setResult({status:'fetch_failed',message:'Could not load results.',source:null})});return ()=>ctl.abort();},[tourId,view,retry]);
 if(!result)return <p role="status">Loading tournament results…</p>;
 if(result.status!=='available')return <div className="nv-empty"><p role="status">{result.message}</p>{result.status==='fetch_failed'&&<button type="button" onClick={()=>setRetry(x=>x+1)}>Try again</button>}{result.source&&<a href={result.source} rel="noopener noreferrer" target="_blank">Open published source</a>}</div>;
 return <section aria-label="Tournament results"><div className="nv-result-source"><span>{result.snapshot.source.authority==='official_published'?'Official published results':'Source-reported results'} · {result.snapshot.source.support}</span>{result.stale&&<strong>Cached — source currently unavailable</strong>}<a href={result.source} rel="noopener noreferrer" target="_blank">Source</a><time dateTime={result.observedAt}>{new Date(result.observedAt).toLocaleString()}</time></div><Snapshot key={`${tourId}:${view}:${result.observedAt}`} snapshot={result.snapshot} tourId={tourId}/></section>;
}
