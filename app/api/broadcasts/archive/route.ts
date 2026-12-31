import {withCanonicalTimeControl} from "@/lib/broadcast/time-control.server";
import {fixtureMode,fixtureArchive,fixtureChesscomArchive} from "@/lib/broadcast/synthetic-ci";
import { NextResponse } from "next/server";
import { getDirectBroadcastsByStatus } from "@/lib/directBroadcasts";
import { getCachedBroadcasts } from "@/lib/broadcastsCache";
import { fetchChesscomCatalogue } from "@/lib/chesscom";
import {archiveCandidates,archiveOrder} from "@/lib/broadcast/archive-catalogue";
import { pool } from "@/lib/db";
import {archiveDatabasePage,readDurableArchivePage} from "@/lib/broadcast/archive-database.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawPage = Number.parseInt(params.get("page") || "1", 10);
  const rawLimit = Number.parseInt(params.get("limit") || "20", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 20;
  const page = Number.isSafeInteger(rawPage) ? Math.max(1, Math.min(rawPage,Math.floor(Number.MAX_SAFE_INTEGER/limit))) : 1;
  const term = (params.get("search") || "").trim().toLowerCase();
  const offset = (page - 1) * limit;
  const response = (items: unknown[], totalCount: number, source: string,coverage?:unknown) =>
    NextResponse.json({items:items.map(withCanonicalTimeControl),page,limit,totalCount,totalPages:Math.max(1,Math.ceil(totalCount/limit)),source,...(coverage?{coverage}:{})}, { headers: { "Cache-Control": "no-store" } });

  if(fixtureMode()){const items=[fixtureArchive,fixtureChesscomArchive].filter(item=>item.tour.name.toLowerCase().includes(term));return response(items.slice(offset,offset+limit),items.length,"synthetic-fixture")}
  // Cutover requires an explicit verified operator marker in existing schema.
  // Once active, ordinary archive requests never fetch online catalogues.
  try{
    const stored=await readDurableArchivePage(pool,term,limit,offset);
    if(stored)return response(stored.items,stored.total,"neon",stored.coverage);
  }catch{
    return NextResponse.json({error:"Archive temporarily unavailable"},{status:502});
  }
  // The current provider catalogue is intentionally bounded, not a complete
  // Chess.com historical database. Include featured completed rooms and past
  // results even when Neon succeeds; the provider's identity is preserved.
  const [chesscom,current]=await Promise.all([
    fetchChesscomCatalogue("all"),
    getCachedBroadcasts().catch(()=>null),
  ]);
  const candidates=archiveCandidates([
    ...(current?.items.filter(x=>!x.tour.id.startsWith("chesscom:"))??[]),
    ...chesscom.items,
  ],term);
  const coverage={lichess:"database",chesscom:chesscom.coverageByStatus.finished,chesscomScope:"recent-provider-catalogue",chesscomObservedAt:chesscom.observedAt};
  try {
    const row=await archiveDatabasePage(pool,term,candidates,limit,offset);
    return response(row.items,Number(row.total),"neon+chesscom-recent",coverage);
  } catch (error) {
    console.warn("[/api/broadcasts/archive] Database lookup failed, using direct feeds.");
  }

  try {
    const direct = await getDirectBroadcastsByStatus("finished");
    const matching = archiveCandidates([...direct,...chesscom.items],term).sort(archiveOrder);
    return response(matching.slice(offset,offset+limit),matching.length,"direct",{...coverage,lichess:"direct"});
  } catch (error) {
    // Do not erase the remaining provider's known archived events.
    const matching=candidates.sort(archiveOrder);
    if(matching.length||chesscom.coverage!=="unavailable")
      return response(matching.slice(offset,offset+limit),matching.length,"partial",{...coverage,lichess:"unavailable"});
    return NextResponse.json({ error: "Upstream broadcasts unavailable" }, { status: 502 });
  }
}
