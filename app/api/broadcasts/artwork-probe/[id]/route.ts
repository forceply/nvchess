import {pool} from "@/lib/db";
import {probePublicLichessArtwork} from "@/lib/broadcast/lichess-artwork-probe";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=10;

// An unlinked, authenticated Vercel preview-only experiment for a single
// verified catalogue entry. Do not merge this diagnostic route into beta or
// turn it into a general-purpose relay. No browser page invokes it.
const PROBE_ID="JRBzfq7p";
let attempted=false;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"};
const json=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  if(process.env.VERCEL!=="1"||process.env.VERCEL_ENV!=="preview")return json(404,{error:"Not found"});
  const {id}=await params;
  if(id!==PROBE_ID||new URL(request.url).search)return json(404,{error:"Not found"});
  if(attempted)return json(429,{error:"Probe already attempted on this instance"});
  attempted=true;
  try{
    const {rows}=await pool.query(
      "SELECT tour_image FROM broadcasts WHERE id=$1 AND payload->'tour'->>'id'=$1 AND payload->'tour'->>'image'=tour_image LIMIT 1",
      [id]);
    const result=await probePublicLichessArtwork(rows[0]?.tour_image);
    if(result.ok===false)return json(502,{reason:result.reason,upstreamStatus:result.upstreamStatus,corp:result.corp});
    // The only retained copy is the bounded in-flight response. No cache,
    // write to storage, redirect following or background refresh.
    return new Response(result.bytes,{status:200,headers:{...headers,"Content-Type":result.contentType}});
  }catch{return json(502,{reason:"stored-image-unavailable"});}
}
