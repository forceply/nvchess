"use client";
import {useEffect,useState} from "react";
export type Theme = "system"|"light"|"black";
type Appearance={theme:Theme;contrast:boolean};
function load():Appearance {const theme=localStorage.getItem("nv-theme");return {theme:theme==="light"||theme==="black"?theme:"system",contrast:localStorage.getItem("nv-contrast")==="high"}}
export function useAppearance(){
 const [state,setState]=useState<Appearance>({theme:"system",contrast:false});
 useEffect(()=>{const update=()=>setState(load());update();window.addEventListener("nv-appearance",update);window.addEventListener("storage",update);return()=>{window.removeEventListener("nv-appearance",update);window.removeEventListener("storage",update)}},[]);
 function apply(next:Appearance){
  localStorage.setItem("nv-theme",next.theme);localStorage.setItem("nv-contrast",next.contrast?"high":"normal");
  if(next.theme==="system")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=next.theme;
  if(next.contrast)document.documentElement.dataset.contrast="high";else delete document.documentElement.dataset.contrast;
  setState(next);window.dispatchEvent(new Event("nv-appearance"));
 }
 useEffect(()=>{if(state.theme==="system")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=state.theme;if(state.contrast)document.documentElement.dataset.contrast="high";else delete document.documentElement.dataset.contrast},[state]);
 return {...state,setTheme:(theme:Theme)=>apply({...state,theme}),setContrast:(contrast:boolean)=>apply({...state,contrast})}
}
