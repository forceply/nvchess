import type {Pool} from "pg";
import {durableStatus} from "./archive-ingestion.server";
import {archiveDatabaseExtras,archiveMatches,type ArchiveItem} from "./archive-catalogue";
export async function archiveDatabasePage(pool:Pick<Pool,"query">,term:string,candidates:ArchiveItem[],limit:number,offset:number){
    const where = "WHERE status = 'finished' AND ($1 = '' OR strpos(lower(concat_ws(' ', name, tour_slug, payload->>'group', tour_info->>'location', tour_info->>'players')), $1) > 0)";
    // One database snapshot and one global order/count/pagination. Recent
    // provider entries are bounded JSON parameters, never concatenated SQL.
    // Lichess entries that became finished since the last refresh are included
    // but never duplicated against the persisted archive.
    const sql = `WITH combined AS (
      SELECT id, ends_at, updated_at, NULL::jsonb AS extra_item
        FROM broadcasts ${where}
      UNION ALL
      SELECT e.id,to_timestamp(e."endsAt"/1000.0),NULL::timestamptz,e.item
        FROM jsonb_to_recordset($2::jsonb) AS e(id text,"endsAt" double precision,item jsonb)
        WHERE NOT EXISTS (SELECT 1 FROM broadcasts b WHERE b.id=e.id AND b.status='finished')
    ), selected AS (
      SELECT * FROM combined ORDER BY ends_at DESC NULLS LAST, updated_at DESC NULLS LAST,id LIMIT $3::bigint OFFSET $4::bigint
    ), hydrated AS (
      SELECT s.id,s.ends_at,s.updated_at,COALESCE(s.extra_item,
        jsonb_build_object('status','finished','tour',
          jsonb_build_object('id',b.id,'name',b.name,'slug',b.tour_slug,'url',b.tour_url,'tier',b.tour_tier,'image',b.tour_image)
          || coalesce(b.payload->'tour','{}'::jsonb)
          || jsonb_build_object('startsAt',extract(epoch from b.starts_at)*1000,'endsAt',extract(epoch from b.ends_at)*1000),
          'defaultRoundId',b.default_round_id,'group',b.payload->>'group')) AS item
      FROM selected s LEFT JOIN broadcasts b ON b.id=s.id AND s.extra_item IS NULL
    )
    SELECT (SELECT count(*) FROM combined) AS total,
      coalesce((SELECT jsonb_agg(item ORDER BY ends_at DESC NULLS LAST, updated_at DESC NULLS LAST,id) FROM hydrated),'[]'::jsonb) AS items`;
    const result=await pool.query(sql,[term,JSON.stringify(archiveDatabaseExtras(candidates)),limit,offset]);
    const row=result.rows[0];
  return {items:row.items,total:Number(row.total)};
}

/** No upstream calls. One repeatable-read snapshot for retirement candidates,
 * archive count/order/page, and explicit operator admission marker. */
export async function readDurableArchivePage(pool:Pick<Pool,"connect">,term:string,limit:number,offset:number,now=Date.now()){
 const client=await pool.connect();
 try{
   await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
   const marker=await client.query("SELECT key,last_checked_at FROM broadcast_refresh_state WHERE key IN ('broadcasts:chesscom:archive-ready','broadcasts:chesscom:observed','broadcasts:chesscom:complete','broadcasts')");
   if(!marker.rows.some(row=>row.key==='broadcasts:chesscom:archive-ready')){await client.query("COMMIT");return null;}
   const pending=await client.query("SELECT payload, status, starts_at, ends_at FROM broadcasts WHERE status<>'finished' AND (ends_at IS NULL OR ends_at<=to_timestamp($1/1000.0))",[now]);
   const candidates:ArchiveItem[]=pending.rows.flatMap(row=>{
     const status=durableStatus(row.payload,now);
     if(status.status!=="finished")return [];
     const {rounds,archiveSource,...rest}=row.payload;
     const item={...rest,status:"finished",startsAt:status.startsAt,endsAt:status.endsAt,tour:{...rest.tour,startsAt:status.startsAt,endsAt:status.endsAt}} as ArchiveItem;
     return archiveMatches(item,term)?[item]:[];
   });
   const result=await archiveDatabasePage(client,term,candidates,limit,offset);
   await client.query("COMMIT");
   return {...result,coverage:{lichess:"database",chesscom:"database",chesscomScope:"observed-provider-catalogue",chesscomObservedAt:marker.rows.find(r=>r.key==="broadcasts:chesscom:observed")?.last_checked_at??null,chesscomCompleteAt:marker.rows.find(r=>r.key==="broadcasts:chesscom:complete")?.last_checked_at??null,lichessObservedAt:marker.rows.find(r=>r.key==="broadcasts")?.last_checked_at??null}};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
