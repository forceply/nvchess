"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {createPortal} from "react-dom";
import {FaSearch,FaTimes} from "react-icons/fa";
export default function BrowseSearch({title,label,value,onChange,onSubmit}:{title:string;label:string;value:string;onChange:(value:string)=>void;onSubmit?:(e:FormEvent)=>void}){
 const [open,setOpen]=useState(false),[host,setHost]=useState<HTMLElement|null>(null);
 useEffect(()=>{setHost(document.getElementById("nv-navbar-search-slot"))},[]);const trigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null);
 const show=useCallback(()=>{setOpen(true);requestAnimationFrame(()=>input.current?.focus())},[]);
 const close=useCallback(()=>{setOpen(false);trigger.current?.focus()},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.isComposing||e.repeat)return;
 const target=e.target instanceof HTMLElement?e.target:null;if(e.key==="/"&&!target?.closest("input,textarea,select,[contenteditable=true],[role=textbox],dialog[open]")){e.preventDefault();show()}};
 document.addEventListener("keydown",handler);return()=>document.removeEventListener("keydown",handler)},[show]);
 return <><h1 className="sr-only">{title}</h1>{host&&createPortal(<div className="nv-browse-search">
 <button ref={trigger} type="button" className="nv-search-toggle" aria-label={open?"Close search":"Open search"} aria-expanded={open} aria-controls="nv-browse-search-field" aria-keyshortcuts="/" title={open?"Close search":"Search (/)"} onClick={open?close:show}>{open?<FaTimes aria-hidden="true"/>:<FaSearch aria-hidden="true"/>}</button>
 <form hidden={!open} id="nv-browse-search-field" className="nv-inline-search" onSubmit={e=>{if(onSubmit)onSubmit(e);else e.preventDefault()}} onKeyDown={e=>{if(e.key==="Escape"&&!e.nativeEvent.isComposing){e.preventDefault();close()}}}><label className="sr-only" htmlFor="nv-browse-query">{label}</label><input ref={input} id="nv-browse-query" type="search" value={value} onChange={e=>onChange(e.target.value)} placeholder="Tournament name"/>{onSubmit&&<button className="nv-action nv-action-primary" type="submit" aria-label="Submit tournament search">Search</button>}</form>
 {value&&!open&&<span className="sr-only">Search value retained: {value}</span>}</div>,host)}</>;
}
