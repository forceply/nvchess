import type {Pool} from "pg";
import {archiveDatabaseExtras,type ArchiveItem} from "./archive-catalogue";
export async function archiveDatabasePage(pool:Pick<Pool,"query">,term:string,candidates:ArchiveItem[],limit:number,offset:number){
    const where = "WHERE status = 'finished' AND ($1 = '' OR strpos(lower(concat_ws(' ', name, tour_slug, payload->>'group', tour_info->>'location', tour_info->>'players')), $1) > 0)";
    // One database snapshot and one global order/count/pagination. Recent
    // provider entries are bounded JSON parameters, never concatenated SQL.
    // Lichess entries that became finished since the last refresh are included
    // but never duplicated against the persisted archive.
    const sql = `WITH combined AS (
      SELECT id, ends_at, updated_at,
        jsonb_build_object('status','finished','tour',
          jsonb_build_object('id',id,'name',name,'slug',tour_slug,'url',tour_url,'tier',tour_tier,'image',tour_image)
          || coalesce(payload->'tour','{}'::jsonb)
          || jsonb_build_object('startsAt',extract(epoch from starts_at)*1000,'endsAt',extract(epoch from ends_at)*1000),
          'defaultRoundId',default_round_id,'group',payload->>'group') AS item
        FROM broadcasts ${where}
      UNION ALL
      SELECT e.id,to_timestamp(e."endsAt"/1000.0),NULL::timestamptz,e.item
        FROM jsonb_to_recordset($2::jsonb) AS e(id text,"endsAt" double precision,item jsonb)
        WHERE NOT EXISTS (SELECT 1 FROM broadcasts b WHERE b.id=e.id AND b.status='finished')
    ), selected AS (
      SELECT * FROM combined ORDER BY ends_at DESC NULLS LAST, updated_at DESC NULLS LAST,id LIMIT $3::bigint OFFSET $4::bigint
    )
    SELECT (SELECT count(*) FROM combined) AS total,
      coalesce((SELECT jsonb_agg(item ORDER BY ends_at DESC NULLS LAST, updated_at DESC NULLS LAST,id) FROM selected),'[]'::jsonb) AS items`;
    const result=await pool.query(sql,[term,JSON.stringify(archiveDatabaseExtras(candidates)),limit,offset]);
    const row=result.rows[0];
  return {items:row.items,total:Number(row.total)};
}
