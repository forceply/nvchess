import {getAllBroadcasts} from './broadcasts';
import type {StoredBroadcast} from './broadcasts';
import {fetchChesscomCatalogue,type ProviderCoverage,type CoverageByStatus} from './chesscom';
import {deriveBroadcastStatus,deriveClientStatus} from '../utils/broadcastStatus';
export interface Catalogue {items:StoredBroadcast[];observedAt:string;stale:boolean;chesscomCoverage:ProviderCoverage;chesscomCoverageByStatus:CoverageByStatus;chesscomObservedAt:string|null;}
let cache:Catalogue|null=null,pending:Promise<Catalogue>|null=null;
const TTL=90_000;
export function normalizeCatalogueItems(items:StoredBroadcast[],now=Date.now()):StoredBroadcast[] {
  return items.map(item=>item.tour.id.startsWith("chesscom:")
    ? {...item,status:deriveClientStatus(item,now)}
    : {...item,...deriveBroadcastStatus(item,now)});
}
export async function getCachedBroadcasts():Promise<Catalogue>{
  if(cache&&Date.now()-Date.parse(cache.observedAt)<TTL)return {...cache,items:normalizeCatalogueItems(cache.items)};
  if(pending)return pending;
  pending=(async()=>{
    try{
      // Preserve completed provider sections; the endpoint decides which
      // status/scope to present. The provider adapter coalesces the two
      // simultaneous reads of its source metadata and actual list.
      const [items,chesscom]=await Promise.all([getAllBroadcasts(true),fetchChesscomCatalogue("all")]);
      if(!Array.isArray(items))throw Error("Invalid catalogue");
      if(!items.length&&cache?.items.length)return {...cache,items:normalizeCatalogueItems(cache.items),stale:true,chesscomCoverage:"stale" as const,chesscomCoverageByStatus:{live:"stale",upcoming:"stale",finished:"stale"} as CoverageByStatus};
      cache={items,observedAt:new Date().toISOString(),stale:false,chesscomCoverage:chesscom.coverage,chesscomCoverageByStatus:chesscom.coverageByStatus,chesscomObservedAt:chesscom.observedAt};
      return {...cache,items:normalizeCatalogueItems(cache.items)};
    }catch(e){
      if(cache)return {...cache,items:normalizeCatalogueItems(cache.items),stale:true,chesscomCoverage:"stale" as const,chesscomCoverageByStatus:{live:"stale",upcoming:"stale",finished:"stale"} as CoverageByStatus};
      throw e;
    }finally{pending=null;}
  })();
  return pending;
}
export function invalidateBroadcastsCache(){if(cache)cache={...cache,observedAt:new Date(0).toISOString()};}
