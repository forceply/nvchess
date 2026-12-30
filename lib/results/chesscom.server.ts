import "server-only";
import {parseExperimentalChessComRoom,type ChessComRoom,type ChessComPlayer,type RoomViewKind} from "plyresults";
import type {ResultResponse} from "./contracts";
const MAX=8*1024*1024;
const text=(v:unknown)=>typeof v==='string'&&v.trim()?v:null;
const id=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?String(v):text(v);
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null;
const bool=(v:unknown)=>typeof v==='boolean'?v:null;
function player(p:any):ChessComPlayer|null{
 const username=text(p?.username);if(!username)return null;
 return {username,name:text(p.name),fideId:id(p.fideId),rating:num(p.rating),elo:num(p.elo),eloClassical:num(p.eloClassical),fideRating:num(p.fideRating),title:text(p.title),federation:text(p.federation),fed:text(p.fed),team:text(p.team)};
}
/** The provider must supply actual identities. Never convert a display name or
 * unrelated numeric identifier into a Chess.com username. Derivation remains
 * explicitly experimental and incomplete unless the native parser proves more. */
export function adaptChesscomRoom(raw:any,slug:string):ChessComRoom|null{
 const room=raw?.room;if(!room||room.slug!==slug||!text(room.name)||!Array.isArray(raw.games)||!Array.isArray(raw.rounds)||raw.games.length>10000||raw.rounds.length>500)return null;
 const players=new Map<string,ChessComPlayer>();const games=[];
 for(const g of raw.games){const white=player(g?.white),black=player(g?.black);if(!white||!black||!id(g?.id))return null;for(const p of [white,black]){const old=players.get(p.username);if(old&&JSON.stringify(old)!==JSON.stringify(p))return null;players.set(p.username,p);}
 games.push({id:id(g.id),roundId:id(g.roundId),roundSlug:text(g.roundSlug),board:num(g.board),table:num(g.table),white,black,whiteElo:num(g.whiteElo),blackElo:num(g.blackElo),whiteTeam:text(g.whiteTeam),blackTeam:text(g.blackTeam),result:text(g.result),status:text(g.status)});}
 if(!games.length)return null;
 return {name:room.name,eventName:text(room.indexName),eventType:text(room.eventType),format:text(room.format),status:text(room.status),scoring:text(room.scoring),expectedBoards:num(room.expectedBoards),complete:null,timeControl:text(room.timeControl),timeControls:text(room.timeControls),venue:text(room.venue),location:text(room.location),website:null,fideRated:bool(room.isFideRated),startTime:num(room.startTime),startDate:num(room.startDate),endTime:num(room.endTime),endDate:num(room.endDate),startAt:text(room.startAt),endAt:text(room.endAt),players:[...players.values()],rounds:raw.rounds.map(r=>({id:id(r.id),slug:text(r.slug),name:text(r.name),startAt:text(r.startAt),endAt:text(r.endAt),roundNumber:num(r.roundNumber),finished:bool(r.finished)})),games};
}
async function derive(slug:string,view:RoomViewKind):Promise<ResultResponse>{
 const source='https://www.chess.com/events/'+encodeURIComponent(slug);
 const unavailable=(message:string):ResultResponse=>({status:'unsupported',source,message});
 if(!/^[a-zA-Z0-9_-]{1,128}$/.test(slug))return unavailable('Invalid provider event.');
 try{
  const res=await fetch('https://www.chess.com/events/v1/api/room/'+encodeURIComponent(slug),{method:'POST',headers:{'Content-Type':'application/json','User-Agent':'NVChess (https://nvchess.com)'},body:'{}',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok||!res.body||Number(res.headers.get('content-length')??0)>MAX)throw Error('Provider unavailable');
  const reader=res.body.getReader(),chunks:Uint8Array[]=[];let len=0;try{for(;;){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>MAX)throw Error('Provider response too large');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
  const bytes=new Uint8Array(len);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
  const model=adaptChesscomRoom(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),slug);
  if(!model)return unavailable('Experimental Chess.com results are unavailable: the source does not provide complete supported player identities.');
  const observedAt=new Date().toISOString();const native=parseExperimentalChessComRoom(new TextEncoder().encode(JSON.stringify(model)),{requested_views:[view],event_id:slug,observed_at:observedAt},{max_json_bytes:MAX});
  const snapshot=native.views.find(s=>s.view.kind===view);
  if(!snapshot||snapshot.source.support!=='experimental')return unavailable('This results table is not supported by the experimental source.');
  return {status:'available',source,observedAt,stale:false,snapshot};
 }catch{return {status:'fetch_failed',source,message:'Experimental Chess.com results temporarily unavailable.'};}
}

const cache=new Map<string,{time:number;result:ResultResponse}>();
const pending=new Map<string,Promise<ResultResponse>>();
export async function experimentalChesscomResults(slug:string,view:RoomViewKind):Promise<ResultResponse>{
 const key=slug+':'+view,old=cache.get(key),now=Date.now();if(old&&now-old.time<120000)return old.result;
 if(pending.has(key))return pending.get(key)!;
 if(pending.size>=16)return {status:'fetch_failed',source:null,message:'Experimental source busy. Try again shortly.'};
 const work=derive(slug,view).then(result=>{cache.delete(key);cache.set(key,{time:now,result});while(cache.size>32)cache.delete(cache.keys().next().value!);return result;}).finally(()=>pending.delete(key));pending.set(key,work);return work;
}
