import "server-only";
import {unstable_cache} from "next/cache";
import {getCachedBroadcasts,normalizeCatalogueItems,type Catalogue} from "../broadcastsCache";
import {createCatalogueGate,CATALOGUE_COOLDOWN_MS} from "./catalogue-gate";
import {fixtureEvent,fixtureUpcoming,fixtureArchive,fixtureChesscomArchive} from "./synthetic-ci";
type CachedCatalogue={ok:true;value:Catalogue}|{ok:false;refreshAfter:string};
const observe=async(load:()=>Promise<Catalogue>):Promise<CachedCatalogue>=>{
 try{return {ok:true,value:await load()}}catch{return {ok:false,refreshAfter:new Date(Date.now()+CATALOGUE_COOLDOWN_MS).toISOString()}}
};
export class CatalogueUnavailable extends Error{constructor(readonly refreshAfter:string){super("Broadcast catalogue unavailable")}}
/** Fixed shared regional key independent of user, query, and view. SWR
 * permits a prior valid receipt during refresh; no global lock claim. */
const regionalCatalogue=unstable_cache(()=>observe(getCachedBroadcasts),["nvchess-catalogue-observation-v3"],{revalidate:60});
const fixtureGate=createCatalogueGate<Catalogue>(async()=>({items:[fixtureEvent,fixtureUpcoming,fixtureArchive,fixtureChesscomArchive],observedAt:new Date().toISOString(),stale:false,chesscomCoverage:"fresh",chesscomCoverageByStatus:{live:"fresh",upcoming:"fresh",finished:"fresh"},chesscomObservedAt:null,lichessSource:"stored",lichessObservedAt:new Date().toISOString()}),()=>true,value=>({...value,stale:true}));
const regionalFixture=unstable_cache(()=>observe(fixtureGate.read),["nvchess-fixture-observation-v3"],{revalidate:60});
export async function publicCatalogue(fixture:boolean):Promise<Catalogue>{
 const cached=fixture?await regionalFixture():await regionalCatalogue();
 if(cached.ok===false)throw new CatalogueUnavailable(cached.refreshAfter);
 const result=cached.value,overdue=result.refreshAfter&&Date.now()>Date.parse(result.refreshAfter)+30_000;
 return fixture?result:{...result,revalidationPending:Boolean(overdue)&&!result.stale,items:normalizeCatalogueItems(result.items)};
}
