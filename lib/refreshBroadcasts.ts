import {pool} from "./db";
import {ensureBroadcastRefreshStateTable} from "./broadcastRefreshState";
import {invalidateBroadcastsCache} from "./broadcastsCache";
import {fetchLichessBroadcastFeed} from "./directBroadcasts";
import {fetchChesscomCatalogue} from "./chesscom";
import {commitProviderObservations,type ProviderObservation} from "./broadcast/archive-refresh.server";

export async function refreshBroadcasts(){
 await ensureBroadcastRefreshStateTable();
 // Respect each existing provider's bounded transport. No network request
 // inside a database transaction; the sources do not depend on each other.
 const [lichess,chesscom]=await Promise.all([
   fetchLichessBroadcastFeed().then(x=>x.items.length?({provider:"lichess",items:x.items,checkedAt:new Date(),complete:true} as ProviderObservation):null).catch(()=>null),
   fetchChesscomCatalogue("all",true).then(x=>x.successfulBuckets?({provider:"chesscom",items:x.observations,checkedAt:new Date(),complete:x.ingestionComplete} as ProviderObservation):null).catch(()=>null)
 ]);
 const sources=await commitProviderObservations(pool,{lichess,chesscom});
 const usable=sources.filter(x=>x.status!=="unavailable"&&x.status!=="locked");
 if(!usable.length){
   if(sources.some(x=>x.status==="locked"))return {ok:false as const,skipped:"locked" as const,sources};
   return {ok:false as const,error:"Broadcast refresh failed",sources};
 }
 const changed=sources.some(x=>(x.changed??0)>0||(x.retired??0)>0);
 if(changed)invalidateBroadcastsCache();
 return {ok:true as const,status:changed?"updated" as const:"unchanged" as const,count:usable.reduce((n,x)=>n+(x.admitted??0),0),sources};
}
