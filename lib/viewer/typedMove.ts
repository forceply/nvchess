import {Chess,type VerboseMove} from "gigachess/chessjs";
export type TypedMoveResolution={kind:"complete";san:string}|{kind:"ambiguous";candidates:string[]}|{kind:"prefix"}|{kind:"invalid"};
type Candidate={move:VerboseMove;spellings:string[]};
const clean=(s:string)=>s.trim().replace(/0/g,"O");
export function moveSpellings(fen:string):Candidate[]{
 return new Chess(fen).moves({verbose:true}).map(move=>{
  const san=move.san,plain=san.replace(/[+#]+$/,""),uci=move.from+move.to+(move.promotion??"");
  const spellings=new Set([san,plain,uci,plain.replace("=",""),plain.replace("x",""),plain.replace(/[x=]/g,"")]);
  // Incomplete SAN origin qualification is a candidate, never a guessed move.
  if(move.piece&&move.piece!=="p"&&/^[NBRQK][a-h1-8]{1,2}x?[a-h][1-8]$/.test(plain)){const short=plain[0]+(plain.includes("x")?"x":"")+move.to;spellings.add(short);spellings.add(short.replace("x",""))}
  return {move,spellings:[...spellings]};
 });
}
export function resolveTypedMove(candidates:Candidate[],input:string,commit=false):TypedMoveResolution{
 const value=clean(input);if(!value)return {kind:"prefix"};
 const lower=value.toLowerCase();
 const allowed=candidates.filter(c=>!(value.startsWith("B")&&c.move.piece==="p"));
 const exact=allowed.filter(c=>c.spellings.some(s=>s.toLowerCase()===lower));
 const longer=allowed.filter(c=>c.spellings.some(s=>s.toLowerCase().startsWith(lower)&&s.length>value.length));
 if(exact.length>1)return {kind:"ambiguous",candidates:exact.map(c=>c.move.san)};
 if(exact.length===1&&(commit||!longer.some(c=>c.move.san!==exact[0].move.san)))return {kind:"complete",san:exact[0].move.san};
 if(exact.length===1&&longer.length)return {kind:"ambiguous",candidates:[...new Set([exact[0].move.san,...longer.map(c=>c.move.san)])]};
 if(!commit&&longer.length)return {kind:"prefix"};
 return {kind:"invalid"};
}
