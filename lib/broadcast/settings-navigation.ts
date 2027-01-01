import type {Workspace} from "../viewer/workspace";

/** Return only to a known local, navigable NVChess page. Never accept an
 * origin, network path, encoded path separator, dot segment or settings loop.
 */
export function safeSettingsReturn(value:string|null|undefined):string{
  if(!value||value.length>2048||!value.startsWith("/")||value.startsWith("//")||/[\\\u0000-\u001f\u007f]/.test(value))return "/";
  try{
    const url=new URL(value,"https://nvchess.invalid");
    if(url.origin!=="https://nvchess.invalid"||url.hash)return "/";
    const rawPath=value.split("?")[0];
    const parts=rawPath.split("/").slice(1).map(decodeURIComponent);
    if(parts.some(x=>x==="."||x===".."||/[\\/\u0000-\u001f\u007f]/.test(x)))return "/";
    const route=url.pathname;
    const fixed=["/","/future","/archive","/about","/analyze"];
    const live=parts[0]==="live"&&parts.every(Boolean)&&
      (parts.length>=2&&parts.length<=4||parts.length===5&&parts[3]==="match"&&/^\d+$/.test(parts[4]));
    if(!fixed.includes(route)&&!live)return "/";
    return route+url.search;
  }catch{return "/";}
}
export function settingsHref(path:string,query:string):string{
  if(path==="/settings")return "/settings"+(query?"?"+new URLSearchParams({returnTo:safeSettingsReturn(new URLSearchParams(query).get("returnTo"))}):"");
  const returnTo=safeSettingsReturn(path+(query?"?"+query:""));
  return "/settings?"+new URLSearchParams({returnTo});
}
export function settingsReturnLabel(href:string):string{
 const parts=href.split("?")[0].split("/").filter(Boolean);
 if(parts[0]==="live")return parts.length===4?"Back to game":parts.length===3?"Back to round":parts.length===5?"Back to match":"Back to tournament";
 return href.startsWith("/archive")?"Back to archive":href.startsWith("/future")?"Back to upcoming":href.startsWith("/about")?"Back to About":href.startsWith("/analyze")?"Back to analysis":"Back to broadcasts";
}
export const SETTINGS_OPEN_EVENT="nv-open-settings";
type GameSettingsSnapshot={origin:string;gameKey:string;workspace:Workspace;orientation:"white"|"black";pane:"moves"|"analysis";createdAt:number};
let pending:GameSettingsSnapshot|undefined;
const TTL=15*60*1000;
/** One same-tab in-memory snapshot, no private game PGN written to storage.
 * Reconcile against the newly fetched official PGN on the exact return route.
 */
export function retainGameForSettings(snapshot:Omit<GameSettingsSnapshot,"createdAt">){
 if(safeSettingsReturn(snapshot.origin)!==snapshot.origin||!snapshot.origin.startsWith("/live/"))return;
 pending={...snapshot,createdAt:Date.now()};
}
export function takeGameSettingsSnapshot(origin:string,gameKey:string):GameSettingsSnapshot|undefined{
 if(!pending)return;
 if(Date.now()-pending.createdAt>TTL){pending=undefined;return;}
 if(pending.origin!==origin||pending.gameKey!==gameKey)return;
 const value=pending;pending=undefined;return value;
}
export function discardSettingsSnapshotOutside(path:string,origin:string){
 if(pending&&path!=="/settings"&&pending.origin!==origin)pending=undefined;
}
export function beginSettingsNavigation(event:{button:number;altKey:boolean;ctrlKey:boolean;metaKey:boolean;shiftKey:boolean}){
 if(event.button===0&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&typeof window!=="undefined")
  window.dispatchEvent(new Event(SETTINGS_OPEN_EVENT));
}
