import "server-only";
import {parseExperimentalChessComRoom,PlyResultsError,type ChessComRoom,type ChessComPlayer,type RoomViewKind} from "plyresults";
import type {ResultResponse} from "./contracts";

const MAX=8*1024*1024;
const text=(v:unknown)=>typeof v==='string'&&v.trim()?v:null;
const id=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?String(v):typeof v==='string'&&v.trim()?v.trim():null;
const num=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)?v:null;
const bool=(v:unknown)=>typeof v==='boolean'?v:null;

// FIDE IDs are a distinct published identity, never a Chess.com username or
// an unqualified room-player ID. Only positive decimal values are admitted.
function fideIdentity(value:unknown):string|null{
 const raw=id(value);if(raw===null||!/^[0-9]+$/.test(raw)||!/[1-9]/.test(raw))return null;
 return raw.replace(/^0+/,'');
}
function player(p:any):ChessComPlayer|null{
 const username=text(p?.username)?.trim()??'';
 const camel=fideIdentity(p?.fideId),snake=fideIdentity(p?.fide_id);
 if(camel!==null&&snake!==null&&camel!==snake)return null;
 const fideId=camel??snake;
 const name=text(p?.name);
 if(!username&&(!fideId||!name))return null;
 return {username,name,fideId,rating:num(p.rating),elo:num(p.elo),eloClassical:num(p.eloClassical),fideRating:num(p.fideRating),title:text(p.title),federation:text(p.federation),fed:text(p.fed),team:text(p.team)};
}
function sameRoom(roomId:string|null,value:unknown){
 return value==null||(roomId!==null&&id(value)===roomId);
}
/** The native library owns participant identity and result derivation. Actual
 * FIDE identity is valid even when a broadcast player has no account username.
 * Names and unrelated numeric room IDs are never synthesized into identities. */
export function adaptChesscomRoom(raw:any,slug:string):ChessComRoom|null{
 const room=raw?.room;if(!room||room.slug!==slug||!text(room.name)||!Array.isArray(raw.games)||!Array.isArray(raw.rounds)||raw.games.length>10000||raw.rounds.length>500)return null;
 const roomId=id(room.id);
 const games=[];
 for(const g of raw.games){
  const white=player(g?.white),black=player(g?.black);const gameId=id(g?.id);
  if(!white||!black||!gameId||!sameRoom(roomId,g?.roomId))return null;
  // When a provider supplies both references, a contradictory side attachment
  // must not silently bind the result to the wrong participant.
  for(const side of ['white','black'] as const){
   const nested=id(g[side]?.id),reference=id(g[side+'Id']);
   if(nested!==null&&reference!==null&&nested!==reference)return null;
  }
  games.push({id:gameId,roundId:id(g.roundId),roundSlug:text(g.roundSlug),board:num(g.board),table:num(g.table),white,black,whiteElo:num(g.whiteElo),blackElo:num(g.blackElo),whiteTeam:text(g.whiteTeam),blackTeam:text(g.blackTeam),result:text(g.result),status:text(g.status)});
 }
 if(!games.length)return null;
 const rounds=[];
 for(const r of raw.rounds){if(!r||!sameRoom(roomId,r.roomId))return null;rounds.push({id:id(r.id),slug:text(r.slug),name:text(r.name),startAt:text(r.startAt),endAt:text(r.endAt),roundNumber:num(r.roundNumber),finished:bool(r.finished)});}
 // This room transport supplies player observations within games, not an
 // independently authoritative starting roster. Pass every observation to
 // PlyResults; it resolves genuine identity, merges metadata and rejects
 // conflicts. Do not deduplicate by username, display name or JSON equality.
 return {name:room.name,eventName:text(room.indexName),eventType:text(room.eventType),format:text(room.format),status:text(room.status),scoring:text(room.scoring),expectedBoards:num(room.expectedBoards),complete:null,timeControl:text(room.timeControl),timeControls:text(room.timeControls),venue:text(room.venue),location:text(room.location),website:null,fideRated:bool(room.isFideRated),startTime:num(room.startTime),startDate:num(room.startDate),endTime:num(room.endTime),endDate:num(room.endDate),startAt:text(room.startAt),endAt:text(room.endAt),players:[],rounds,games};
}

function standingScope(room:ChessComRoom):'knockout'|'unknown'|'supported'{
 const kinds=[room.eventType,room.format].filter((x):x is string=>typeof x==='string').map(x=>x.trim().toLowerCase().replace(/[\s_]+/g,'-'));
 if(kinds.some(x=>x==='knockout'||x==='knock-out'||x==='ko-system'))return 'knockout';
 // Only an explicitly observed Swiss/round-robin competition has the
 // provisional aggregate-ranking semantics used by the current native API.
 // A generic individual/team flag alone is not a tournament format.
 return kinds.some(x=>x==='swiss'||x==='round-robin'||x==='roundrobin')?'supported':'unknown';
}

/** Pure provider projection plus the installed native WASM API. The fixture
 * and actual public-room diagnostic exercise the same production entrypoint. */
export function deriveChesscomRoomResult(raw:unknown,slug:string,view:RoomViewKind,observedAt:string):ResultResponse{
 const source='https://www.chess.com/events/'+encodeURIComponent(slug);
 const unavailable=(message:string):ResultResponse=>({status:'unsupported',source,message});
 const model=adaptChesscomRoom(raw,slug);
 if(!model)return unavailable('Experimental Chess.com results are unavailable: the source does not provide complete supported player identities or consistent room data.');
 if(view==='standings'){
  const scope=standingScope(model);
  if(scope==='knockout')return unavailable('Official knockout standings are not linked. Participants, pairings and schedule may be available; observed game scores do not establish knockout placements.');
  if(scope==='unknown')return unavailable('Experimental standings are unavailable: the source does not identify a supported ranking format.');
 }
 try{
  const native=parseExperimentalChessComRoom(new TextEncoder().encode(JSON.stringify(model)),{requested_views:[view],event_id:slug,observed_at:observedAt},{max_json_bytes:MAX});
  const snapshot=native.views.find(s=>s.view.kind===view);
  if(!snapshot||snapshot.source.support!=='experimental')return unavailable('This results table is not supported by the experimental source.');
  return {status:'available',source,observedAt,stale:false,snapshot};
 }catch(e){
  if(e instanceof PlyResultsError)return unavailable('Experimental Chess.com results are unavailable: the observed identities, rounds, or results are inconsistent or exceed supported limits.');
  return {status:'fetch_failed',source,message:'Experimental Chess.com results temporarily unavailable.'};
 }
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
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return deriveChesscomRoomResult(raw,slug,view,new Date().toISOString());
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
