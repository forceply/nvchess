import { NextResponse } from "next/server";
import { getDirectBroadcastsMeta } from "@/lib/directBroadcasts";
import { getBroadcastsMeta } from "@/lib/broadcasts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const meta = await getBroadcastsMeta();
    return NextResponse.json(meta.total ? { ...meta, source: "neon" } : await getDirectBroadcastsMeta(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[/api/broadcasts/meta] Direct feeds failed:", error);
    return NextResponse.json({ source: "lichess+chesscom-direct",
      lastCheckedAt: null, lastUpdated: null, datasetHash: null, total: 0,
    }, { status: 502 });
  }
}
