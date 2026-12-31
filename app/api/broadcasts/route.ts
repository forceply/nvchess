import {withCanonicalTimeControl} from "@/lib/broadcast/time-control.server";
import {NextResponse} from "next/server";
import {fixtureMode,fixtureEvent,fixtureUpcoming,fixtureArchive,fixtureChesscomArchive} from "@/lib/broadcast/synthetic-ci";
import {getCachedBroadcasts} from "@/lib/broadcastsCache";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){
  const params=new URL(request.url).searchParams;const status=params.get("status");
  try{
    const result=fixtureMode()?{items:[fixtureEvent,fixtureUpcoming,fixtureArchive,fixtureChesscomArchive],observedAt:new Date().toISOString(),stale:false,chesscomCoverage:"fresh",chesscomCoverageByStatus:{live:"fresh",upcoming:"fresh",finished:"fresh"},chesscomObservedAt:null}:await getCachedBroadcasts();
    const tournaments=result.items.filter(x=>status?x.status===status:params.get("scope")!=="current"||x.status!=="finished");
    return NextResponse.json(tournaments.map(withCanonicalTimeControl),{headers:{
      "Cache-Control":result.stale||result.chesscomCoverage!=="fresh"?"no-store":"public, s-maxage=60, stale-while-revalidate=90",
      "X-NVChess-Stale":String(result.stale),
      "X-NVChess-Observed-At":result.observedAt,
      "X-NVChess-Chesscom-Coverage":result.chesscomCoverage,
      "X-NVChess-Chesscom-Live-Coverage":result.chesscomCoverageByStatus.live,
      "X-NVChess-Chesscom-Upcoming-Coverage":result.chesscomCoverageByStatus.upcoming,
      "X-NVChess-Chesscom-Finished-Coverage":result.chesscomCoverageByStatus.finished,
      ...(result.chesscomObservedAt?{"X-NVChess-Chesscom-Observed-At":result.chesscomObservedAt}:{})
    }});
  }catch{return NextResponse.json({error:"Broadcast catalogue unavailable"},{status:502});}
}
