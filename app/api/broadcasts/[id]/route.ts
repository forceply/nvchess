import {withCanonicalTimeControl} from "@/lib/broadcast/time-control.server";
import {fixtureMode,fixtureEvent,fixtureCompactClock,fixtureUpcoming,fixtureArchive,fixtureChesscomArchive,fixtureSectionDirectory,fixtureTeamSection} from "@/lib/broadcast/synthetic-ci";
import { NextResponse } from "next/server";
import { getDirectBroadcastById } from "@/lib/directBroadcasts";
import { pool } from "@/lib/db";
import {mergeTournamentMetadata} from "@/lib/broadcast/tournament-metadata";
import type {StoredBroadcast} from "@/lib/broadcasts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const catalogueMode=new URL(request.url).searchParams.get("catalogue");
  const archiveOnly=catalogueMode==="archive";
  if(fixtureMode()){
    const item=[fixtureEvent,fixtureCompactClock,fixtureUpcoming,fixtureArchive,fixtureChesscomArchive,fixtureSectionDirectory,fixtureTeamSection].find(x=>x.tour.id===id);
    return item?NextResponse.json(withCanonicalTimeControl(item)):NextResponse.json({error:"Broadcast not found"},{status:404});
  }
  let stored:StoredBroadcast|undefined;
  if(!id.startsWith("chesscom:")||archiveOnly||catalogueMode==="archive-detail"){
    try {
      const { rows } = await pool.query("SELECT status, payload FROM broadcasts WHERE id = $1", [id]);
      if (rows[0]) {
        stored={ ...rows[0].payload, status: rows[0].status };
        if(archiveOnly||!id.startsWith("chesscom:"))return NextResponse.json(withCanonicalTimeControl(stored), {
          headers: { "Cache-Control": "no-store" },
        });
      }
    } catch (error) {
      if(archiveOnly)return NextResponse.json({error:"Archive temporarily unavailable"},{status:502});
      console.warn("[/api/broadcasts/[id]] Database lookup failed, using direct feed:", error);
    }
  }

  // Information for archived events must come from the stored catalogue only.
  if(archiveOnly)return NextResponse.json({error:"Broadcast not found"},{status:404});
  const response=(item:StoredBroadcast)=>NextResponse.json(withCanonicalTimeControl(item),{headers:{"Cache-Control":"no-store"}});
  try {
    const tournament = await getDirectBroadcastById(id,catalogueMode==="index");
    if (tournament) return response(mergeTournamentMetadata(stored,tournament));
    if(stored)return response(stored);
    return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
  } catch (error) {
    if(stored)return response(stored);
    console.error("[/api/broadcasts/[id]] Direct lookup failed:", error);
    return NextResponse.json({ error: "Upstream broadcast unavailable" }, { status: 502 });
  }
}
