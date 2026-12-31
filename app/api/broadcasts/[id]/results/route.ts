import {fixtureMode,fixtureEvent,fixtureChesscomArchive,chesscomRoomFixture,resultFixture} from "@/lib/broadcast/synthetic-ci";
import {NextResponse} from "next/server";
import {pool} from "@/lib/db";
import {getDirectBroadcastById} from "@/lib/directBroadcasts";
import {explicitChessResultsReference,getChessResults} from "@/lib/results/chess-results.server";
import {chesscomRoomResults,deriveChesscomRoomResult} from "@/lib/results/chesscom.server";
import {resultViews,type ResultView,type ResultResponse} from "@/lib/results/contracts";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const view=new URL(request.url).searchParams.get('view')??'standings';
 if(!/^(?:[a-zA-Z0-9_-]{1,64}|chesscom:[a-zA-Z0-9_-]{1,128})$/.test(id)||!resultViews.includes(view as ResultView))return NextResponse.json({error:"Invalid broadcast or table"},{status:400});
 if(fixtureMode()&&id===fixtureChesscomArchive.tour.id){
  return NextResponse.json(deriveChesscomRoomResult(await chesscomRoomFixture(),id.slice(9),view as ResultView,new Date().toISOString()),{headers:{"Cache-Control":"no-store"}});
 }
 let event:any=fixtureMode()&&id===fixtureEvent.tour.id?fixtureEvent:null;try{if(!event){const {rows}=await pool.query('SELECT payload FROM broadcasts WHERE id=$1',[id]);event=rows[0]?.payload??null;}}catch{}
 if(!event)try{event=await getDirectBroadcastById(id);}catch{return NextResponse.json({status:"fetch_failed",source:null,message:"Broadcast information unavailable."} satisfies ResultResponse,{status:502});}
 if(!event)return NextResponse.json({status:"not_linked",source:null,message:"Broadcast not found."} satisfies ResultResponse,{status:404});
 const ref=explicitChessResultsReference(event.tour?.info);if(!ref&&id.startsWith("chesscom:")){const observed=await chesscomRoomResults(id.slice(9),view as ResultView);return NextResponse.json(observed,{headers:{"Cache-Control":observed.status==="available"?"public, s-maxage=120":"no-store"}});}
 if(!ref)return NextResponse.json({status:"not_linked",source:null,message:"No verified official results link is attached to this broadcast."} satisfies ResultResponse);
 const result=await getChessResults(ref,view as ResultView,fixtureMode()&&id===fixtureEvent.tour.id?()=>resultFixture(view):undefined);return NextResponse.json(result,{headers:{'Cache-Control':result.status==='available'&&!result.stale?'public, s-maxage=300, stale-while-revalidate=3600':'no-store'}});
}
