import "server-only";
import {createHash} from "node:crypto";
import {initialize,parse} from "pgnvault";
import {fetchChesscomRoundFeed} from "../chesscom";
import {clockForRecord,type ProviderClockSnapshot} from "./provider-clocks";
import type {RoundSnapshot,BroadcastGame,GameHistoryStatus} from "./round-contract";
const MAX=8*1024*1024, MAX_GAMES=500, MAX_CACHED=32;
const snapshots=new Map<string,RoundSnapshot>(), pending=new Map<string,Promise<RoundSnapshot>>(), failures=new Map<string,number>();
let init:Promise<void>|null=null;
function load(){return init??=initialize().catch(e=>{init=null;throw e});}
const hash=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
export function roundSource(id:string){if(/^chesscom:[a-zA-Z0-9_-]{1,128}:[a-zA-Z0-9_-]{1,64}$/.test(id)){const [,room,round]=id.split(':');return {provider:'chess.com' as const,source:`https://www.chess.com/events/${room}/${round}`,room,round};}if(/^[A-Za-z0-9]{8}$/.test(id))return {provider:'lichess' as const,source:`https://lichess.org/api/broadcast/round/${id}.pgn`};throw Error('Invalid round identity');}
function identity(tags:Map<string,string>,roundId:string){
 const direct=tags.get('nvchessgameid')??tags.get('gameid')??tags.get('lichessid');if(direct&&/^[a-zA-Z0-9:_-]{1,128}$/.test(direct))return 'game-'+hash(roundId+'\0'+direct).slice(0,32);
 const link=tags.get('gameurl')??tags.get('site');if(link)try{const u=new URL(link);const parts=u.pathname.split('/').filter(Boolean);const gameId=parts[parts.length-1];if(u.protocol==='https:'&&u.hostname==='lichess.org'&&parts[0]==='broadcast'&&parts[parts.length-2]===roundId&&/^[A-Za-z0-9]{8}$/.test(gameId??'')&&!u.username&&!u.password&&!u.port)return 'game-'+hash(roundId+'\0'+gameId).slice(0,32);}catch{}
 const board=tags.get('board');if(board&&board.length<=64)return 'board-'+hash(roundId+'\0'+board).slice(0,32);
 const w=tags.get('whitefideid'),b=tags.get('blackfideid');if(w&&b&&/^\d+$/.test(w)&&/^\d+$/.test(b))return 'players-'+hash(JSON.stringify([roundId,tags.get('round')??'',w,b])).slice(0,32);
 // A provider may omit board/ID tags. Keep explicit source details together;
 // no name-only key or array index. Ambiguous identity fails closed.
 const event=tags.get('event'),round=tags.get('round'),white=tags.get('white'),black=tags.get('black'),date=tags.get('date');
 if(event&&round&&white&&black&&date)return 'record-'+hash(JSON.stringify([roundId,event,round,date,white,black])).slice(0,32);
 throw Error('Provider game lacks a stable identity');
}
/** PgnVault owns document framing, decoded byte offsets, validation and
 * legal replay. No browser line splitter, length heuristic or second parser. */
