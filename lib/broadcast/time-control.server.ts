import "server-only";
import { normalizeTimeControl } from "plyresults";

const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);

/** Normalize at the API boundary, never in a browser bundle or a persisted
 * migration. Historic Neon rows retain their exact original tc label. Lichess
 * broadcast tc is human display text. Accept explicit units and the narrow
 * conventional minutes+seconds compact label, never the PGN seconds contract. */
export function withCanonicalTimeControl<T>(item:T):T{
 if(!record(item)||!record(item.tour)||typeof item.tour.id!=="string"||!record(item.tour.info))return item;
 const info=item.tour.info;
 const raw=typeof info.tc==="string"?info.tc:undefined;
 if(raw===undefined)return item;
 const chesscom=item.tour.id.startsWith("chesscom:");
 const alternate=typeof info.tcAlternate==="string"?info.tcAlternate.trim():undefined;
 if(alternate&&alternate!==raw.trim())return {...item,tour:{...item.tour,info:{...info,timeControl:{state:"unknown" as const}}}};
 if(chesscom)return {...item,tour:{...item.tour,info:{...info,timeControl:normalizeTimeControl(raw,"chess_com")}}};
 // The contractual Lichess normalizer currently rejects free-form tc.
 // Admit only the narrow, explicit unit format recognized by PlyResults;
 // "/ move" labels are a display convention for increment per move.
 let text=raw.trim().replace(/\s*\/\s*move$/i,"");
 // Lichess's public broadcast overview uses chess human notation such as
 // 15+10 / 3+2; interpret only a complete bounded two-number label, never
 // a unitless single number or multiple/compound/staged controls.
 const compact=/^([1-9]\d{0,2})\s*\+\s*(0|[1-9]\d{0,2})$/.exec(text);
 if(compact&&Number(compact[1])<=180&&Number(compact[2])<=180)text=`${compact[1]} min + ${compact[2]} sec`;
 if(!/^\d+\s*(?:m|min(?:ute)?s?)\s*\+\s*\d+\s*(?:s|sec(?:ond)?s?)$/i.test(text))return item;
 const timeControl=normalizeTimeControl(text,"chess_results");
 return timeControl.state==="value"?{...item,tour:{...item.tour,info:{...info,timeControl}}}:item;
}
