import type {Pool,PoolClient} from "pg";
import {createHash} from "node:crypto";
import {admitChesscomObservation,admitLichessObservation,persistObservedRows,retireObservedWindows,type ObservedChesscom,type IngestionReceipt} from "./archive-ingestion.server";
import type {LichessBroadcast} from "../broadcasts";

type Provider="lichess"|"chesscom";
type Base={checkedAt:Date;complete:boolean};
export type ProviderObservation=({provider:"lichess";items:LichessBroadcast[]}&Base)|({provider:"chesscom";items:ObservedChesscom[]}&Base);
export type ProviderReceipt={provider:Provider;status:"updated"|"unchanged"|"partial"|"unavailable"|"locked";checkedAt?:string;complete?:boolean;retired?:number}&Partial<IngestionReceipt>;
const LOCK_KEYS={lichess:914227311,chesscom:914227312};
function stable(value:unknown):string{
 if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";
 if(value&&typeof value==="object")return "{"+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+":"+stable(v)).join(",")+"}";
 return JSON.stringify(value)??"null";
}
async function state(client:PoolClient,key:string,hash:string,at:Date,changed:boolean){
 await client.query(`INSERT INTO broadcast_refresh_state(key,dataset_hash,last_checked_at,last_changed_at) VALUES($1,$2,$3,$4)
 ON CONFLICT(key) DO UPDATE SET dataset_hash=EXCLUDED.dataset_hash,last_checked_at=EXCLUDED.last_checked_at,last_changed_at=COALESCE(EXCLUDED.last_changed_at,broadcast_refresh_state.last_changed_at)
 WHERE broadcast_refresh_state.last_checked_at<EXCLUDED.last_checked_at`,[key,hash,at,changed?at:null]);
}
/** Each provider commits separately; failure of one never undoes the other.
 * Fetches occur before lock acquisition; timestamps prevent older writes. */
export async function commitProviderObservation(pool:Pick<Pool,"connect">,obs:ProviderObservation):Promise<ProviderReceipt>{
 const client=await pool.connect(),provider=obs.provider;
 try{
  await client.query("BEGIN");
  const lock=await client.query("SELECT pg_try_advisory_xact_lock($1) AS got",[LOCK_KEYS[provider]]);
  if(!lock.rows[0]?.got){await client.query("ROLLBACK");return {provider,status:"locked"};}
  const rows=provider==="lichess"?obs.items.map(x=>admitLichessObservation(x,obs.checkedAt)):obs.items.map(admitChesscomObservation);
  const receipt=await persistObservedRows(client,rows);
  const retired=await retireObservedWindows(client,obs.checkedAt,provider);
  const complete=obs.complete&&receipt.rejected===0&&receipt.conflicts===0&&rows.length>0;
  const hash=createHash("sha256").update(stable(rows.filter(x=>x!==null).map(x=>({...x!.payload,rounds:[...x!.payload.rounds].sort((a,b)=>a.id.localeCompare(b.id))})).sort((a,b)=>a.tour.id.localeCompare(b.tour.id)))).digest("hex");
  const changed=receipt.changed>0||retired>0;
  await state(client,"broadcasts:"+provider+":observed",hash,obs.checkedAt,changed);
  if(complete){
   await state(client,"broadcasts:"+provider+":complete",hash,obs.checkedAt,changed);
   if(provider==="lichess")await state(client,"broadcasts",hash,obs.checkedAt,changed); // existing clients
  }
  await client.query("COMMIT");
  return {provider,status:complete?(changed?"updated":"unchanged"):"partial",complete,checkedAt:obs.checkedAt.toISOString(),retired,...receipt};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
/** Independent outcomes with sanitized error results; no external reads here. */
export async function commitProviderObservations(pool:Pick<Pool,"connect">,results:{lichess:ProviderObservation|null;chesscom:ProviderObservation|null}):Promise<ProviderReceipt[]>{
 return Promise.all((["lichess","chesscom"] as const).map(async provider=>{
   const observation=results[provider];
   if(!observation||observation.provider!==provider)return {provider,status:"unavailable"} as ProviderReceipt;
   try{return await commitProviderObservation(pool,observation);}
   catch{return {provider,status:"unavailable"} as ProviderReceipt;}
 }));
}
