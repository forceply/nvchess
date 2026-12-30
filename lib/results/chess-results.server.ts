import "server-only";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import { parseChessResultsUrl, isAllowedChessResultsHost, buildChessResultsExportUrl, classifyExportResponse, parseTournamentXlsx, PlyResultsError, type ChessResultsRef, type TableKind } from "plyresults";
import type { ResultResponse, ResultView } from "./contracts";

const MAX_BYTES=16*1024*1024, TTL=6*60*60*1000, MAX_ENTRIES=32;
const table:Record<ResultView,{art:number;kinds:TableKind[]}>={
 standings:{art:1,kinds:["standings"]},starting_list:{art:0,kinds:["starting_list"]},pairings:{art:2,kinds:["individual_pairings","team_pairings"]},schedule:{art:14,kinds:["round_schedule"]},
};
const cache=new Map<string,Extract<ResultResponse,{status:"available"}>>();
const pending=new Map<string,Promise<ResultResponse>>();
const failures=new Map<string,number>();
function publicV4(ip:string){if(isIP(ip)!==4)return false;const [a,b]=ip.split('.').map(Number);return a>0&&a<224&&a!==10&&a!==127&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&[0,168].includes(b))&&!(a===100&&b>=64&&b<=127)&&!(a===198&&(b===18||b===19));}
/** No arbitrary URL or redirects are ever accepted. DNS pinning ensures the
 * TLS request uses the validated public address, not a second DNS lookup. */
export function validExportRedirect(original:URL,target:URL){
 if(target.protocol!=="https:"||!isAllowedChessResultsHost(target.hostname)||target.port||target.username||target.password||target.hash||target.pathname.toLowerCase()!==original.pathname.toLowerCase())return false;
 for(const [key,value] of original.searchParams)if(target.searchParams.getAll(key).length!==1||target.searchParams.get(key)!==value)return false;
 for(const [key,value] of target.searchParams)if(!original.searchParams.has(key)&&!(key==="SNode"&&/^S[0-9]+$/.test(value)&&target.searchParams.getAll(key).length===1))return false;
 return true;
}
async function download(url:URL,original=url,depth=0):Promise<{bytes:Uint8Array;contentType:string}>{
 if(!validExportRedirect(original,url)||depth>2)throw Error("Unsafe provider URL or redirect");
 const addresses=await lookup(url.hostname,{all:true,family:4,verbatim:true});
 if(!addresses.length||addresses.some(a=>!publicV4(a.address)))throw Error("Provider address rejected");
 return new Promise((resolve,reject)=>{
  const req=request(url,{family:4,lookup:(_h,_o,cb)=>cb(null,addresses[0].address,4),headers:{"User-Agent":"NVChess (accessible broadcast viewer; https://nvchess.com)",Accept:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, text/html"},signal:AbortSignal.timeout(15000)},res=>{
   if([301,302,303,307,308].includes(res.statusCode??0)&&res.headers.location){res.resume();try{const target=new URL(res.headers.location,url);if(!validExportRedirect(original,target)||depth>=2)throw Error("Unsafe provider redirect");void download(target,original,depth+1).then(resolve,reject);}catch(e){reject(e);}return;}
   if(res.statusCode!==200){res.resume();reject(Error("Provider fetch failed"));return;}
   if(Number(res.headers['content-length']??0)>MAX_BYTES){res.destroy();reject(Error("Provider export exceeds limit"));return;}
   let length=0;const chunks:Buffer[]=[];res.on('data',(chunk:Buffer)=>{length+=chunk.length;if(length>MAX_BYTES){res.destroy(Error("Provider export exceeds limit"));return;}chunks.push(chunk);});res.on('error',reject);res.on('end',()=>resolve({bytes:Buffer.concat(chunks,length),contentType:String(res.headers['content-type']??'')}));
  });req.on('error',reject);req.end();
 });
}
// Only an unambiguous explicit link in provider event metadata is accepted.
// Never infer a tournament from a player/title or a user-supplied URL.
export function explicitChessResultsReference(info:unknown):ChessResultsRef|null{
 if(!info||typeof info!=="object"||Array.isArray(info))return null;
 const ids=new Map<string,ChessResultsRef>();
 for(const [key,value] of Object.entries(info)){
  if(!/^(website|standings|results|chessResults|chessResultsUrl)$/i.test(key)||typeof value!=="string")continue;
  try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port)continue;const ref=parseChessResultsUrl(u.href);ids.set(ref.tnr,ref);}catch{}
 }
 return ids.size===1?[...ids.values()][0]:null;
}
function remember(key:string,value:Extract<ResultResponse,{status:"available"}>){cache.delete(key);cache.set(key,value);while(cache.size>MAX_ENTRIES)cache.delete(cache.keys().next().value!);}
export async function getChessResults(reference:ChessResultsRef,view:ResultView,transport=download,now=Date.now()):Promise<ResultResponse>{
 const {art,kinds}=table[view];const ref={tnr:reference.tnr,art,round:null,language:1};const u=new URL(buildChessResultsExportUrl(ref));const key=u.href+'#'+view;const previous=cache.get(key);
 if(previous&&now-Date.parse(previous.observedAt)<TTL)return {...previous,stale:false};
 if((failures.get(key)??0)>now)return previous?{...previous,stale:true}:{status:"fetch_failed",source:u.href,message:"Provider temporarily unavailable. Try again later."};
 if(pending.has(key))return pending.get(key)!;
 const work=(async():Promise<ResultResponse>=>{try{
  const {bytes,contentType}=await transport(u);classifyExportResponse(contentType,bytes);
  const observedAt=new Date(now).toISOString();const snapshot=parseTournamentXlsx(bytes,kinds.length===1?kinds[0]:null,{reference:ref,observed_at:observedAt},{max_input_bytes:MAX_BYTES,max_entry_uncompressed_bytes:MAX_BYTES,max_rows:25000,max_columns:256});
  if(snapshot.view.kind!==view)throw new PlyResultsError('shape_changed','Unexpected result table');
  const result={status:"available",source:u.href,observedAt,stale:false,snapshot} as const;remember(key,result);failures.delete(key);return result;
 }catch(e){failures.delete(key);failures.set(key,now+60000);while(failures.size>MAX_ENTRIES)failures.delete(failures.keys().next().value!);if(previous)return {...previous,stale:true};if(e instanceof PlyResultsError){if(e.code==='not_published')return {status:"not_published",source:u.href,message:"This table has not been published."};return {status:"shape_changed",source:u.href,message:"This published table could not be interpreted safely."};}return {status:"fetch_failed",source:u.href,message:"Provider temporarily unavailable."};}finally{pending.delete(key);}})();pending.set(key,work);return work;
}
