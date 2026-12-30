import {getAllBroadcasts} from './broadcasts';
import type {StoredBroadcast} from './broadcasts';
interface Catalogue {items:StoredBroadcast[];observedAt:string;stale:boolean;}
let cache:Catalogue|null=null,pending:Promise<Catalogue>|null=null;const TTL=90_000;
export async function getCachedBroadcasts():Promise<Catalogue>{if(cache&&Date.now()-Date.parse(cache.observedAt)<TTL)return cache;if(pending)return pending;pending=(async()=>{try{const items=await getAllBroadcasts(false);if(!Array.isArray(items))throw Error('Invalid catalogue');if(!items.length&&cache?.items.length)return {...cache,stale:true};cache={items,observedAt:new Date().toISOString(),stale:false};return cache;}catch(e){if(cache)return {...cache,stale:true};throw e;}finally{pending=null;}})();return pending;}
export function invalidateBroadcastsCache(){if(cache)cache={...cache,observedAt:new Date(0).toISOString()};}
