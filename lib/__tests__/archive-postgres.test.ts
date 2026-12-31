import {describe,expect,it} from "@jest/globals";
import {Pool} from "pg";
import {readFile} from "node:fs/promises";
import {archiveDatabasePage} from "../broadcast/archive-database.server";
import type {ArchiveItem} from "../broadcast/archive-catalogue";

const socket=process.env.NVCHESS_ARCHIVE_TEST_SOCKET;
// Strictly isolated, explicitly named temporary Unix-socket cluster only.
const run=socket&&/^\/tmp\/nvchess-archive-pg\.[a-zA-Z0-9]+\/socket$/.test(socket)?describe:describe.skip;
run("actual disposable PostgreSQL archive query",()=>{
 it("paginates merged provider identity, search counts, null dates and exact boundary without duplicates",async()=>{
  const pool=new Pool({host:socket,port:54481,user:"debian",database:"nvchess_archive_test"});
  const now=Date.parse("2026-12-31T00:32:00Z");
  const item=(id:string,offset:number|null):ArchiveItem=>({tour:{id,name:"Synthetic shared event",endsAt:offset===null?undefined:now+offset},status:"finished",endsAt:offset===null?null:now+offset});
  try{
   await pool.query(await readFile("db/schema.sql","utf8"));
   for(const [id,offset,status] of [["lichess1",-3000,"finished"],["lichess2",-1000,"finished"],["lichess-recent",-2000,"live"],["lichess-null",null,"finished"]] as const){
     const x=item(id,offset);
     await pool.query("INSERT INTO broadcasts(id,name,ends_at,status,payload,last_seen_at,updated_at) VALUES($1,$2,$3,$4,$5,now(),now())",[id,x.tour.name,offset===null?null:new Date(now+offset),status,JSON.stringify(x)]);
   }
   const extra=[item("chesscom:open",-500),item("chesscom:women",-2500),item("lichess-recent",-2000),item("lichess1",-3000),item("chesscom:null",null)];
   const a=await archiveDatabasePage(pool,"synthetic",extra,3,0),b=await archiveDatabasePage(pool,"synthetic",extra,3,3),c=await archiveDatabasePage(pool,"synthetic",extra,3,6);
   expect(a.total).toBe(7);expect(b.total).toBe(7);expect(c.total).toBe(7);
   expect([...a.items,...b.items,...c.items].map(x=>x.tour.id)).toEqual(["chesscom:open","lichess2","lichess-recent","chesscom:women","lichess1","lichess-null","chesscom:null"]);
   expect((await archiveDatabasePage(pool,"synthetic",extra,3,99)).items).toEqual([]);
   expect((await archiveDatabasePage(pool,"missing",[],3,0)).total).toBe(0);
  }finally{await pool.end();}
 });
});
