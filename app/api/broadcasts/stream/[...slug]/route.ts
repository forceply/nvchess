import {getRoundSnapshot} from '@/lib/broadcast/round-snapshot.server';
import {completeChesscomRoundPgn,legacyChesscomRoundId} from '@/lib/broadcast/chesscom-round-export';
export const runtime='nodejs';
/** Compatibility endpoint: existing app uses round-data. No independent
 * per-spectator subscription or per-board fallback loop. Only complete
 * verified snapshots are streamed, and the stream ends on coverage loss. */
export async function GET(request:Request,{params}:{params:Promise<{slug:string[]}>}){
 let id:string|undefined;try{id=legacyChesscomRoundId(decodeURIComponent((await params).slug.join('/')))}catch{}if(!id)return new Response('Invalid round identity',{status:400});
 try{const initial=await getRoundSnapshot(id),pgn=completeChesscomRoundPgn(initial);if(pgn===undefined)return new Response('Complete round history unavailable',{status:409,headers:{'Cache-Control':'no-store'}});if(!pgn)return new Response('No games found for this round',{status:404});
  let timer:ReturnType<typeof setTimeout>|undefined,closed=false;const encoder=new TextEncoder();let revision=initial.revision;let finishCallback:(()=>void)|undefined;const abort=()=>{closed=true;if(timer)clearTimeout(timer);if(finishCallback)request.signal.removeEventListener("abort",finishCallback);};
  const stream=new ReadableStream({start(controller){const finish=()=>{if(closed)return;abort();request.signal.removeEventListener('abort',finish);try{controller.close()}catch{}};finishCallback=finish;if(request.signal.aborted){finish();return;}request.signal.addEventListener('abort',finish,{once:true});controller.enqueue(encoder.encode(pgn+'\n\n\n'));const poll=async()=>{if(closed)return;try{const snapshot=await getRoundSnapshot(id!),full=completeChesscomRoundPgn(snapshot);if(closed)return;if(full===undefined){finish();return;}if(snapshot.revision!==revision){revision=snapshot.revision;if(controller.desiredSize!==null&&controller.desiredSize>0)controller.enqueue(encoder.encode(full+'\n\n\n'));else{finish();return;}}timer=setTimeout(poll,30000);}catch{finish();}};timer=setTimeout(poll,30000);},cancel(){abort();}});
  return new Response(stream,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
 }catch{return new Response('Round source unavailable',{status:502});}
}
