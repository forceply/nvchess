import {fixtureMode,roundFixture} from '@/lib/broadcast/synthetic-ci';
import {NextResponse} from 'next/server';
import {getRoundSnapshot,roundSource} from '@/lib/broadcast/round-snapshot.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){const {id}=await params;try{roundSource(id);}catch{return NextResponse.json({error:'Invalid round'},{status:400});}try{const snapshot=await getRoundSnapshot(id,fixtureMode()&&id==='test1234'?roundFixture:undefined);return NextResponse.json(snapshot,{headers:{'Cache-Control':snapshot.stale?'no-store':`public, s-maxage=${snapshot.provider==='chess.com'?25:7}, stale-while-revalidate=5`,'ETag':`"${snapshot.revision}"`}});}catch{return NextResponse.json({error:'Round source unavailable'},{status:502});}}
