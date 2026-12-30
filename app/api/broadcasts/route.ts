import {NextResponse} from "next/server";
import {fixtureMode,fixtureEvent,fixtureUpcoming,fixtureArchive} from "@/lib/broadcast/synthetic-ci";
import {getCachedBroadcasts} from "@/lib/broadcastsCache";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){const params=new URL(request.url).searchParams;const status=params.get('status');try{const result=fixtureMode()?{items:[fixtureEvent,fixtureUpcoming,fixtureArchive],observedAt:new Date().toISOString(),stale:false}:await getCachedBroadcasts();const tournaments=result.items.filter(x=>status?x.status===status:params.get('scope')!=='current'||x.status!=='finished');return NextResponse.json(tournaments,{headers:{'Cache-Control':result.stale?'no-store':'public, s-maxage=60, stale-while-revalidate=90','X-NVChess-Stale':String(result.stale),'X-NVChess-Observed-At':result.observedAt}});}catch{return NextResponse.json({error:'Broadcast catalogue unavailable'},{status:502});}}
