/** A single existing HTTP response is bounded and retained as raw UTF-8
 * through the supplied native classifier. Never stringify a parsed envelope
 * to manufacture authoritative input, and never issue a new request here. */
export const MAX_CHESSCOM_DETAIL_BYTES=8*1024*1024;
export type ClassifiedCatalogue={provider:'chess_com';kind:'index'|'room'|'unknown';scope:'detail'|'summary'|'unspecified';identity:{slug:string}|null};
export async function readBoundedChesscomBody(response:Response,maxBytes=MAX_CHESSCOM_DETAIL_BYTES):Promise<Uint8Array>{
 if(!response.ok)throw Error('Chess.com detail unavailable');
 const n=response.headers.get('content-length');if(n!==null&&(!/^\d+$/.test(n)||Number(n)>maxBytes))throw Error('Chess.com detail exceeds limit');
 if(!response.body)throw Error('Chess.com detail has no body');const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)throw Error('Chess.com detail exceeds limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
 return bytes;
}
export async function readChesscomDetail<T extends ClassifiedCatalogue>(response:Response,expected:{kind:'index'|'room';slug:string},classify:(bytes:Uint8Array)=>T,maxBytes=MAX_CHESSCOM_DETAIL_BYTES):Promise<{observation:T;payload:unknown;bytes:Uint8Array}>{
 const bytes=await readBoundedChesscomBody(response,maxBytes);
 // Classify the original bytes, not a reconstructed JavaScript object.
 const observation=classify(bytes);if(observation.provider!=='chess_com'||observation.kind!==expected.kind||observation.scope!=='detail'||observation.identity?.slug!==expected.slug)throw Error('Chess.com detail scope or identity mismatch');
 const payload:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return {observation,payload,bytes};
}

/** Structural byte ranges for one shallow `results` array. Outer JSON is
 * parsed once for syntax/UTF-8, but individual native classifier input is the
 * exact original byte slice (including duplicate keys and escape spellings).
 * No alternate provider field interpretation; fail closed on duplicate root
 * results keys or unexpected element shape. */
export function chesscomSearchEntryBytes(bytes:Uint8Array,maxEntries=1000):{payload:{results:unknown[]};entries:Uint8Array[]}{
 if(bytes.byteLength>MAX_CHESSCOM_DETAIL_BYTES)throw Error('Chess.com search exceeds limit');
 const decoder=new TextDecoder('utf-8',{fatal:true}),payload:unknown=JSON.parse(decoder.decode(bytes));if(!payload||typeof payload!=='object'||Array.isArray(payload)||!Array.isArray((payload as {results?:unknown}).results))throw Error('Invalid Chess.com search response');
 const result=payload as {results:unknown[]};if(result.results.length>maxEntries)throw Error('Chess.com search entry limit');
 let at=0;const space=()=>{while(bytes[at]===32||bytes[at]===9||bytes[at]===10||bytes[at]===13)at++;};
 const string=()=>{const start=at;if(bytes[at++]!==34)throw Error('Invalid JSON string');while(at<bytes.length){const b=bytes[at++];if(b===34)return [start,at] as const;if(b===92)at++;}throw Error('Unclosed JSON string');};
 const value=()=>{space();const start=at;if(bytes[at]===34){string();return [start,at] as const;}if(bytes[at]===123||bytes[at]===91){const stack:number[]=[];while(at<bytes.length){const b=bytes[at];if(b===34){string();continue;}at++;if(b===123)stack.push(125);else if(b===91)stack.push(93);else if(b===125||b===93){if(stack.pop()!==b)throw Error('Invalid JSON structure');if(!stack.length)return [start,at] as const;}}throw Error('Unclosed JSON value');}
  while(at<bytes.length&&![44,93,125,32,9,10,13].includes(bytes[at]))at++;if(at===start)throw Error('Invalid JSON primitive');return [start,at] as const;};
 space();if(bytes[at++]!==123)throw Error('Invalid search object');let found=false;const entries:Uint8Array[]=[];
 for(;;){space();if(bytes[at]===125){at++;break;}const [a,b]=string();const k=JSON.parse(decoder.decode(bytes.subarray(a,b)));space();if(bytes[at++]!==58)throw Error('Invalid search object');space();
  if(k==='results'){if(found)throw Error('Duplicate search results');found=true;if(bytes[at++]!==91)throw Error('Invalid search results');space();if(bytes[at]!==93)for(;;){space();if(bytes[at]!==123)throw Error('Invalid search entry');const [s,e]=value();entries.push(bytes.subarray(s,e));if(entries.length>maxEntries)throw Error('Chess.com search entry limit');space();if(bytes[at]!==44)break;at++;}if(bytes[at++]!==93)throw Error('Invalid search results');}
  else value();space();if(bytes[at]===125){at++;break;}if(bytes[at++]!==44)throw Error('Invalid search object');
 }
 space();if(!found||at!==bytes.length||entries.length!==result.results.length)throw Error('Search scope mismatch');return {payload:result,entries};
}
