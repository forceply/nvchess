// Durable catalogue ingestion is server-only and never called by public reads.
import type {PoolClient} from "pg";
import type {LichessBroadcast,StoredBroadcast} from "../broadcasts";
import type {BroadcastStatus} from "../../utils/broadcastStatus";
import {getBroadcastWindow} from "../../utils/broadcastStatus";
import {createHash} from "node:crypto";

export type ChesscomSourceIdentity = {kind:"room"|"event";numericId:number};
export type ObservedChesscom = {item:StoredBroadcast;identity:ChesscomSourceIdentity;observedAt:string};
export type DurablePayload = LichessBroadcast & {archiveSource?:{provider:"chesscom"} & ChesscomSourceIdentity};
type Row = {id:string;name:string;slug:string|null;url:string|null;tier:number|null;image:string|null;createdAt:Date|null;info:Record<string,unknown>|null;defaultRoundId:string|null;startsAt:Date|null;endsAt:Date|null;status:BroadcastStatus;payload:DurablePayload;observedAt:Date};
const timestamp=(x:unknown): x is number=>typeof x==="number"&&Number.isFinite(x)&&x>0&&x<8640000000000000;
const positiveId=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>0;
const slugPattern=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,199}$/;
const roundComplete=(r:LichessBroadcast["rounds"][number],now:number)=>r.finished===true||(timestamp(r.finishedAt)&&r.finishedAt<=now);
const roundClearlyActive=(r:LichessBroadcast["rounds"][number],now:number)=>!roundComplete(r,now)&&(r.ongoing===true||(timestamp(r.startsAt)&&r.startsAt>now)||(timestamp(r.endsAt)&&r.endsAt>now));

/** Archive retirement is more conservative than live presentation. Elapsed
 * Lichess dates[1] may be the final scheduled start, not an actual end. */
export function durableStatus(payload:DurablePayload,now:number): {status:BroadcastStatus;startsAt:number|null;endsAt:number|null} {
 const {startsAt,endsAt}=getBroadcastWindow(payload);
 const rounds=Array.isArray(payload.rounds)?payload.rounds:[];
 const explicitEnd=timestamp(payload.tour.endsAt)?payload.tour.endsAt:null;
 const scheduledThrough=payload.tour.dates?.filter(timestamp).at(-1);
 const conflicting=rounds.some(r=>roundClearlyActive(r,now));
 if(startsAt!==null&&startsAt>now)return {status:"upcoming",startsAt,endsAt};
 // A declared elapsed event window is sufficient catalogue retirement only
 // when no actual contradictory round evidence exists. It is not game completion.
 if(explicitEnd!==null&&explicitEnd<=now&&!conflicting)
   return {status:"finished",startsAt,endsAt:explicitEnd};
 const allComplete=rounds.length>0&&rounds.every(r=>roundComplete(r,now));
 if(allComplete&&!conflicting&&!(scheduledThrough&&scheduledThrough>now)&&!(explicitEnd&&explicitEnd>now)){
   const dates=[...rounds.flatMap(r=>[r.finishedAt,r.endsAt,r.startsAt]),scheduledThrough,startsAt].filter(timestamp).filter(t=>t<=now);
   return {status:"finished",startsAt,endsAt:dates.length?Math.max(...dates):null};
 }
 return {status:"live",startsAt,endsAt};
}

