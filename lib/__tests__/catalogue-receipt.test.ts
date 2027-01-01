import {describe,expect,it} from "@jest/globals";
import {createCatalogueGate} from "../broadcast/catalogue-gate";
import {catalogueUiReceipt,canRefreshCatalogue,EMPTY_CATALOGUE_RECEIPT} from "../broadcast/catalogue-receipt";
describe("catalogue observation and cooldown",()=>{
 const epoch=Date.UTC(2027,0,1,12);
 it("coalesces concurrent attempts and admits a new observation only after 60s",async()=>{
  let now=epoch,calls=0;let release:()=>void=()=>{};
  const gate=createCatalogueGate(async()=>{calls++;await new Promise<void>(r=>{release=r});return {observedAt:new Date(now).toISOString(),stale:false as boolean,items:[1],lastSuccessfulAt:null as string|null,refreshAfter:""}},()=>true,x=>({...x,stale:true}),{now:()=>now});
  const a=gate.read(),b=gate.read();expect(calls).toBe(1);release();const [receipt,duplicate]=await Promise.all([a,b]);expect(receipt).toEqual(duplicate);now+=59_999;gate.invalidate();expect(await gate.read()).toEqual(receipt);expect(calls).toBe(1);now++;const next=gate.read();expect(calls).toBe(2);release();expect((await next).observedAt).not.toBe(receipt.observedAt);
 });
 it("retains last successful time for partial and failed data, and cools down failures",async()=>{
  let now=epoch,calls=0,mode="good";
  const gate=createCatalogueGate(async()=>{calls++;if(mode==="fail")throw Error("source");return {observedAt:new Date(now).toISOString(),stale:false as boolean,complete:mode==="good",lastSuccessfulAt:null as string|null,refreshAfter:""}},x=>x.complete,x=>({...x,stale:true}),{now:()=>now});
  const good=await gate.read();expect(good.lastSuccessfulAt).toBe(good.observedAt);
  now+=60_000;mode="partial";const partial=await gate.read();expect(partial.lastSuccessfulAt).toBe(good.observedAt);expect(partial.observedAt).not.toBe(good.observedAt);
  now+=60_000;mode="fail";const failed=await gate.read();expect(failed.stale).toBe(true);expect(failed.observedAt).toBe(partial.observedAt);expect(failed.lastSuccessfulAt).toBe(good.observedAt);expect(await gate.read()).toEqual(failed);expect(calls).toBe(3);
  let coldCalls=0;const cold=createCatalogueGate(async()=>{coldCalls++;throw Error("source")},()=>false,x=>x,{now:()=>now});await expect(cold.read()).rejects.toThrow("source");await expect(cold.read()).rejects.toThrow("source");expect(coldCalls).toBe(1);
 });
 it("only admits actual bounded server receipt and never substitutes client time",()=>{
  const headers=new Headers({"X-NVChess-Lichess-Source":"stored","X-NVChess-Observed-At":new Date(epoch).toISOString(),"X-NVChess-Last-Successful-At":new Date(epoch).toISOString(),"X-NVChess-Refresh-After":new Date(epoch+60_000).toISOString(),"X-NVChess-Chesscom-Live-Coverage":"fresh","X-NVChess-Chesscom-Upcoming-Coverage":"fresh"});
  const good=catalogueUiReceipt(headers,EMPTY_CATALOGUE_RECEIPT,epoch);expect(good.status).toBe("fresh");expect(good.lastSuccessfulAt).toBe(new Date(epoch).toISOString());expect(canRefreshCatalogue(good,epoch+59_999)).toBe(false);expect(canRefreshCatalogue(good,epoch+60_000)).toBe(true);
  const partial=catalogueUiReceipt(new Headers({"X-NVChess-Observed-At":new Date(epoch+60_000).toISOString(),"X-NVChess-Chesscom-Live-Coverage":"unavailable"}),good,epoch+60_000);expect(partial.status).toBe("partial");expect(partial.lastSuccessfulAt).toBe(good.lastSuccessfulAt);
  const invalid=catalogueUiReceipt(new Headers({"X-NVChess-Observed-At":"invalid","X-NVChess-Last-Successful-At":new Date(epoch+120_000).toISOString()}),good,epoch);expect(invalid.lastSuccessfulAt).toBe(good.lastSuccessfulAt);expect(catalogueUiReceipt(new Headers(),EMPTY_CATALOGUE_RECEIPT,epoch).lastSuccessfulAt).toBeNull();
 });
 it("distinguishes real source failure from cached revalidation and first partial observation",()=>{
  const observed=new Date(epoch).toISOString(),base={"X-NVChess-Observed-At":observed,"X-NVChess-Lichess-Source":"stored","X-NVChess-Chesscom-Live-Coverage":"fresh","X-NVChess-Chesscom-Upcoming-Coverage":"fresh"};
  const cached=catalogueUiReceipt(new Headers({...base,"X-NVChess-Revalidation-Pending":"true"}),EMPTY_CATALOGUE_RECEIPT,epoch);expect(cached.status).toBe("cached");expect(cached.observedAt).toBe(observed);expect(cached.lastSuccessfulAt).toBeNull();
  const partial=catalogueUiReceipt(new Headers({...base,"X-NVChess-Lichess-Source":"direct-fallback"}),EMPTY_CATALOGUE_RECEIPT,epoch);expect(partial.status).toBe("partial");expect(partial.observedAt).toBe(observed);expect(partial.lichessSource).toBe("direct-fallback");
  const failed=catalogueUiReceipt(new Headers({...base,"X-NVChess-Stale":"true","X-NVChess-Revalidation-Pending":"true"}),cached,epoch);expect(failed.status).toBe("stale");expect(failed.observedAt).toBe(observed);
 });
});
