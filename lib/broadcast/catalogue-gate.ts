export const CATALOGUE_COOLDOWN_MS=60_000;
export type CatalogueReceipt={observedAt:string;stale:boolean;lastSuccessfulAt?:string|null;refreshAfter?:string};
/** Join simultaneous observations and cool down successful/failed attempts. */
export function createCatalogueGate<T extends CatalogueReceipt>(load:()=>Promise<T>,isComplete:(value:T)=>boolean,stale:(value:T)=>T,options:{now?:()=>number;cooldown?:number}={}){
 const now=options.now??Date.now,cooldown=options.cooldown??CATALOGUE_COOLDOWN_MS;
 let retained:T|null=null,pending:Promise<T>|null=null,lastError:unknown=null,refreshAfter=0;
 const read=async():Promise<T>=>{
  if(pending)return pending;
  if(now()<refreshAfter){if(retained)return retained;throw lastError??Error("Catalogue unavailable")}
  pending=(async()=>{try{
   const value=await load(),completed=now();refreshAfter=completed+cooldown;
   const lastSuccessfulAt=isComplete(value)?value.observedAt:retained?.lastSuccessfulAt??null;
   retained={...value,lastSuccessfulAt,refreshAfter:new Date(refreshAfter).toISOString()};lastError=null;return retained;
  }catch(error){lastError=error;refreshAfter=now()+cooldown;if(!retained)throw error;
   retained={...stale(retained),refreshAfter:new Date(refreshAfter).toISOString()};return retained;
  }finally{pending=null}})();return pending;
 };
 return {read,invalidate(){if(now()>=refreshAfter)refreshAfter=0}};
}
