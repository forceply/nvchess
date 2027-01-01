import {withCanonicalTimeControl} from "@/lib/broadcast/time-control.server";
import {NextResponse} from "next/server";
import {fixtureMode} from "@/lib/broadcast/synthetic-ci";
import {publicCatalogue,CatalogueUnavailable} from "@/lib/broadcast/catalogue-cache.server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){
  const params=new URL(request.url).searchParams;const status=params.get("status");
  try{
    const result=await publicCatalogue(fixtureMode());
    const tournaments=result.items.filter(x=>status?x.status===status:params.get("scope")!=="current"||x.status!=="finished");
    return NextResponse.json(tournaments.map(withCanonicalTimeControl),{headers:{
      "Cache-Control":params.get("refresh")==="1"||result.stale||result.revalidationPending||result.lichessSource!=="stored"||result.chesscomCoverage!=="fresh"?"no-store":"public, s-maxage=60",
      "X-NVChess-Stale":String(result.stale),
      "X-NVChess-Revalidation-Pending":String(Boolean(result.revalidationPending)),
      "X-NVChess-Lichess-Source":result.lichessSource,
      ...(result.lichessObservedAt?{"X-NVChess-Lichess-Observed-At":result.lichessObservedAt}:{}),
      "X-NVChess-Observed-At":result.observedAt,
      ...(result.lastSuccessfulAt?{"X-NVChess-Last-Successful-At":result.lastSuccessfulAt}:{}),
      ...(result.refreshAfter?{"X-NVChess-Refresh-After":result.refreshAfter}:{}),
      "X-NVChess-Chesscom-Coverage":result.chesscomCoverage,
      "X-NVChess-Chesscom-Live-Coverage":result.chesscomCoverageByStatus.live,
      "X-NVChess-Chesscom-Upcoming-Coverage":result.chesscomCoverageByStatus.upcoming,
      "X-NVChess-Chesscom-Finished-Coverage":result.chesscomCoverageByStatus.finished,
      ...(result.chesscomObservedAt?{"X-NVChess-Chesscom-Observed-At":result.chesscomObservedAt}:{})
    }});
  }catch(error){return NextResponse.json({error:"Broadcast catalogue unavailable"},{status:502,headers:{"Cache-Control":"no-store",...(error instanceof CatalogueUnavailable?{"X-NVChess-Refresh-After":error.refreshAfter}:{})}})}
}
