"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {BiMenuAltRight} from "react-icons/bi";
import {AiOutlineClose,AiOutlineBulb} from "react-icons/ai";
import {FaAdjust,FaCog} from "react-icons/fa";
import Logo from "../components/shared/Logo";
import {useAppearance} from "../components/hooks/useAppearance";
const destinations=[['/','Live'],['/future','Upcoming'],['/archive','Archive']] as const;
export default function Navbar(){
 const path=usePathname(),[open,setOpen]=useState(false);
 const {theme,contrast,setTheme,setContrast}=useAppearance();
 const menu=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(open&&!menu.current?.open)menu.current?.showModal();else if(!open&&menu.current?.open)menu.current.close()},[open]);
 function cycleTheme(){setTheme(theme==="system"?"black":theme==="black"?"light":"system")}
 function close(replay=false){menu.current?.close();setOpen(false);if(replay&&document.querySelector(".nv-replay"))document.dispatchEvent(new Event("nv-return-replay"));else trigger.current?.focus()}
 const link=(href:string,label:string)=><Link prefetch={false} key={href} href={href} aria-current={path===href||(href==='/'&&path.startsWith('/live/'))?'page':undefined} onClick={()=>setOpen(false)}>{label}</Link>;
 return <><a className="nv-skip" href="#main-content">Skip to content</a><header className="nv-header"><Link prefetch={false} href="/" aria-label="NVChess home" className="nv-brand"><Logo className=""/><span>NVChess</span></Link><nav className="nv-desktop-nav" aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}</nav><div className="nv-header-actions"><button type="button" className="nv-theme-toggle" aria-label={`Theme: ${theme==="black"?"dark":theme}. Change theme`} title="Change theme" onClick={cycleTheme}><AiOutlineBulb aria-hidden="true"/></button><button type="button" className="nv-contrast-toggle" aria-label="High contrast" aria-pressed={contrast} title="High contrast" onClick={()=>setContrast(!contrast)}><FaAdjust aria-hidden="true"/></button><Link prefetch={false} href="/settings" className="nv-header-settings" aria-label="Settings" title="Settings"><FaCog aria-hidden="true"/></Link><button type="button" className="nv-menu-toggle" ref={trigger} aria-label="Open navigation" aria-expanded={open} onClick={()=>setOpen(true)}><BiMenuAltRight aria-hidden="true"/></button></div></header><dialog className="nv-mobile-menu" ref={menu} onCancel={e=>{e.preventDefault();close(true)}} onKeyDown={e=>{if(e.key==="Backspace"){e.preventDefault();close(true)}}} onClose={()=>setOpen(false)} aria-label="Navigation"><div className="nv-menu-head"><span>NVChess</span><button type="button" aria-label="Close navigation" onClick={()=>close()}><AiOutlineClose aria-hidden="true"/></button></div><nav aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}{link("/settings","Settings")}{link("/about","About")}</nav></dialog></>;
}
