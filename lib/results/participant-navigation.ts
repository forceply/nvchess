import type { ResultView } from "./contracts";
export type ParticipantResultView = Extract<ResultView,"standings"|"starting_list">;
export const validParticipantView=(value:string|null|undefined):ParticipantResultView|undefined=>value==="standings"||value==="starting_list"?value:undefined;
export function participantListHref(path:string,params:URLSearchParams):{href:string;label:string}|undefined{
 const view=validParticipantView(params.get("view")),entry=params.get("participant");
 if(!view||!entry)return undefined;
 const q=new URLSearchParams(params);q.delete("participant");q.set("focus",entry);
 return {href:path+"?"+q.toString(),label:view==="standings"?"Back to standings":"Back to starting list"};
}
export function detailHref(path:string,params:URLSearchParams,view:ParticipantResultView,key:string):string{
 const q=new URLSearchParams(params);q.set("view",view);q.set("participant",key);q.delete("focus");return path+"?"+q.toString();
}
export function listPage(raw:string|null):number{
 return raw&&/^\d+$/.test(raw)?Math.min(100000,Math.max(0,Number(raw)-1)):0;
}
