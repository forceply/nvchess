"use client";
import EmptyState from "./shared/EmptyState";
import {useEffect,useState} from "react";
import type {Game,Participant,Side,TournamentSnapshot,Fact} from "plyresults";
import ParticipantTable from "./ParticipantTable";
import Spinner from "./shared/Spinner";
import {factValue,resultSourceLabel,resultSourceNote,displayPairingSide,displayPairingResult,publishedPairings,type ResultResponse,type ResultView} from "../lib/results/contracts";
const name=(p?:Participant|null)=>factValue(p?.name)??"Unknown participant";
const side=(s:Side,bye=false)=>factValue(s.raw_label)??(factValue(s.participant)?name(factValue(s.participant)):bye?'Bye':'Unknown participant');
const show=(f?:Fact<string>)=>factValue(f)??"—";
const status=(s:string)=>s.replaceAll('_',' ');
function BoardGames({games}:{games:Game[]}){
 const published=publishedPairings(games);
 if(!published.length)return <EmptyState kind="entries" label="No published pairings"/>;
 return <>
  <div className="nv-table-scroll nv-pairings-desktop" tabIndex={0} aria-label="Game pairings"><table className="nv-results-table nv-pairings-table"><colgroup><col className="nv-col-rank"/><col/><col/><col className="nv-col-score"/></colgroup><thead><tr><th scope="col">Board</th><th scope="col">White / first</th><th scope="col">Black / second</th><th scope="col">Result</th></tr></thead><tbody>{published.map((g,i)=><tr key={factValue(g.provider_id)??i}><td>{show(g.board)}</td><td>{displayPairingSide(g.first,g.status)}</td><td>{displayPairingSide(g.second,g.status)}</td><td>{displayPairingResult(g)}</td></tr>)}</tbody></table></div>
  <ul className="nv-pairings-mobile" aria-label="Game pairings">{published.map((g,i)=><li key={factValue(g.provider_id)??i}><div className="nv-pairing-meta">{factValue(g.board)&&<span>Board {factValue(g.board)}</span>}<strong><span className="sr-only">Result: </span>{displayPairingResult(g)}</strong></div><div className="nv-pairing-player"><span>White / first</span><strong>{displayPairingSide(g.first,g.status)}</strong></div><div className="nv-pairing-player"><span>Black / second</span><strong>{displayPairingSide(g.second,g.status)}</strong></div></li>)}</ul>
 </>;
}
function Snapshot({snapshot,tourId}:{snapshot:TournamentSnapshot;tourId:string}){
 const view=snapshot.view;
 if(view.kind==='standings'||view.kind==='starting_list')return <ParticipantTable view={view} tourId={tourId}/>;
 if(view.kind==='pairings'&&!view.rounds.length)return <EmptyState kind="entries" label="No published pairings"/>;
 if(view.kind==='pairings')return <>{view.rounds.map((r,i)=><details key={factValue(r.round.provider_id)??i} open={i===0} className="nv-result-round"><summary>{factValue(r.round.label)??`Round ${show(r.round.identifier)}`}</summary>{r.games.length>0&&<BoardGames games={r.games}/>} {r.matches.filter(m=>m.status!=="unpaired").map((m,j)=><details key={factValue(m.table)??j}><summary>{side(m.first)} – {side(m.second)} · {m.status==="unknown"?"Unknown":m.status==="played"?factValue(m.result)??"Played":m.status==="awarded"||m.status==="forfeit"||m.status==="bye"?((factValue(m.result)??"")+" ("+m.status+")").trim():status(m.status)}</summary>{m.games.length>0?<BoardGames games={m.games}/>:<p>Board details are not available in this table.</p>}</details>)}{!r.games.length&&!r.matches.some(m=>m.status!=="unpaired")&&<EmptyState kind="entries" label="No published pairings"/>}</details>)}</>;
 if(view.kind==='schedule'&&!view.rounds.length)return <EmptyState kind="rounds" label="No published schedule"/>;
 if(view.kind==='schedule')return <div className="nv-table-scroll" tabIndex={0} aria-label="Round schedule"><table className="nv-results-table nv-schedule-table"><colgroup><col/><col className="nv-col-date"/><col className="nv-col-score"/><col className="nv-col-status"/></colgroup><thead><tr><th scope="col">Round</th><th scope="col">Date</th><th scope="col">Time</th><th scope="col">Status</th></tr></thead><tbody>{view.rounds.map((r,i)=><tr key={factValue(r.provider_id)??i}><td>{factValue(r.label)??show(r.identifier)}</td><td>{show(r.scheduled.date)}</td><td>{show(r.scheduled.time)}</td><td>{factValue(r.status)??'—'}</td></tr>)}</tbody></table></div>;
 return <p>This table is available at its source.</p>;
}
export default function TournamentResults({tourId,view}:{tourId:string;view:ResultView}){
 const [result,setResult]=useState<ResultResponse|null>(null);const [retry,setRetry]=useState(0);
 useEffect(()=>{const ctl=new AbortController();setResult(null);fetch(`/api/broadcasts/${encodeURIComponent(tourId)}/results?view=${view}`,{signal:ctl.signal}).then(r=>r.json()).then(r=>{if(!ctl.signal.aborted)setResult(r)}).catch(()=>{if(!ctl.signal.aborted)setResult({status:'fetch_failed',message:'Could not load results.',source:null})});return ()=>ctl.abort();},[tourId,view,retry]);
 if(!result)return <Spinner label="Loading tournament results"/>;
 if(result.status!=='available')return <EmptyState kind={result.status==="fetch_failed"?"error":"info"} label={result.message} action={<>{result.status==="fetch_failed"&&<button type="button" onClick={()=>setRetry(x=>x+1)}>Try again</button>}{result.source&&<a href={result.source} rel="noopener noreferrer" target="_blank">Open published source</a>}</>}/>;
 return <section aria-label="Tournament results"><div className="nv-result-source"><span>{resultSourceLabel(result.snapshot.source)}{resultSourceNote(result.snapshot.source)&&<> · <span title={resultSourceNote(result.snapshot.source)} aria-label={resultSourceNote(result.snapshot.source)}>{result.snapshot.source.input_contract==='unofficial_provider_envelope'?'Unofficial integration':'Experimental integration'}</span></>}</span>{result.stale&&<strong>Cached — source currently unavailable</strong>}<a href={result.source} rel="noopener noreferrer" target="_blank">Source</a><time dateTime={result.observedAt}>{new Date(result.observedAt).toLocaleString()}</time></div><Snapshot key={`${tourId}:${view}:${result.observedAt}`} snapshot={result.snapshot} tourId={tourId}/></section>;
}
