import type {RoundSnapshot} from "./round-contract";
export function originalBroadcastSource(snapshot:Pick<RoundSnapshot,"provider"|"source"|"roundId">|null|undefined,site:string|undefined):{name:"Lichess"|"Chess.com";href:string}|undefined{
 if(!snapshot)return;
 try{
  if(snapshot.provider==="chess.com"){
   const match=/^chesscom:([a-zA-Z0-9_-]{1,128}):([a-zA-Z0-9_-]{1,64})$/.exec(snapshot.roundId);
   if(match&&snapshot.source==="https://www.chess.com/events/"+match[1]+"/"+match[2])return {name:"Chess.com",href:snapshot.source};
   return;
  }
  if(!site)return;const url=new URL(site),parts=url.pathname.split("/").filter(Boolean);
  if(url.origin==="https://lichess.org"&&!url.username&&!url.password&&parts[0]==="broadcast"&&parts[parts.length-2]===snapshot.roundId&&/^[a-zA-Z0-9]{8}$/.test(parts[parts.length-1]??""))return {name:"Lichess",href:site};
 }catch{return;}
}