export function admitChesscomObservation(o:ObservedChesscom):Row|null{
 const {item,identity}=o;const tour=item?.tour;
 const slug=tour?.slug;
 const observedAt=new Date(o.observedAt);
 if(!slug||!slugPattern.test(slug)||tour.id!=="chesscom:"+slug||tour.url!=="https://www.chess.com/events/"+slug||!tour.name?.trim()||!positiveId(identity?.numericId)||!["event","room"].includes(identity.kind)||!timestamp(observedAt.getTime()))return null;
 const start=tour.startsAt,end=tour.endsAt;
 if((start!==undefined&&!timestamp(start))||(end!==undefined&&!timestamp(end))||(!timestamp(start)&&!timestamp(end))||(timestamp(start)&&timestamp(end)&&end<start))return null;
 const payload:DurablePayload={tour,rounds:item.rounds||[],defaultRoundId:item.defaultRoundId,archiveSource:{provider:"chesscom",...identity}};
 return row(payload,observedAt);
}
export function admitLichessObservation(payload:LichessBroadcast,observedAt:Date):Row|null{
 if(!/^[A-Za-z0-9]{8}$/.test(payload?.tour?.id)||!payload.tour.name?.trim()||!Array.isArray(payload.rounds)||!timestamp(observedAt.getTime()))return null;
 return row(payload,observedAt);
}
function row(payload:DurablePayload,observedAt:Date):Row{
 const t=payload.tour,d=durableStatus(payload,observedAt.getTime());
 return {id:t.id,name:t.name,slug:t.slug??null,url:t.url??null,tier:t.tier??null,image:t.image??null,createdAt:timestamp(t.createdAt)?new Date(t.createdAt):null,info:t.info??null,defaultRoundId:payload.defaultRoundId??null,startsAt:d.startsAt===null?null:new Date(d.startsAt),endsAt:d.endsAt===null?null:new Date(d.endsAt),status:d.status,payload,observedAt};
}
export type IngestionReceipt={observed:number;admitted:number;changed:number;rejected:number;conflicts:number};
const semanticHash=(p:unknown)=>createHash("sha256").update(JSON.stringify(p)??"null").digest("hex");

/** Single provider transaction. Stable identity conflicts never overwrite
 * prior records (including renamed slug for the same numeric identity).
 * Guard older/equal observations and preserve unchanged semantic timestamps. */
