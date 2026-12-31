// Owned synthetic metadata only; explicit isolated Unix socket, no network DB.
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
const socket=process.env.NVCHESS_ARCHIVE_TEST_SOCKET;
if(!socket||!/^\/tmp\/nvchess-archive-pg\.[a-zA-Z0-9]+\/socket$/.test(socket)) throw Error('isolated socket required');
const pool=new pg.Pool({host:socket,port:54481,user:'debian',database:'nvchess_archive_test'});
const med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
try {
 await pool.query(await readFile('db/schema.sql','utf8'));
 await pool.query(`INSERT INTO broadcasts(id,name,tour_slug,tour_url,tour_info,default_round_id,starts_at,ends_at,status,payload,last_seen_at,updated_at)
 SELECT id,name,id,'https://example.invalid/'||id,info,id||'-1',start_at,end_at,status,
 jsonb_build_object('tour',jsonb_build_object('id',id,'name',name,'slug',id,'url','https://example.invalid/'||id,'info',info),'rounds',(SELECT jsonb_agg(jsonb_build_object('id',id||'-'||j,'name','Round '||j,'url','https://example.invalid/'||id||'/'||j,'startsAt',extract(epoch from start_at)*1000)) FROM generate_series(1,20) j),'group','Synthetic group'),
 timestamp '2026-12-30',timestamp '2026-12-30'
 FROM (SELECT 'synthetic-'||i AS id, CASE WHEN i%5=0 THEN 'Target event ' ELSE 'Generic event ' END||i AS name,
 jsonb_build_object('location','Synthetic location','players','Synthetic players') AS info,
 timestamp '2026-12-30' + (i-3500)*interval '1 day' AS start_at,
 timestamp '2026-12-30' + (i-3499)*interval '1 day' AS end_at,
 CASE WHEN i<=3443 THEN 'finished' WHEN i<=3509 THEN 'live' ELSE 'upcoming' END AS status
 FROM generate_series(1,3559) i) x`);
 await pool.query('ANALYZE broadcasts');
 const source=await readFile('lib/broadcast/archive-database.server.ts','utf8');
 const where=source.match(/const where = "([^"]+)"/)[1];
 const archive=source.match(/const sql = `([\s\S]+?)`;/)[1].replace('${where}',where);
 const archiveLate = `WITH combined AS (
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
 const extras=JSON.stringify([{id:'chesscom:synthetic-guest',endsAt:Date.parse('2026-12-30'),item:{tour:{id:'chesscom:synthetic-guest',name:'Target guest'},status:'finished'}},{id:'synthetic-1',endsAt:Date.parse('2026-12-30'),item:{tour:{id:'synthetic-1'},status:'finished'}}]);
 for(const args of [['','[]',30,0],['target','[]',30,60],['','[]',30,9000],['',extras,30,0],['',extras,30,3440],['missing','[]',30,0]]) {
   const a=await pool.query(archive,args),b=await pool.query(archiveLate,args);
   if(hash(a.rows)!==hash(b.rows))throw Error('late hydration changes archive contract');
 }
 const baselineSource=await readFile('lib/broadcasts.ts','utf8');
 const baseline=baselineSource.match(/const result = await pool.query\(\s*`(SELECT \* FROM \([\s\S]+?updated_at DESC, id)`,\s*\[RECENT_FINISHED_LIMIT\]/)[1];
 const slim=baseline.replaceAll('status, payload, starts_at','status, jsonb_build_object(\'tour\',payload->\'tour\',\'group\',payload->\'group\') AS payload, starts_at');
 const activeOnly=slim.replace(/\s*UNION ALL\s*\(SELECT[\s\S]+?LIMIT \$1\)/,'');
 const cases=[
  {name:'current-list-full',sql:baseline,p:[100],ids:r=>r.rows.map(x=>x.id)},
  {name:'same-list-slim-no-rounds',sql:slim,p:[100],ids:r=>r.rows.map(x=>x.id)},
  {name:'active-list-slim-no-recent-finished',sql:activeOnly,p:[],ids:r=>r.rows.map(x=>x.id)},
  {name:'archive-first-page',sql:archive,p:['','[]',30,0],ids:r=>r.rows[0].items.map(x=>x.tour.id)},
  {name:'archive-term-page',sql:archive,p:['target','[]',30,60],ids:r=>r.rows[0].items.map(x=>x.tour.id)},
  {name:'archive-first-page-late-hydration',sql:archiveLate,p:['','[]',30,0],ids:r=>r.rows[0].items.map(x=>x.tour.id)},
  {name:'archive-term-page-late-hydration',sql:archiveLate,p:['target','[]',30,60],ids:r=>r.rows[0].items.map(x=>x.tour.id)}
 ];
 for(const c of cases){c.ts=[];for(let i=0;i<3;i++)await pool.query(c.sql,c.p);}
 for(let i=0;i<25;i++)for(let k=0;k<cases.length;k++){
  const c=cases[(i+k)%cases.length];const t=performance.now();
  const r=await pool.query(c.sql,c.p);c.ts.push(performance.now()-t);
  const ids=c.ids(r),digest=hash(ids);if(c.digest&&c.digest!==digest)throw Error('order drift');c.digest=digest;c.count=ids.length;c.bytes=Buffer.byteLength(JSON.stringify(r.rows));c.total=r.rows[0]?.total??null;
 }
 if(cases[0].digest!==cases[1].digest)throw Error('slim listing order drift');
 console.log(JSON.stringify({scope:'authored public-shaped synthetic; warm local Unix socket; Node query decode included; no remote latency',rows:3559,cases:cases.map(c=>({name:c.name,median_ms:med(c.ts), samples_ms:c.ts, count:c.count, bytes:c.bytes,digest:c.digest,total:c.total}))},null,2));
}finally{await pool.end();}