export async function normalizeRoundPgn(roundId:string,input:Uint8Array,observedAt=new Date().toISOString(),clocks:Record<string,ProviderClockSnapshot>={},histories:Record<string,GameHistoryStatus>={}):Promise<RoundSnapshot>{
 const {provider,source}=roundSource(roundId);if(input.byteLength>MAX)throw Error('Round exceeds limit');await load();
 const result=parse(input);if(!result.coverage.decoderVerified||result.coverage.errorRecords||result.coverage.incompleteRecords||result.games.length>MAX_GAMES)throw Error('Incomplete or invalid round snapshot');
 const games:BroadcastGame[]=[],seen=new Set<string>();const decoder=new TextDecoder('utf-8',{fatal:true});
 for(const record of result.games){const tags=new Map(record.tags.map(t=>[t.name.toLowerCase(),t.value]));const id=identity(tags,roundId);if(seen.has(id))throw Error('Ambiguous provider game identity');seen.add(id);const providerId=tags.get("nvchessgameid");const clock=provider==="chess.com"&&providerId?clockForRecord(providerId,clocks[providerId]):undefined;const history=provider==="chess.com"&&providerId?histories[providerId]:undefined;games.push({id,pgn:decoder.decode(input.subarray(record.range.start,record.range.end)),result:record.termination,...(clock?{clock}:{}),...(history?{history}:{})});}
 const revision=games.some(g=>g.clock||g.history)?hash(hash(input)+JSON.stringify(games.map(g=>[g.clock??null,g.history??null]))):hash(input);
 return {roundId,provider,source,revision,observedAt,stale:false,games};
}
async function limitedResponse(response:Response){if(!response.ok)throw Error('Provider unavailable');const n=Number(response.headers.get('content-length')??0);if(n>MAX||!response.body)throw Error('Round exceeds limit');const reader=response.body.getReader();const chunks:Uint8Array[]=[];let length=0;try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX)throw Error('Round exceeds limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;}
type RoundFeed=Uint8Array|{pgn:Uint8Array;clocks:Record<string,ProviderClockSnapshot>;histories?:Record<string,GameHistoryStatus>};
async function fetchProvider(id:string,focus?:string):Promise<RoundFeed>{const info=roundSource(id);if(info.provider==='chess.com'){const feed=await fetchChesscomRoundFeed(info.room!,info.round!,focus);return {pgn:new TextEncoder().encode(feed.pgn),clocks:feed.clocks,histories:feed.histories};}return limitedResponse(await fetch(info.source,{cache:'no-store',redirect:'error',headers:{'User-Agent':'NVChess (https://nvchess.com)'},signal:AbortSignal.timeout(15000)}));}
const focusedAttempts=new Map<string,number>();
export async function getRoundSnapshot(id:string,transport=fetchProvider,now=Date.now(),focus?:string):Promise<RoundSnapshot>{const {provider}=roundSource(id);const old=snapshots.get(id);const ttl=provider==='chess.com'?30000:8000;const focusGame=provider==="chess.com"&&focus&&old?.games.find(g=>g.id===focus);const focusKey=focusGame?id+":"+focusGame.id:undefined;const demand=!!focusGame&&focusGame.history!=="verified-full"&&now-(focusedAttempts.get(focusKey!)??0)>=ttl;if(old&&now-Date.parse(old.observedAt)<ttl&&!demand)return old;if((failures.get(id)??0)>now){if(old)return {...old,stale:true};throw Error('Provider cooling down');}if(pending.has(id))return pending.get(id)!;
 const work=(async()=>{try{const feed=await transport(id,focus);let next=feed instanceof Uint8Array?await normalizeRoundPgn(id,feed,new Date(now).toISOString()):await normalizeRoundPgn(id,feed.pgn,new Date(now).toISOString(),feed.clocks,feed.histories);if(!next.games.length&&old?.games.length)throw Error('Empty response cannot replace known games');
 // A full authoritative snapshot may contain a shorter corrected line. Do not
 // choose by move count. Require exact stable identity for every prior game.
 const nextIds=new Set(next.games.map(g=>g.id));if(old&&old.games.some(g=>!nextIds.has(g.id)))throw Error('Provider snapshot omits known game identities');
 if(provider==="chess.com"&&old){const previous=new Map(old.games.map(g=>[g.id,g]));let retained=false;const games=next.games.map(g=>{const p=previous.get(g.id);if(g.history&&g.history!=="verified-full"&&p&&(p.history==="verified-full"||p.history==="retained-stale")){retained=true;return {...g,pgn:p.pgn,history:"retained-stale" as const,clock:undefined};}return g;});if(retained)next={...next,games,revision:hash(next.revision+JSON.stringify(games.map(g=>[g.id,g.pgn,g.history,g.result])))};}
 if(focus){focusedAttempts.set(id+":"+focus,now);while(focusedAttempts.size>128)focusedAttempts.delete(focusedAttempts.keys().next().value!);}
 snapshots.delete(id);snapshots.set(id,next);while(snapshots.size>MAX_CACHED)snapshots.delete(snapshots.keys().next().value!);failures.delete(id);return next;
 }catch(e){failures.delete(id);failures.set(id,now+60000);while(failures.size>MAX_CACHED)failures.delete(failures.keys().next().value!);if(old)return {...old,stale:true};throw e;}finally{pending.delete(id);}})();pending.set(id,work);return work;}