export async function persistObservedRows(client:Pick<PoolClient,"query">,rows:(Row|null)[]):Promise<IngestionReceipt>{
 const r:IngestionReceipt={observed:rows.length,admitted:0,changed:0,rejected:0,conflicts:0};
 const unique=new Map<string,Row>();const bad=new Set<string>();
 for(const x of rows){
   if(!x){r.rejected++;continue;}
   const old=unique.get(x.id);
   if(old&&(semanticHash(old.payload.archiveSource)!==semanticHash(x.payload.archiveSource)||(old.observedAt.getTime()===x.observedAt.getTime()&&semanticHash(old.payload)!==semanticHash(x.payload)))){bad.add(x.id);continue;}
   if(!old||x.observedAt>old.observedAt)unique.set(x.id,x);
 }
 for(const id of bad){unique.delete(id);r.conflicts++;}
 // Check in-batch numeric alias collisions before touching any rows.
 const ids=new Map<string,string>();
 for(const x of unique.values()){
   const p=x.payload.archiveSource;if(!p)continue;
   const key=p.kind+":"+p.numericId,other=ids.get(key);
   if(other&&other!==x.id){bad.add(other);bad.add(x.id);}else ids.set(key,x.id);
 }
 for(const id of bad)if(unique.delete(id))r.conflicts++;
 if(!unique.size)return r;
 const result=await client.query(`WITH incoming AS (
     SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(id text,name text,slug text,url text,tier int,image text,"createdAt" timestamptz,info jsonb,"defaultRoundId" text,"startsAt" timestamptz,"endsAt" timestamptz,status text,payload jsonb,"observedAt" timestamptz)
   ), conflicts AS (
     SELECT x.id FROM incoming x
       WHERE x.payload ? 'archiveSource' AND EXISTS (
         SELECT 1 FROM broadcasts b WHERE b.id LIKE 'chesscom:%' AND
         ((b.id=x.id AND b.payload->'archiveSource' IS DISTINCT FROM x.payload->'archiveSource')
          OR (b.id<>x.id AND b.payload->'archiveSource'=x.payload->'archiveSource'))
       )
   ), previous AS (
     SELECT b.id,b.payload,b.status,b.starts_at,b.ends_at,b.last_seen_at
     FROM broadcasts b JOIN incoming x ON b.id=x.id
   ), saved AS (
     INSERT INTO broadcasts(id,name,tour_slug,tour_url,tour_tier,tour_image,tour_created_at,tour_info,default_round_id,starts_at,ends_at,status,payload,last_seen_at,updated_at)
     SELECT id,name,slug,url,tier,image,"createdAt",info,"defaultRoundId","startsAt","endsAt",status,payload,"observedAt","observedAt"
       FROM incoming x WHERE NOT EXISTS(SELECT 1 FROM conflicts c WHERE c.id=x.id)
     ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,tour_slug=EXCLUDED.tour_slug,tour_url=EXCLUDED.tour_url,tour_tier=EXCLUDED.tour_tier,tour_image=EXCLUDED.tour_image,tour_created_at=EXCLUDED.tour_created_at,tour_info=EXCLUDED.tour_info,default_round_id=EXCLUDED.default_round_id,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,status=EXCLUDED.status,payload=EXCLUDED.payload,last_seen_at=EXCLUDED.last_seen_at,
     updated_at=CASE WHEN (broadcasts.payload,broadcasts.status,broadcasts.starts_at,broadcasts.ends_at) IS DISTINCT FROM (EXCLUDED.payload,EXCLUDED.status,EXCLUDED.starts_at,EXCLUDED.ends_at) THEN EXCLUDED.updated_at ELSE broadcasts.updated_at END
     WHERE broadcasts.last_seen_at<EXCLUDED.last_seen_at
     RETURNING id,payload,status,starts_at,ends_at
   )
   SELECT (SELECT count(*) FROM conflicts) AS conflicts,
     (SELECT count(*) FROM saved) AS admitted,
     (SELECT count(*) FROM saved s LEFT JOIN previous p ON p.id=s.id WHERE p.id IS NULL OR (p.payload,p.status,p.starts_at,p.ends_at) IS DISTINCT FROM (s.payload,s.status,s.starts_at,s.ends_at)) AS changed`,
   [JSON.stringify([...unique.values()])]);
 const counts=result.rows[0];r.admitted=Number(counts.admitted);r.changed=Number(counts.changed);r.conflicts+=Number(counts.conflicts);
 return r;
}

export async function retireObservedWindows(client:Pick<PoolClient,"query">,now:Date,provider?:"lichess"|"chesscom"):Promise<number>{
 // Only retire nonfinished records whose actual stored evidence warrants it.
 const result=await client.query("SELECT id,status,starts_at,ends_at,payload FROM broadcasts WHERE status<>'finished' AND last_seen_at<=$2 AND updated_at<=$2 AND ($1::text IS NULL OR ($1='chesscom' AND id LIKE 'chesscom:%') OR ($1='lichess' AND id NOT LIKE 'chesscom:%'))",[provider??null,now]);
 const updates=result.rows.flatMap(old=>{
   const d=durableStatus(old.payload,now.getTime());
   if(d.status===old.status&&(d.startsAt??null)===(old.starts_at?.getTime()??null)&&(d.endsAt??null)===(old.ends_at?.getTime()??null))return [];
   return [{id:old.id,status:d.status,starts_at:d.startsAt===null?null:new Date(d.startsAt),ends_at:d.endsAt===null?null:new Date(d.endsAt)}];
 });
 if(!updates.length)return 0;
 const result2=await client.query(`UPDATE broadcasts b SET status=x.status, starts_at=x.starts_at, ends_at=x.ends_at,updated_at=$2 FROM jsonb_to_recordset($1::jsonb) AS x(id text,status text,starts_at timestamptz,ends_at timestamptz) WHERE b.id=x.id`,[JSON.stringify(updates),now]);
 return result2.rowCount??0;
}
