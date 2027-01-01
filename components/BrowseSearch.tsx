"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type FormEvent} from "react";
import {createPortal} from "react-dom";
import {FaSearch,FaTimes} from "react-icons/fa";

export default function BrowseSearch({title,label,value,onChange,onSubmit,onClear}:{title:string;label:string;value:string;onChange:(value:string)=>void;onSubmit?:(e:FormEvent)=>void;onClear?:()=>void}){
 const [open,setOpen]=useState(false),[host,setHost]=useState<HTMLElement|null>(null),[layout,setLayout]=useState({width:192,covered:0});
 const trigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{setHost(document.getElementById("nv-navbar-search-slot"))},[]);
 const show=useCallback(()=>{setOpen(true);requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))},[]);
 const close=useCallback(()=>{setOpen(false);onChange("");onClear?.();trigger.current?.focus({preventScroll:true})},[onChange,onClear]);
 // Preserve the original trigger position and all header tracks. Determine
 // the space to its left from real geometry, including zoom/font/resizing.
 // Only intersecting desktop links yield visibility while the field is open.
 useLayoutEffect(()=>{
  if(!open||!host||!trigger.current)return;
  const header=host.closest<HTMLElement>(".nv-browse-navbar");if(!header)return;
  const measure=()=>{
   const button=trigger.current;if(!button)return;
   const right=button.getBoundingClientRect().left-6;
   const edge=header.getBoundingClientRect().left+parseFloat(getComputedStyle(header).paddingLeft);
   const links=Array.from(header.querySelectorAll<HTMLElement>(".nv-desktop-nav a")).filter(e=>e.getClientRects().length>0);
   if(!links.length){const width=Math.max(0,Math.floor(right-edge));setLayout(old=>old.width===width&&old.covered===0?old:{width,covered:0});return}
   const available=Math.floor(right-links[links.length-1].getBoundingClientRect().right-6);
   const preferred=Math.min(272,Math.max(128,Math.floor(header.clientWidth*.14)));
   const brand=header.querySelector<HTMLElement>(".nv-brand");
   const leftLimit=Math.max(edge,(brand?.getBoundingClientRect().right??edge)+6);
   const width=Math.max(0,Math.min(preferred,Math.max(128,available),Math.floor(right-leftLimit)));
   const covered=links.filter(link=>link.getBoundingClientRect().right>right-width-3).length;
   setLayout(old=>old.width===width&&old.covered===covered?old:{width,covered});
  };
  measure();
  const observer=new ResizeObserver(measure);observer.observe(header);observer.observe(trigger.current);
  const nav=header.querySelector(".nv-desktop-nav");if(nav)observer.observe(nav);
  window.addEventListener("resize",measure);
  return()=>{observer.disconnect();window.removeEventListener("resize",measure)};
 },[open,host]);
 // Only a deliberate outside pointer action closes an empty search. Do not
 // close on blur/Tab, and do not steal focus from the clicked destination.
 useEffect(()=>{
  if(!open||!host||value.trim())return;
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!host.contains(e.target))setOpen(false)};
  document.addEventListener("pointerdown",outside,true);
  return()=>document.removeEventListener("pointerdown",outside,true);
 },[open,host,value]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.isComposing||e.repeat)return;
 const target=e.target instanceof HTMLElement?e.target:null;if(open&&e.key==="Escape"&&!target?.closest("dialog[open]")){e.preventDefault();close();return}if(e.key==="/"&&!target?.closest("input,textarea,select,[contenteditable=true],[role=textbox],dialog[open]")){e.preventDefault();show()}};
 document.addEventListener("keydown",handler);return()=>document.removeEventListener("keydown",handler)},[show,open,close]);
 return <><h1 className="sr-only">{title}</h1>{host&&createPortal(<div className="nv-browse-search" data-search-open={open} data-covered={open?layout.covered:0}>
 <form hidden={!open} id="nv-browse-search-field" className="nv-inline-search" style={{inlineSize:layout.width}} onSubmit={e=>{e.preventDefault();onSubmit?.(e)}} onKeyDown={e=>{if(e.key==="Escape"&&!e.nativeEvent.isComposing){e.preventDefault();close()}}}><label className="sr-only" htmlFor="nv-browse-query">{label}</label><input ref={input} id="nv-browse-query" type="search" value={value} onChange={e=>onChange(e.target.value)} placeholder="Search"/></form>
 <button ref={trigger} type="button" className="nv-search-toggle" aria-label={open?"Close search":"Open search"} aria-expanded={open} aria-controls="nv-browse-search-field" aria-keyshortcuts="/" title={open?"Close search":"Search (/)"} onClick={e=>{if(open){if(e.detail<=1)close()}else show()}}>{open?<FaTimes aria-hidden="true"/>:<FaSearch aria-hidden="true"/>}</button>
</div>,host)}</>;
}
