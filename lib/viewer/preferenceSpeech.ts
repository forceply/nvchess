import type {GamePreferences} from "./preferences";
import {parseFenPlacement,type BoardDescription} from "./nvAnnouncer";
const files:Record<string,string>={a:"Anna",b:"Bella",c:"Cesar",d:"David",e:"Eva",f:"Felix",g:"Gustav",h:"Hector"};
const names:Record<string,string>={p:"Pawn",n:"Knight",b:"Bishop",r:"Rook",q:"Queen",k:"King"};
export function pieceSpeech(piece:string,prefs:GamePreferences,lowercase=false){const p=piece.toLowerCase();return prefs.pieceSpeech==="letters"?p.toUpperCase():lowercase?(names[p]??piece).toLowerCase():names[p]??piece}
export function fileSpeech(file:string,prefs:GamePreferences){return prefs.fileSpeech==="phonetic"?files[file.toLowerCase()]??file:file.toUpperCase()}
export function squareSpeech(square:string,prefs:GamePreferences){return prefs.fileSpeech==="phonetic"?fileSpeech(square[0],prefs)+" "+square.slice(1):square.toUpperCase()}
export function boardSquareSpeech(square:string,piece:{color:"white"|"black";type:string}|null,prefs:GamePreferences){return [squareSpeech(square,prefs),piece?.color,piece&&pieceSpeech(piece.type,prefs,true)].filter(Boolean).join(" ")}
export function preferenceBoardDescription(fen:string,prefs:GamePreferences):BoardDescription{
 const pieces=parseFenPlacement(fen),out:BoardDescription={white:[],black:[]};
 for(const color of ["white","black"] as const)for(const type of ["k","q","r","b","n","p"])for(const [square,piece] of pieces)if(piece.color===(color==="white"?"w":"b")&&piece.type===type)out[color].push(pieceSpeech(type,prefs)+" at "+squareSpeech(square,prefs));
 return out
}
/** Format an already validated canonical SAN; never parses or resolves legality. */
export function sanSpeech(san:string,prefs:GamePreferences):string{
 if(san==="O-O"||san==="0-0")return "Castles short";
 if(san==="O-O-O"||san==="0-0-0")return "Castles long";
 let value=san;const out:string[]=[];
 if(/^[NBRQK]/.test(value)){out.push(pieceSpeech(value[0],prefs));value=value.slice(1)}
 for(let i=0;i<value.length;i++){
  const c=value[i];if(/^[a-h]$/.test(c)&&/^[1-8]$/.test(value[i+1]??"")){out.push(prefs.fileSpeech==="short"?c+value[++i]:squareSpeech(c+value[++i],prefs));}
  else if(/^[a-h]$/.test(c))out.push(prefs.fileSpeech==="short"?c:fileSpeech(c,prefs));
  else if(c==="x")out.push("captures");
  else if(c==="="&&/[NBRQ]/.test(value[i+1]??""))out.push("promotes to",pieceSpeech(value[++i],prefs));
  else if(c==="+")out.push("check");
  else if(c==="#")out.push("mate");
  else out.push(c);
 }
 return out.join(" ");
}
export function preferredMoveAnnouncement(args:{ply:number;color:"w"|"b";san?:string;uci?:string;promotion?:string;check?:boolean;comments?:string[];lastMove?:boolean;gameResult?:string},prefs:GamePreferences){
 const {ply,color,san,uci,promotion,check,comments,lastMove,gameResult}=args;
 if(!ply||!san||!uci)return "Initial position";
 const num=Math.ceil(ply/2),parts:string[]=[];
 if(prefs.moveSpeech==="compact")parts.push(...(color==="w"?[num+"."]:[]),sanSpeech(san,prefs));
 else{
  parts.push(num+".",color==="w"?"White":"Black");
  if(san==="O-O"||san==="O-O-O")parts.push(sanSpeech(san,prefs).toLowerCase());
  else{const piece=/^[NBRQK]/.test(san)?san[0]:"p";parts.push(pieceSpeech(piece,prefs),"from",squareSpeech(uci.slice(0,2),prefs),san.includes("x")?"captures":"to",squareSpeech(uci.slice(2,4),prefs));if(promotion)parts.push("promotes to",pieceSpeech(promotion,prefs))}
  if(san.endsWith("#"))parts.push("mate");else if(check||san.endsWith("+"))parts.push("check");
 }
 if(prefs.comments&&comments?.length)parts.push(...comments);
 if(lastMove&&gameResult&&gameResult!=="*")parts.push(gameResult);
 return parts.join(" ")
}
export function numberedSpeech(san:string,ply:number,turn:"white"|"black",prefs:GamePreferences){return Math.max(1,Math.ceil(ply/2))+(turn==="black"?".":"...")+" "+sanSpeech(san,prefs)}
export function pvSpeech(pv:string,prefs:GamePreferences){return pv.split(/\s+/).map(token=>/^\d+\.{1,3}$/.test(token)?token:sanSpeech(token,prefs)).join(" ")}
