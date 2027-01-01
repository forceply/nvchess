import {getAllBroadcasts} from './broadcasts';
import type {StoredBroadcast} from './broadcasts';
import {fetchChesscomCatalogue,type ProviderCoverage,type CoverageByStatus} from './chesscom';
import {deriveBroadcastStatus,deriveClientStatus} from '../utils/broadcastStatus';
import {createCatalogueGate,type CatalogueReceipt} from './broadcast/catalogue-gate';
export interface Catalogue extends CatalogueReceipt {items:StoredBroadcast[];chesscomCoverage:ProviderCoverage;chesscomCoverageByStatus:CoverageByStatus;chesscomObservedAt:string|null;}
export function normalizeCatalogueItems(items:StoredBroadcast[],now=Date.now()):StoredBroadcast[]{return items.map(item=>item.tour.id.startsWith("chesscom:")?{...item,status:deriveClientStatus(item,now)}:{...item,...deriveBroadcastStatus(item,now)})}
const complete=(value:Catalogue)=>!value.stale&&value.chesscomCoverageByStatus.live==="fresh"&&value.chesscomCoverageByStatus.upcoming==="fresh";
const stale=(value:Catalogue):Catalogue=>({...value,stale:true,chesscomCoverage:"stale",chesscomCoverageByStatus:{live:"stale",upcoming:"stale",finished:"stale"}});
let previousNonempty=false;
const gate=createCatalogueGate<Catalogue>(async()=>{
 const [items,chesscom]=await Promise.all([getAllBroadcasts(true),fetchChesscomCatalogue("all")]);
 if(!Array.isArray(items)||(!items.length&&previousNonempty))throw Error("Invalid or empty catalogue observation");
 previousNonempty=items.length>0;
 return {items,observedAt:new Date().toISOString(),stale:false,chesscomCoverage:chesscom.coverage,chesscomCoverageByStatus:chesscom.coverageByStatus,chesscomObservedAt:chesscom.observedAt};
},complete,stale);
export async function getCachedBroadcasts():Promise<Catalogue>{const result=await gate.read();return {...result,items:normalizeCatalogueItems(result.items)}}
export function invalidateBroadcastsCache(){gate.invalidate()}
