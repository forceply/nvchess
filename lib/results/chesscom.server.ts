import "server-only";
import {parseExperimentalChessComRoom,PlyResultsError,type RoomViewKind} from "plyresults";
import type {ResultResponse} from "./contracts";

const MAX=8*1024*1024;
const text=(v:unknown)=>typeof v==='string'&&v.trim()?v:null;
const id=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?String(v):typeof v==='string'&&v.trim()?v.trim():null;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

/** Request-to-room scope guard only. The published native parser owns all
 * identity, format, scoring, bye, and provenance semantics, and accepts the
 * original Events envelope rather than an application-specific player model.
 * Do not treat an unofficial transport as independently attested completeness. */
export function admitChesscomEnvelope(raw:unknown,slug:string):Record<string,unknown>|null{
 if(!record(raw)||!record(raw.room)||raw.room.slug!==slug||!text(raw.room.name)||
    !Array.isArray(raw.games)||!Array.isArray(raw.rounds)||raw.games.length>10000||raw.rounds.length>500)return null;
 const roomId=id(raw.room.id);
 for(const item of [...raw.games,...raw.rounds]){
  if(!record(item))return null;
  // Preserve the original transport's stricter requirement that a supplied
  // room reference is bound to the exact requested room.
  for(const value of [item.roomId,item.room_id]){
   if(value!=null&&(roomId===null||id(value)!==roomId))return null;
  }
 }
 return {...raw,room:{...raw.room,complete:null}};
}

/** Same native path for production and lawful minimized fixtures. */
export function deriveChesscomRoomResult(raw:unknown,slug:string,view:RoomViewKind,observedAt:string):ResultResponse{
 const source='https://www.chess.com/events/'+encodeURIComponent(slug);
 const unavailable=(message:string):ResultResponse=>({status:'unsupported',source,message});
 const envelope=admitChesscomEnvelope(raw,slug);
 if(!envelope)return unavailable('This results table is not available.');
 try{
  const native=parseExperimentalChessComRoom(new TextEncoder().encode(JSON.stringify(envelope)),{requested_views:[view],event_id:slug,observed_at:observedAt},{max_json_bytes:MAX,max_games:10000,max_rounds:500});
  const snapshot=native.views.find(s=>s.view.kind===view);
  // An admitted parser is not an official results source. Never represent
  // observed scores or a knockout tree as published placements.
  if(!snapshot||snapshot.source.provider!=='chess_com'||snapshot.source.support!=='unofficially_supported'||
      snapshot.source.input_contract!=='unofficial_provider_envelope'||snapshot.source.authority==='official_published')
   return unavailable(view==='standings'?'Official standings are not available for this event.':'This results table is not available.');
  return {status:'available',source,observedAt,stale:false,snapshot};
 }catch(e){
  if(e instanceof PlyResultsError)return unavailable('This results table is not available.');
  return {status:'fetch_failed',source,message:'Could not load results. Try again shortly.'};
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
 }catch{return {status:'fetch_failed',source,message:'Could not load results. Try again shortly.'};}
}

const cache=new Map<string,{time:number;result:ResultResponse}>();
const pending=new Map<string,Promise<ResultResponse>>();
export async function chesscomRoomResults(slug:string,view:RoomViewKind):Promise<ResultResponse>{
 const key=slug+':'+view,old=cache.get(key),now=Date.now();if(old&&now-old.time<120000)return old.result;
 if(pending.has(key))return pending.get(key)!;
 if(pending.size>=16)return {status:'fetch_failed',source:null,message:'Results are temporarily busy. Try again shortly.'};
 const work=derive(slug,view).then(result=>{cache.delete(key);cache.set(key,{time:now,result});while(cache.size>32)cache.delete(cache.keys().next().value!);return result;}).finally(()=>pending.delete(key));pending.set(key,work);return work;
}
