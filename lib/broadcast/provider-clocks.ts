import {Chess} from "gigachess/chessjs";
export interface ProviderClockSnapshot {
  provider:"chess.com";providerGameId:string;fen:string;observedAt:string;
  /** Room cache state is not a running-clock timestamp. */
  cached:boolean;white?:number;black?:number;
}
const MAX_CLOCK_SECONDS=7*24*60*60;
export function validClockSeconds(value:unknown):value is number{
 return typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=MAX_CLOCK_SECONDS;
}
export function clockMillisecondsToSeconds(value:unknown):number|undefined{
 return typeof value==="number"&&validClockSeconds(value/1000)?value/1000:undefined;
}
export function canonicalClockFen(value:unknown):string|undefined{
 if(typeof value!=="string"||value.length>200||value.trim().split(/\s+/).length!==6)return;
 try{return new Chess(value).fen();}catch{return;}
}
/** Use only explicit provider room values, never TimeControl or guessed clocks.
 * The clock state and FEN came from one room record, before asynchronous
 * move retrieval. A consumer must still match the latest official FEN.
 */
export function chesscomProviderClock(game:{id:unknown;currentFEN?:unknown;whiteClock?:unknown;blackClock?:unknown},observedAt:string,cached:boolean):ProviderClockSnapshot|undefined{
 if(typeof game.id!=="number"||!Number.isSafeInteger(game.id)||game.id<=0||!Number.isFinite(Date.parse(observedAt)))return;
 const fen=canonicalClockFen(game.currentFEN);
 const white=clockMillisecondsToSeconds(game.whiteClock),black=clockMillisecondsToSeconds(game.blackClock);
 if(!fen||white===undefined&&black===undefined)return;
 return {provider:"chess.com",providerGameId:"chesscom:"+game.id,fen,observedAt,cached,
   ...(white===undefined?{}:{white}),...(black===undefined?{}:{black})};
}
export function clockForRecord(recordId:string|undefined,clock:ProviderClockSnapshot|undefined):ProviderClockSnapshot|undefined{
 if(!recordId||!clock||clock.provider!=="chess.com"||clock.providerGameId!==recordId||
   !/^chesscom:[1-9][0-9]*$/.test(recordId)||!Number.isFinite(Date.parse(clock.observedAt))||typeof clock.cached!=="boolean")return;
 const fen=canonicalClockFen(clock.fen);
 if(!fen||(!validClockSeconds(clock.white)&&!validClockSeconds(clock.black)))return;
 return {...clock,fen,white:validClockSeconds(clock.white)?clock.white:undefined,black:validClockSeconds(clock.black)?clock.black:undefined};
}
