// Temporary protected beta transport experiment only. Never use as a public image proxy.
// Lichess signs the ordered query; accept the API's exact Large thumbnail form.
const MAX_BYTES = 2 * 1024 * 1024;
const DEADLINE_MS = 3500;
const SIGNED_LARGE = /^https:\/\/image\.lichess\.org\/display\?fmt=(webp|png)&h=400&op=thumbnail&path=([A-Za-z0-9_-]{1,128}\.(?:webp|png|jpe?g))&w=800&sig=[a-f0-9]{40}$/;
type Format = "png" | "webp";

export function allowBetaArtworkProbe(input:{vercel?:string;environment?:string;branch?:string;host:string;query:string;id:string;method:string}):boolean {
  return input.vercel==="1" && input.environment==="production" &&
    input.branch==="beta" && input.host==="beta.nvchess.com" &&
    input.method==="GET" && input.query==="" && input.id==="JRBzfq7p";
}

export function validateStoredLichessArtwork(value: unknown): {url:string;format:Format}|null {
  if (typeof value !== "string" || value.length > 256) return null;
  const match = SIGNED_LARGE.exec(value);
  if (!match || match[0] !== value) return null;
  const format = match[1] as Format;
  if ((format === "png") !== match[2].endsWith(".png")) return null;
  return {url:value,format}; // Never normalize/reorder a signed URL.
}

function ascii(b:Uint8Array,offset:number,length:number):string {
  return String.fromCharCode(...b.subarray(offset,offset+length));
}
function dimensions(bytes:Uint8Array,format:Format):[number,number]|null {
  if(format==="png"){
    if(bytes.length<45 || ![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)
      || ascii(bytes,12,4)!=="IHDR" || ascii(bytes,bytes.length-8,4)!=="IEND")return null;
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(view.getUint32(8)!==13)return null;
    return [view.getUint32(16),view.getUint32(20)];
  }
  if(bytes.length<30 || ascii(bytes,0,4)!=="RIFF" || ascii(bytes,8,4)!=="WEBP")return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(4,true)+8!==bytes.length)return null;
  const chunk=ascii(bytes,12,4),length=view.getUint32(16,true);
  if(length>bytes.length-20)return null;
  if(chunk==="VP8X"&&length===10){
    return [1+bytes[24]+256*bytes[25]+65536*bytes[26],1+bytes[27]+256*bytes[28]+65536*bytes[29]];
  }
  if(chunk==="VP8 "&&length>=10&&bytes[23]===0x9d&&bytes[24]===1&&bytes[25]===0x2a){
    return [view.getUint16(26,true)&0x3fff,view.getUint16(28,true)&0x3fff];
  }
  if(chunk==="VP8L"&&length>=5&&bytes[20]===0x2f){
    const bits=view.getUint32(21,true);
    return [(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1];
  }
  return null;
}

type FailureReason="invalid-url"|"challenge"|"upstream-status"|"restricted-corp"|"private-response"|"invalid-type"|"too-large"|"invalid-image"|"network";
type Failure={ok:false;reason:FailureReason;upstreamStatus?:number;corp?:string;upstreamContentType?:string};
export type ProbeResult=Failure|{ok:true;bytes:Uint8Array;contentType:string;upstreamStatus:200;corp?:string};
const fail=(reason:FailureReason,upstreamStatus?:number,corp?:string,upstreamContentType?:string):Failure=>({ok:false,reason,upstreamStatus,corp,upstreamContentType});

export async function probePublicLichessArtwork(storedUrl:unknown,request:typeof fetch=fetch):Promise<ProbeResult>{
  const approved=validateStoredLichessArtwork(storedUrl);
  if(!approved)return fail("invalid-url");
  const contentType="image/"+approved.format;
  try{
    const response=await request(approved.url,{
      method:"GET",redirect:"manual",credentials:"omit",
      cache:"no-store",signal:AbortSignal.timeout(DEADLINE_MS),
      headers:{Accept:contentType},
    });
    const status=response.status;
    const rawCorp=response.headers.get("cross-origin-resource-policy")?.trim().toLowerCase();
    const corp=rawCorp&&["cross-origin","same-site","same-origin"].includes(rawCorp)?rawCorp:undefined;
    const rawType=response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const observedType=rawType&&["image/png","image/webp","image/jpeg","text/html","text/plain","application/json"].includes(rawType)?rawType:rawType?"other":undefined;
    const reject=async(reason:FailureReason)=>{
      await response.body?.cancel().catch(()=>{});
      return fail(reason,status,corp,observedType);
    };
    if(response.headers.get("cf-mitigated")?.toLowerCase()==="challenge")return reject("challenge");
    if(status!==200)return reject("upstream-status");
    // A transport test must respect explicit source restrictions, not launder
    // them through a same-origin response.
    if(rawCorp&&rawCorp!=="cross-origin")return reject("restricted-corp");
    if(/(?:^|,)\s*private(?:\s|,|=|$)/i.test(response.headers.get("cache-control")??""))return reject("private-response");
    if(response.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!==contentType)return reject("invalid-type");
    const length=response.headers.get("content-length");
    if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES))return reject("too-large");
    if(!response.body)return fail("invalid-image",status,corp);
    const reader=response.body.getReader(),chunks:Uint8Array[]=[];
    let total=0;
    try{
      for(;;){
        const {done,value}=await reader.read();if(done)break;
        total+=value.byteLength;
        if(total>MAX_BYTES)return fail("too-large",status,corp);
        chunks.push(value);
      }
      const bytes=new Uint8Array(total);let offset=0;
      for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
      const size=dimensions(bytes,approved.format);
      if(!size||size[0]!==800||size[1]!==400)return fail("invalid-image",status,corp);
      return {ok:true,bytes,contentType,upstreamStatus:200,corp};
    }finally{await reader.cancel().catch(()=>{});}
  }catch{return fail("network");}
}
