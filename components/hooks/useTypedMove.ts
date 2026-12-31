"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {moveSpellings,resolveTypedMove} from "../../lib/viewer/typedMove";
const timeoutMs=4000;
export function useTypedMove(fen:string|undefined,onPlay:(san:string)=>void,onBegin:()=>void,onMessage:(text:string)=>void){
 const [buffer,setBuffer]=useState("");const [feedback,setFeedback]=useState("");const current=useRef(""),timer=useRef<ReturnType<typeof setTimeout>|null>(null),lastWarning=useRef("");
 const candidates=useMemo(()=>fen?moveSpellings(fen):[],[fen]);
 const clear=useCallback(()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;current.current="";setBuffer("");lastWarning.current=""},[]);
 useEffect(()=>{clear();return()=>{if(timer.current)clearTimeout(timer.current)}},[fen,clear]);
 const update=useCallback((value:string)=>{current.current=value;setBuffer(value);setFeedback("");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(clear,timeoutMs)},[clear]);
 const handle=useCallback((e:KeyboardEvent)=>{
  if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.repeat)return false;
  if(e.key==="Escape"&&current.current){e.preventDefault();clear();onMessage("Move entry cleared");return true}
  if(e.key==="Backspace"&&current.current){e.preventDefault();const value=current.current.slice(0,-1);if(value)update(value);else clear();return true}
  if(e.key==="Enter"&&!current.current)return false;
  if(e.key!=="Enter"&&!/^[a-zA-Z0-9+#=\-]$/.test(e.key))return false;
  const value=e.key==="Enter"?current.current:current.current+e.key;
  if(!current.current)onBegin();
  e.preventDefault();const result=resolveTypedMove(candidates,value,e.key==="Enter");
  if(result.kind==="complete"){clear();onPlay(result.san);return true}
  if(result.kind==="invalid"){clear();setFeedback("Illegal move: "+value);onMessage("Illegal move: "+value);return true}
  update(value);
  if(result.kind==="ambiguous"&&lastWarning.current!==value){lastWarning.current=value;setFeedback("Ambiguous move");onMessage("Ambiguous move. "+result.candidates.join(", ")+". Continue typing or press Enter for an exact move.")}
  return true
 },[candidates,clear,onBegin,onMessage,onPlay,update]);
 return {buffer,feedback,clear,handle,resolve:(value:string)=>resolveTypedMove(candidates,value,true)};
}
