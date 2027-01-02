import {describe,expect,it,jest} from "@jest/globals";
import {fetchChesscomCatalogue} from "../chesscom";
import {archiveCandidates,archiveOrder} from "../broadcast/archive-catalogue";
import {deriveClientStatus} from "../../utils/broadcastStatus";
import {normalizeCatalogueItems} from "../broadcastsCache";
import type {StoredBroadcast} from "../broadcasts";

const jsonResponse=(value:unknown)=>new Response(JSON.stringify(value),{headers:{"Content-Type":"application/json"}});
const now=Date.parse("2026-12-31T00:32:00Z");
const past=new Date(now-86400000).toISOString();
const end=new Date(now-1000).toISOString();
const future=new Date(now+86400000).toISOString();
const event=(slug:string,startAt=past,endAt=end,roomIds?:string)=>({event:{id:slug==="future"?3:4,slug,name:slug,startAt,endAt,roomIds}});
describe("completed provider discovery and bounded archive",()=>{
 it("retains completed featured rooms independently from current and past feed labels",async()=>{
  const clock=jest.spyOn(Date,"now").mockReturnValue(now);
  let phase=0,calls=0;
  const fetch=jest.spyOn(globalThis,"fetch").mockImplementation(async(url,options)=>{
   calls++;
   if(String(url).includes("/index/"))return phase===5&&String(url).endsWith("/future")?new Response("",{status:404}):phase===3?new Response("{} operational",{status:502}):jsonResponse({index:{id:4,slug:"blitz",name:"Synthetic Blitz"},rooms:phase===4?[{id:1,slug:"blitz-open",name:"Open",startAt:past,endAt:end}]:[{id:1,slug:"blitz-open",name:"Open",startAt:past,endAt:end},{id:2,slug:"blitz-women",name:"Women",startAt:past,endAt:end}]});
   const body=JSON.parse(String(options?.body));
   if(phase===2||phase===1&&body.home)return new Response("",{status:429});
   if(body.home)return jsonResponse({results:[event("blitz",past,end,"1|2"),...(phase===4?[event("no-dates","invalid","invalid")]:[])]});
   if(body.timeFilter==="upcoming")return jsonResponse({results:phase===0||phase===5?[event("future",future,new Date(now+172800000).toISOString(),phase===5?"3|4":undefined)]:[]});
   return jsonResponse({results:[]});
  });
  try{
   const [a,b]=await Promise.all([fetchChesscomCatalogue("all",true),fetchChesscomCatalogue("all",true)]);
   expect(calls).toBe(5);expect(a).toEqual(b);
   expect(a.coverage).toBe("fresh");expect(a.ingestionComplete).toBe(true);expect(a.observations.map(x=>x.identity.numericId)).toEqual([1,2,3]);expect(a.items.map(x=>[x.tour.id,x.status])).toEqual([
    ["chesscom:blitz-open","finished"],["chesscom:blitz-women","finished"],["chesscom:future","upcoming"]]);
   expect(archiveCandidates(a.items,"blitz",now).map(x=>x.tour.id)).toEqual(["chesscom:blitz-open","chesscom:blitz-women"]);
   phase=1;const partial=await fetchChesscomCatalogue("all",true);
   expect(partial.coverage).toBe("partial");expect(partial.items.map(x=>x.tour.id)).toEqual(["chesscom:blitz-open","chesscom:blitz-women"]);
   phase=2;const stale=await fetchChesscomCatalogue("all",true);expect(stale.coverage).toBe("stale");expect(stale.observations).toEqual([]);expect(stale.items).toEqual(partial.items);
   const before=calls;await fetchChesscomCatalogue("all");expect(calls).toBe(before);
   phase=4;const incomplete=await fetchChesscomCatalogue("all",true);expect(incomplete.coverage).toBe("partial");expect(incomplete.observations.map(x=>x.item.tour.id)).toEqual(["chesscom:blitz-open"]);expect(incomplete.items.map(x=>x.tour.id)).toEqual(["chesscom:blitz-open","chesscom:blitz-women"]);
   phase=3;const indexFailure=await fetchChesscomCatalogue("all",true);expect(indexFailure.coverage).toBe("partial");expect(indexFailure.observations).toEqual([]);expect(indexFailure.items.map(x=>x.tour.id)).toEqual(["chesscom:blitz-open","chesscom:blitz-women"]); // verified children survive without a duplicate completed parent
   phase=5;const scoped=await fetchChesscomCatalogue("all",true);
   expect(scoped.coverage).toBe("partial");
   expect(scoped.coverageByStatus).toEqual({live:"fresh",upcoming:"partial",finished:"fresh"});
   expect(scoped.items.find(x=>x.tour.id==="chesscom:future")?.status).toBe("upcoming");
  }finally{fetch.mockRestore();clock.mockRestore();}
 });
 it("normalizes ended provider status and never conflates matching names",()=>{
  const ended:StoredBroadcast={tour:{id:"chesscom:one",name:"Same event",startsAt:now-60000,endsAt:now-1000},rounds:[],status:"live",endsAt:now-1000};
  const l:StoredBroadcast={...ended,tour:{...ended.tour,id:"lichess1"},status:"upcoming"};
  const u:StoredBroadcast={...ended,tour:{...ended.tour,id:"chesscom:future",startsAt:now+1000,endsAt:now+2000},status:"upcoming",endsAt:now+2000};
  expect(deriveClientStatus(ended,now)).toBe("finished");
  expect(normalizeCatalogueItems([ended,l,u],now).map(x=>x.status)).toEqual(["finished","finished","upcoming"]);
  expect(archiveCandidates([ended,l,u],"same",now).sort(archiveOrder).map(x=>x.tour.id)).toEqual(["chesscom:one","lichess1"]);
  expect(archiveCandidates([ended,l,u],"missing",now)).toEqual([]);
 });
});
