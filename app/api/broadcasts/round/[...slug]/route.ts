import {getRoundSnapshot} from '@/lib/broadcast/round-snapshot.server';
import {completeChesscomRoundPgn,legacyChesscomRoundId} from '@/lib/broadcast/chesscom-round-export';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{slug:string[]}>}){
 let id:string|undefined;try{id=legacyChesscomRoundId(decodeURIComponent((await params).slug.join('/')))}catch{}if(!id)return new Response('Invalid round identity',{status:400});
 try{const snapshot=await getRoundSnapshot(id),pgn=completeChesscomRoundPgn(snapshot);if(pgn===undefined)return new Response('Complete round history unavailable',{status:409,headers:{'Cache-Control':'no-store'}});if(!pgn)return new Response('No games found for this round',{status:404});return new Response(pgn,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})}catch{return new Response('Round source unavailable',{status:502});}
}
