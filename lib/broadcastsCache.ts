import {getAllBroadcasts} from './broadcasts';
import type {StoredBroadcast,LichessCatalogueSource} from './broadcasts';
import {getBroadcastRefreshState} from './broadcastRefreshState';
import {fetchChesscomCatalogue,type ProviderCoverage,type CoverageByStatus} from './chesscom';
import {deriveBroadcastStatus,deriveClientStatus} from '../utils/broadcastStatus';
import {createCatalogueGate,type CatalogueReceipt} from './broadcast/catalogue-gate';
export interface Catalogue extends CatalogueReceipt {items:StoredBroadcast[];chesscomCoverage:ProviderCoverage;chesscomCoverageByStatus:CoverageByStatus;chesscomObservedAt:string|null;lichessSource:LichessCatalogueSource;lichessObservedAt:string|null;revalidationPending?:boolean;}
export function normalizeCatalogueItems(items:StoredBroadcast[],now=Date.now()):StoredBroadcast[]{return items.map(item=>item.tour.id.startsWith("chesscom:")?{...item,status:deriveClientStatus(item,now)}:{...item,...deriveBroadcastStatus(item,now)})}
const complete=(value:Catalogue)=>!value.stale&&value.lichessSource==="stored"&&value.chesscomCoverageByStatus.live==="fresh"&&value.chesscomCoverageByStatus.upcoming==="fresh";
const stale=(value:Catalogue):Catalogue=>({...value,stale:true,chesscomCoverage:"stale",chesscomCoverageByStatus:{live:"stale",upcoming:"stale",finished:"stale"}});
let previousNonempty=false;
const gate=createCatalogueGate<Catalogue>(async()=>{
 const provenance={lichessSource:"unknown" as LichessCatalogueSource};
 const [items,chesscom,refresh]=await Promise.all([getAllBroadcasts(true,source=>{provenance.lichessSource=source}),fetchChesscomCatalogue("all"),getBroadcastRefreshState().catch(()=>null)]);
 const lichessSource=provenance.lichessSource;
 if(!Array.isArray(items)||(!items.length&&previousNonempty))throw Error("Invalid or empty catalogue observation");
 previousNonempty=items.length>0;
 return {items,observedAt:new Date().toISOString(),stale:false,chesscomCoverage:chesscom.coverage,chesscomCoverageByStatus:chesscom.coverageByStatus,chesscomObservedAt:chesscom.observedAt,lichessSource,lichessObservedAt:lichessSource==="stored"?refresh?.lastCheckedAt??null:null};
},complete,stale);
export async function getCachedBroadcasts():Promise<Catalogue>{const result=await gate.read();return {...result,items:normalizeCatalogueItems(result.items)}}
export function invalidateBroadcastsCache(){gate.invalidate()}
