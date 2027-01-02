/** A single existing HTTP response is bounded and retained as raw UTF-8
 * through the supplied native classifier. Never stringify a parsed envelope
 * to manufacture authoritative input, and never issue a new request here. */
export const MAX_CHESSCOM_DETAIL_BYTES=8*1024*1024;
export type ClassifiedCatalogue={provider:'chess_com';kind:'index'|'room'|'unknown';scope:'detail'|'summary'|'unspecified';identity:{slug:string}|null};
export async function readChesscomDetail<T extends ClassifiedCatalogue>(response:Response,expected:{kind:'index'|'room';slug:string},classify:(bytes:Uint8Array)=>T,maxBytes=MAX_CHESSCOM_DETAIL_BYTES):Promise<{observation:T;payload:unknown}>{
 if(!response.ok)throw Error('Chess.com detail unavailable');
 const n=response.headers.get('content-length');if(n!==null&&(!/^\d+$/.test(n)||Number(n)>maxBytes))throw Error('Chess.com detail exceeds limit');
 if(!response.body)throw Error('Chess.com detail has no body');const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)throw Error('Chess.com detail exceeds limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
 // Classify the original bytes, not a reconstructed JavaScript object.
 const observation=classify(bytes);if(observation.provider!=='chess_com'||observation.kind!==expected.kind||observation.scope!=='detail'||observation.identity?.slug!==expected.slug)throw Error('Chess.com detail scope or identity mismatch');
 const payload:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return {observation,payload};
}
