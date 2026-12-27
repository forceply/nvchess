import { NextResponse } from "next/server";
import { getAllDirectBroadcasts, getDirectBroadcastsByStatus } from "@/lib/directBroadcasts";
import { getAllBroadcasts, getBroadcastsByStatus } from "@/lib/broadcasts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const force = params.get("force") === "1";
  const includeFinished = params.get("scope") !== "current";
  try {
    const tournaments = status === "live" || status === "upcoming" || status === "finished"
      ? await (force ? getDirectBroadcastsByStatus(status, true) : getBroadcastsByStatus(status))
      : force
        ? (await getAllDirectBroadcasts(true)).filter((item) => includeFinished || item.status !== "finished")
        : await getAllBroadcasts(includeFinished);
    return NextResponse.json(tournaments, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[/api/broadcasts] Broadcast lookup failed:", error);
    return NextResponse.json({ error: "Upstream broadcasts unavailable" }, { status: 502 });
  }
}
