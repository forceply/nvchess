import "server-only";
import { normalizeTimeControl } from "plyresults";

const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);

/** Normalize at the API boundary, never in a browser bundle or a persisted
 * migration. Historic Neon rows retain their exact original tc label. */
export function withCanonicalTimeControl<T>(item:T):T{
 if(!record(item)||!record(item.tour)||typeof item.tour.id!=="string"||!item.tour.id.startsWith("chesscom:")||!record(item.tour.info))return item;
 const info=item.tour.info;
 const raw=typeof info.tc==="string"?info.tc:undefined;
 if(raw===undefined)return item;
 const alternate=typeof info.tcAlternate==="string"?info.tcAlternate.trim():undefined;
 const timeControl=alternate&&alternate!==raw.trim()?{state:"unknown" as const}:normalizeTimeControl(raw,"chess_com");
 return {...item,tour:{...item.tour,info:{...info,timeControl}}};
}
