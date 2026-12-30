import { NextResponse } from "next/server";
import {authorizedRefresh} from "@/lib/broadcast/refresh-auth";
import { refreshBroadcasts } from "@/lib/refreshBroadcasts";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if(!authorizedRefresh(request))return NextResponse.json({error:"Unauthorized"},{status:401});
  try {
    const result = await refreshBroadcasts();
    return NextResponse.json(result, {
      status: result.ok ? 200 : "skipped" in result ? 202 : 502,
    });
  } catch (error) {
    console.error("[/api/cron/refresh-broadcasts] Refresh failed:", error);
    return NextResponse.json({ error: "Broadcast refresh failed" }, { status: 502 });
  }
}
