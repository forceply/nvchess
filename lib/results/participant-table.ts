import type { Fact, Participant, ScoreText, Standing, StartingEntry, TournamentView } from "plyresults";
import { factValue } from "./contracts";

export type ParticipantView = Extract<TournamentView,{kind:"standings"|"starting_list"}>;
export type ParticipantRow = Standing | StartingEntry;
export type Cell = {text:string; missing?:string};
export type ParticipantColumn = {key:string;label:string;meaning?:string;numeric?:boolean;primary?:boolean;cell:(row:ParticipantRow)=>Cell};
const absent=(fact?:Fact<unknown>):Cell=>({text:"—",missing:fact?.state==="unknown"?"Unknown":fact?.state==="not_applicable"?"Not applicable":"Not reported"});
const present=(f?:Fact<string>):Cell=>{const value=factValue(f);return value!=null&&String(value).trim()!==""?{text:String(value)}:absent(f)};
const score=(f?:Fact<ScoreText>):Cell=>{const value=factValue(f)?.raw;return value!=null&&String(value).trim()!==""?{text:String(value)}:absent(f)};
const valid=(cell:Cell)=>!cell.missing;
const normalized=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
const meaningfulText=(f?:Fact<string>)=>{const cell=present(f);return valid(cell)&&!/^(?:0|\?|—|-)$/.test(cell.text.trim())?cell:absent(f)};
const rating=(f?:Fact<string>):Cell=>{const cell=present(f);if(valid(cell)&&/^0+$/.test(cell.text.trim()))return {text:"Unrated",missing:"Unrated"};return meaningfulText(f)};
export const participantName=(p:Participant)=>factValue(p.name)||factValue(p.team_name)||"Unknown participant";
const coreFields:{key:keyof Participant;label:string;numeric?:boolean;format?:(f?:Fact<string>)=>Cell}[]=[
 {key:"title",label:"Title"},
 {key:"rating",label:"Rating",numeric:true,format:rating},
 {key:"federation",label:"Federation"},
 {key:"club_or_city",label:"Club / city"},
 {key:"fide_id",label:"FIDE ID",numeric:true},
];
/** Determine columns from the entire admitted view, never the current search/page. */
export function participantColumns(view:ParticipantView):ParticipantColumn[]{
 const standing=view.kind==="standings",team=view.participant_kind==="team";
 const rows:ParticipantRow[]=view.rows;
 const rank:ParticipantColumn={key:"rank",label:standing?"Rank":"No.",numeric:true,primary:true,cell:r=>standing?present((r as Standing).rank):
  ["chess_results_start_number","fide_trf_seed","swiss_manager_start_number"].includes(factValue(r.participant.id_namespace)??"")?present(r.participant.provider_id):absent()};
 const columns:ParticipantColumn[]=[
 ...(rows.some(r=>valid(rank.cell(r)))?[rank]:[]),
 {key:"name",label:team?"Team":"Player",primary:true,cell:r=>({text:participantName(r.participant)})},
 ];
 const add=(column:ParticipantColumn)=>{if(rows.some(r=>valid(column.cell(r))))columns.push(column)};
 for(const field of coreFields){
  if(team&&(field.key==="title"||field.key==="rating"||field.key==="fide_id"))continue;
  add({key:String(field.key),label:field.label,numeric:field.numeric,cell:r=>(field.format??meaningfulText)(r.participant[field.key] as Fact<string>|undefined)});
 }
 if(standing&&team)add({key:"match_points",label:"Match pts",meaning:factValue(view.match_points_meaning)??undefined,numeric:true,primary:true,cell:r=>score((r as Standing).match_points)});
 if(standing)add({key:"game_points",label:team?"Game pts":"Points",meaning:factValue(view.game_points_meaning)??undefined,numeric:true,primary:true,cell:r=>score((r as Standing).game_points)});
 const aliases:Record<string,string>={title:"title",fidetitle:"title",rtg:"rating",rating:"rating",rtgi:"rating",rtgint:"rating",federation:"federation",fed:"federation",fideid:"fide_id",club:"club_or_city",clubcity:"club_or_city",city:"club_or_city",points:"game_points",matchpts:"match_points",gamepts:"game_points"};
 view.columns.forEach((col,index)=>{
  const label=col.label.trim()||col.key, id=normalized(label),meaning=factValue(col.meaning)??undefined;
  // Rating zero denotes no rating, unlike zero chess score/tie-break.
  const idField=/^(?:id|fideid|nationalid)$/.test(id);
  const ratingField=/^(?:rtg|rating)(?:i|n|int|nat|international|national)?$/.test(id);
  const cell=(row:ParticipantRow):Cell=>{const v=score(row.values[index]);if(valid(v)&&/^(?:\?|—|-)$/.test(v.text.trim()))return absent(row.values[index]);if(ratingField&&valid(v)&&/^0+$/.test(v.text.trim()))return {text:"Unrated",missing:"Unrated"};if(idField&&valid(v)&&/^0+$/.test(v.text.trim()))return absent(row.values[index]);return v};
  if(!rows.some(r=>valid(cell(r))))return;
  const alias=aliases[normalized(col.key)]??aliases[id];
  if(!team&&alias==="match_points")return;
  const existing=columns.find(c=>c.key===alias);
  // Suppress only the same semantic field if comparable values are literally equal.
  if(existing&&rows.every(r=>{const extra=cell(r),core=existing.cell(r);return !valid(extra)||(valid(core)&&extra.text===core.text);}))return;
  const numeric=rows.filter(r=>valid(cell(r))).every(r=>factValue(r.values[index])?.decimal?.state==="value");
  const readable:Record<string,string>={typ:"Type",sex:"Sex",rtgi:"International rating",rtgn:"National rating",rtgint:"International rating",rtgnat:"National rating",plus:"Wins",equal:"Draws",minus:"Losses"};
  const keyLabel=readable[normalized(col.key)]??readable[id]??label;
  add({key:`extra:${index}:${col.key}`,label:keyLabel,meaning,numeric,cell});
 });
 return columns;
}
const stableJson=(value:unknown):string=>{
 if(value===null||typeof value!=="object")return JSON.stringify(value)??"null";
 if(Array.isArray(value))return "["+value.map(stableJson).join(",")+"]";
 const obj=value as Record<string,unknown>;return "{"+Object.keys(obj).sort().map(k=>JSON.stringify(k)+":"+stableJson(obj[k])).join(",")+"}";
};
// Fingerprint fallback is deliberately scoped to the exact current source row,
// never an inferred name match. A non-unique fingerprint is not linkable.
function fingerprint(row:ParticipantRow):string{
 let a=BigInt("0xcbf29ce484222325"),b=BigInt("0x84222325cbf29ce4");const mask=(BigInt(1)<<BigInt(64))-BigInt(1);
 for(const char of stableJson(row)){const n=BigInt(char.codePointAt(0)!);a=((a^n)*BigInt("0x100000001b3"))&mask;b=((b^n)*BigInt("0x100000001c9"))&mask;}
 return a.toString(16).padStart(16,"0")+b.toString(16).padStart(16,"0");
}
export type IdentifiedRow={row:ParticipantRow;key:string|null;index:number};
export function identifyParticipants(view:ParticipantView):IdentifiedRow[]{
 const rows:ParticipantRow[]=view.rows;
 const ids=rows.map(row=>{const p=row.participant,id=factValue(p.provider_id),namespace=factValue(p.id_namespace)??"source";return id&&id!=="0"?`id:${namespace}:${id}`:null});
 const fides=rows.map(row=>{const v=factValue(row.participant.fide_id);return v&&/^[1-9][0-9]*$/.test(v)?`fide:${v}`:null});
 const count=(values:(string|null)[])=>{const out=new Map<string,number>();values.forEach(v=>{if(v)out.set(v,(out.get(v)??0)+1)});return out};
 const idCounts=count(ids),fideCounts=count(fides);
 const fallback=rows.map((row,i)=>ids[i]&&idCounts.get(ids[i]!)===1||fides[i]&&fideCounts.get(fides[i]!)===1?null:"row:"+fingerprint(row));
 const fallbackCounts=count(fallback);
 return rows.map((row,index)=>({row,index,key:ids[index]&&idCounts.get(ids[index]!)===1?ids[index]:fides[index]&&fideCounts.get(fides[index]!)===1?fides[index]:fallback[index]&&fallbackCounts.get(fallback[index]!)===1?fallback[index]:null}));
}
