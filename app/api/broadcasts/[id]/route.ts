import {fixtureMode,fixtureEvent} from "@/lib/broadcast/synthetic-ci";
import { NextResponse } from "next/server";
import { getDirectBroadcastById } from "@/lib/directBroadcasts";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  if(fixtureMode()&&id===fixtureEvent.tour.id)return NextResponse.json(fixtureEvent);
  if (!id.startsWith("chesscom:")) {
    try {
      const { rows } = await pool.query("SELECT status, payload FROM broadcasts WHERE id = $1", [id]);
      if (rows[0]) {
        return NextResponse.json({ ...rows[0].payload, status: rows[0].status }, {
          headers: { "Cache-Control": "no-store" },
        });
      }
    } catch (error) {
      console.warn("[/api/broadcasts/[id]] Database lookup failed, using direct feed:", error);
    }
  }

  try {
    const tournament = await getDirectBroadcastById(id);
    if (tournament) return NextResponse.json(tournament, {
      headers: { "Cache-Control": "no-store" },
    });
    return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
  } catch (error) {
    console.error("[/api/broadcasts/[id]] Direct lookup failed:", error);
    return NextResponse.json({ error: "Upstream broadcast unavailable" }, { status: 502 });
  }
}
