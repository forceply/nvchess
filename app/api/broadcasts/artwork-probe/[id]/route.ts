import {createHash} from "node:crypto";
import {pool} from "@/lib/db";
import {allowBetaArtworkProbe,probePublicLichessArtwork} from "@/lib/broadcast/lichess-artwork-probe";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=10;

// Temporary unlinked diagnostic on the existing access-protected beta alias
// only. Never enable on main, preview, an arbitrary alias or a different ID.
// The diagnostic does not relay image bytes even on success.
let attempted=false;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"};
const json=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params,url=new URL(request.url);
  if(!allowBetaArtworkProbe({vercel:process.env.VERCEL,environment:process.env.VERCEL_ENV,
    branch:process.env.VERCEL_GIT_COMMIT_REF,host:url.hostname,query:url.search,id,method:request.method}) ||
    request.headers.get("host")!=="beta.nvchess.com")return json(404,{error:"Not found"});
  if(attempted)return json(429,{error:"Probe already attempted on this instance"});
  attempted=true;
  try{
    const {rows}=await pool.query(
      "SELECT tour_image FROM broadcasts WHERE id=$1 AND payload->'tour'->>'id'=$1 AND payload->'tour'->>'image'=tour_image LIMIT 1",
      [id]);
    const result=await probePublicLichessArtwork(rows[0]?.tour_image);
    if(result.ok===false)return json(502,{reason:result.reason,upstreamStatus:result.upstreamStatus,corp:result.corp,upstreamContentType:result.upstreamContentType});
    // Produce evidence and drop the bounded in-flight body. No image relay,
    // public link, permanent archive or cache is created.
    return json(200,{upstreamStatus:result.upstreamStatus,contentType:result.contentType,
      bytes:result.bytes.byteLength,sha256:createHash("sha256").update(result.bytes).digest("hex"),
      width:800,height:400,corp:result.corp});
  }catch{return json(502,{reason:"stored-image-unavailable"});}
}
