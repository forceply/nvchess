import type {StoredBroadcast} from "../broadcasts";
import {deriveClientStatus} from "../../utils/broadcastStatus";
export type ArchiveItem = Omit<StoredBroadcast,"rounds"> & {rounds?:StoredBroadcast["rounds"];group?:string};
export function archiveMatches(item:ArchiveItem,term:string):boolean {
  if(!term)return true;
  return [item.tour.name,item.tour.slug,item.group,item.tour.info?.location,item.tour.info?.players]
    .filter(Boolean).join(" ").toLowerCase().includes(term);
}
export function archiveCandidates(items:StoredBroadcast[],term:string,now=Date.now()):ArchiveItem[]{
  const byId=new Map<string,ArchiveItem>();
  for(const item of items){
    if(deriveClientStatus(item,now)!=="finished"||!archiveMatches(item,term))continue;
    const {rounds,...summary}=item;
    byId.set(item.tour.id,{...summary,status:"finished"});
  }
  return [...byId.values()];
}
export function archiveOrder(a:ArchiveItem,b:ArchiveItem):number{
  const ad=a.endsAt??a.tour.endsAt??-Infinity,bd=b.endsAt??b.tour.endsAt??-Infinity;
  return ad===bd?a.tour.id.localeCompare(b.tour.id):bd-ad;
}
export function archiveDatabaseExtras(items:ArchiveItem[]){
  return items.map(item=>({id:item.tour.id,endsAt:item.endsAt??item.tour.endsAt??null,item}));
}
