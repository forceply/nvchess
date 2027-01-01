import {Chess} from 'gigachess/chessjs';
export interface EngineLine {id:number;cp?:number;mate?:number;depth:number;pv:string;pvSan:string}
type RawLine={rank:number;depth:number;cp?:number;mate?:number;bound:boolean;moves:string[]};
/** UCI info fields before pv, not arbitrary tokens from a variation. */
export function parseUciLine(message:string):RawLine|undefined{
 const fields=message.trim().split(/\s+/);if(fields[0]!=='info')return;const pv=fields.indexOf('pv');if(pv<0||pv===fields.length-1)return;
 const info=fields.slice(1,pv),get=(key:string)=>{const i=info.indexOf(key);return i<0?undefined:info[i+1]};
 const number=(value:string|undefined)=>value&&/^-?\d+$/.test(value)&&Number.isSafeInteger(Number(value))?Number(value):undefined;
 const depth=number(get('depth')),rank=number(get('multipv')??'1'),score=info.indexOf('score'),kind=info[score+1],value=number(info[score+2]);
 if(depth===undefined||depth<1||depth>256||rank===undefined||rank<1||rank>3||score<0||value===undefined||Math.abs(value)>1_000_000||!['cp','mate'].includes(kind)||kind==='mate'&&value===0)return;
 const moves=fields.slice(pv+1);if(moves.length>256||moves.some(m=>! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))return;
 return {rank,depth,...(kind==='cp'?{cp:value}:{mate:value}),bound:info.includes('lowerbound')||info.includes('upperbound'),moves};
}
/** Instance belongs to one validated FEN/search configuration. No rank or
 * bound is exposed alone. Convert SAN only after one complete exact burst. */
export class EngineIteration {
 readonly expectedRanks:number;private readonly sign:number;private pending=new Map<number,Map<number,RawLine>>();private publishedDepth=0;
 constructor(private readonly fen:string,limit=3){const chess=new Chess(fen);this.expectedRanks=Math.min(limit,chess.moves().length);this.sign=chess.turn()==='b'?-1:1;}
 admit(message:string):EngineLine[]|undefined{
  const raw=parseUciLine(message);if(!raw||!this.expectedRanks||raw.rank>this.expectedRanks||raw.depth<this.publishedDepth)return;
  let bucket=this.pending.get(raw.depth);if(!bucket){bucket=new Map();this.pending.set(raw.depth,bucket);while(this.pending.size>4)this.pending.delete(this.pending.keys().next().value!);}
  // A new rank-one entry begins a fresh iteration at the same depth; never
  // combine it with pending ranks from a prior rank-one or a bound.
  if(raw.rank===1)bucket.clear();
  if(raw.bound){this.pending.delete(raw.depth);return;}
  if(raw.rank!==bucket.size+1){this.pending.delete(raw.depth);return;}
  bucket.set(raw.rank,raw);
  if(bucket.size!==this.expectedRanks)return;
  const ordered=Array.from({length:this.expectedRanks},(_,i)=>bucket!.get(i+1));
  if(ordered.some(x=>!x)||new Set(ordered.map(x=>x!.moves[0])).size!==this.expectedRanks){this.pending.delete(raw.depth);return;}
  const lines:EngineLine[]=[];
  try{for(const item of ordered as RawLine[]){const chess=new Chess(this.fen),san:string[]=[];for(const uci of item.moves){const white=chess.turn()==='w',n=chess.moveNumber();const move=chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||undefined});if(!move)throw Error('Illegal engine move');san.push(white?`${n}. ${move.san}`:san.length?move.san:`${n}... ${move.san}`)}lines.push({id:item.rank,depth:item.depth,cp:item.cp===undefined?undefined:item.cp*this.sign,mate:item.mate===undefined?undefined:item.mate*this.sign,pv:item.moves.join(' '),pvSan:san.join(' ')})}}
  catch{this.pending.delete(raw.depth);return;}
  this.publishedDepth=raw.depth;for(const d of this.pending.keys())if(d<=raw.depth)this.pending.delete(d);return lines;
 }
}
