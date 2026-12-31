import {describe,it,expect} from "@jest/globals";
import {Pool} from "pg";
import {readFile} from "node:fs/promises";
import {admitChesscomObservation,admitLichessObservation,durableStatus,persistObservedRows,retireObservedWindows,type ObservedChesscom} from "../broadcast/archive-ingestion.server";
import {commitProviderObservations} from "../broadcast/archive-refresh.server";
import {readDurableArchivePage} from "../broadcast/archive-database.server";
const now=Date.parse("2026-12-31T02:00:00Z");
const time=(d:number)=>new Date(now+d).toISOString();
const observed=(slug:string,numericId:number,start=-86400000,end:number|undefined=-1000,at=0):ObservedChesscom=>({identity:{kind:"room",numericId},observedAt:time(at),item:{tour:{id:"chesscom:"+slug,slug,name:"Synthetic event",url:"https://www.chess.com/events/"+slug,startsAt:now+start,...(end!==undefined?{endsAt:now+end}:{})},rounds:[],status:"live"}});
describe("durable archive admission",()=>{
 it("does not infer completion from a past scheduled start or a conflicting active round",()=>{
  const old={tour:{id:"abc12345",name:"Synthetic",dates:[now-86400000,now-2000]},rounds:[{id:"round",startsAt:now-2000}]};
  expect(durableStatus(old,now).status).toBe("live");
  expect(durableStatus({...old,rounds:[{...old.rounds[0],finished:true,finishedAt:now-1000}]},now).status).toBe("finished");
  expect(durableStatus({...old,tour:{...old.tour,endsAt:now-1000},rounds:[{...old.rounds[0],ongoing:true}]},now).status).toBe("live");
  expect(admitChesscomObservation(observed("valid",1))?.status).toBe("finished");
  expect(admitChesscomObservation(observed("future",2,1000,2000))?.status).toBe("upcoming");
  expect(admitChesscomObservation({...observed("unknown",3),item:{...observed("unknown",3).item,tour:{...observed("unknown",3).item.tour,endsAt:undefined}}})?.status).toBe("live");
  expect(admitChesscomObservation(observed("invalid/id",4))).toBeNull();
  expect(admitChesscomObservation(observed("reversed",5,2000,1000))).toBeNull();
 });
});
const socket=process.env.NVCHESS_ARCHIVE_TEST_SOCKET;
const run=socket&&/^\/tmp\/nvchess-archive-pg\.[a-zA-Z0-9]+\/socket$/.test(socket)?describe:describe.skip;
run("actual disposable PostgreSQL durable catalogue",()=>{
 it("preserves stable IDs, idempotency, stale updates, retirement, rollback and DB-only exact archive",async()=>{
  const pool=new Pool({host:socket,port:54481,user:"debian",database:"nvchess_archive_test"}),client=await pool.connect();
  const snapshot=async()=> (await client.query("SELECT id,status,name,updated_at,last_seen_at,payload FROM broadcasts ORDER BY id")).rows;
  try{
   await client.query(await readFile("db/schema.sql","utf8"));
   await client.query(await readFile("db/migrations/002_add_broadcast_refresh_state.sql","utf8"));
   const l=admitLichessObservation({tour:{id:"abc12345",name:"Synthetic event",startsAt:now-2000,endsAt:now-1000},rounds:[]},new Date(now));
   const a=observed("open",1),future=observed("future",2,-1000,1000),unknown=observed("unknown",3);
   delete unknown.item.tour.endsAt;
   await client.query("BEGIN");
   expect(await persistObservedRows(client,[l,admitChesscomObservation(a),admitChesscomObservation(future),admitChesscomObservation(unknown)])).toMatchObject({observed:4,admitted:4,changed:4});
   await client.query("COMMIT");
   const first=await snapshot();
   expect(await readDurableArchivePage(pool,"synthetic",10,0,now)).toBeNull();
   expect(await persistObservedRows(client,[admitChesscomObservation(a)])).toMatchObject({admitted:0,changed:0});
   const second={...a,observedAt:time(100)};
   expect(await persistObservedRows(client,[admitChesscomObservation(second)])).toMatchObject({admitted:1,changed:0});
   const next=await snapshot();
   const get=(r:any[],id:string)=>r.find(x=>x.id===id);
   expect(get(next,"chesscom:open").updated_at).toEqual(get(first,"chesscom:open").updated_at);
   expect(get(next,"chesscom:open").last_seen_at).toEqual(new Date(now+100));
   expect(await persistObservedRows(client,[admitChesscomObservation(observed("open",999,-1000,1000,200)),admitChesscomObservation(observed("alias",1,-1000,1000,200))])).toMatchObject({conflicts:2,changed:0});
   expect(await persistObservedRows(client,[admitChesscomObservation(observed("collision1",9)),admitChesscomObservation(observed("collision2",9))])).toMatchObject({conflicts:2,changed:0});
   await client.query("BEGIN");await persistObservedRows(client,[admitChesscomObservation(observed("rollback",10))]);await client.query("ROLLBACK");
   expect(await snapshot()).toEqual(next);
   await client.query("INSERT INTO broadcast_refresh_state(key,last_checked_at) VALUES('broadcasts:chesscom:archive-ready',now())");
   const page=await readDurableArchivePage(pool,"synthetic",2,0,now+2000),page2=await readDurableArchivePage(pool,"synthetic",2,2,now+2000);
   expect(page?.total).toBe(3);expect(page2?.total).toBe(3);
   expect([...page!.items,...page2!.items].map(x=>x.tour.id)).toEqual(["chesscom:future","abc12345","chesscom:open"]);
   expect(await retireObservedWindows(client,new Date(now+2000))).toBe(1);
   const finalized=await readDurableArchivePage(pool,"synthetic",5,0,now+2000);
   expect(finalized?.total).toBe(3);expect(finalized?.items.map(x=>x.tour.id)).toEqual(["chesscom:future","abc12345","chesscom:open"]);
   expect((await snapshot()).find(x=>x.id==="chesscom:unknown")?.status).toBe("live");
   // Force a genuine SQL failure only in the Lichess transaction. Chess.com
   // must commit independently; no prior state or marker is deleted.
   const failed=await commitProviderObservations(pool,{lichess:{provider:"lichess",checkedAt:new Date(now+3000),complete:true,items:[{tour:{id:"bad12345",name:"Bad tier",tier:1000000000000},rounds:[]}]},chesscom:{provider:"chesscom",checkedAt:new Date(now+3000),complete:true,items:[observed("separate",11,-1000,-500,3000)]}});
   expect(failed.map(x=>[x.provider,x.status])).toEqual([["lichess","unavailable"],["chesscom","updated"]]);
   const keys=async()=> (await client.query("SELECT key,last_checked_at FROM broadcast_refresh_state ORDER BY key")).rows;
   const complete=(await keys()).find(x=>x.key==="broadcasts:chesscom:complete").last_checked_at;
   const partial=await commitProviderObservations(pool,{lichess:null,chesscom:{provider:"chesscom",checkedAt:new Date(now+4000),complete:false,items:[observed("partial",12,-1000,-500,4000)]}});
   expect(partial.map(x=>x.status)).toEqual(["unavailable","partial"]);
   expect((await keys()).find(x=>x.key==="broadcasts:chesscom:complete").last_checked_at).toEqual(complete);
   expect((await keys()).find(x=>x.key==="broadcasts:chesscom:observed").last_checked_at).toEqual(new Date(now+4000));
   expect((await snapshot()).some(x=>x.id==="bad12345")).toBe(false);
   expect((await snapshot()).some(x=>x.id==="chesscom:separate")).toBe(true);
  }finally{client.release();await pool.end();}
 });
});
