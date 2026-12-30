import { NextResponse } from "next/server";
import {authorizedRefresh} from "@/lib/broadcast/refresh-auth";
import { getBroadcastRefreshState } from "@/lib/broadcastRefreshState";
import { refreshBroadcasts } from "@/lib/refreshBroadcasts";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if(!authorizedRefresh(request))return NextResponse.json({error:"Unauthorized"},{status:401});
  const force = new URL(request.url).searchParams.get("force") === "1";
  try {
    if (!force) {
      const intervalMs = Number(process.env.BROADCAST_REFRESH_INTERVAL_MINUTES || "60") * 60_000;
      const { lastCheckedAt } = await getBroadcastRefreshState();
      if (lastCheckedAt && Date.now() - Date.parse(lastCheckedAt) < intervalMs) {
        return NextResponse.json({ ok: false, skipped: "fresh" }, { status: 202 });
      }
    }

    const result = await refreshBroadcasts();
    return NextResponse.json(result, {
      status: result.ok ? 200 : "skipped" in result ? 202 : 502,
    });
  } catch (error) {
    console.error("[/api/broadcasts/refresh] Refresh failed:", error);
    return NextResponse.json({ error: "Broadcast refresh failed" }, { status: 502 });
  }
}
