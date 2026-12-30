"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {BiMenuAltRight} from "react-icons/bi";
import {AiOutlineClose,AiOutlineBulb} from "react-icons/ai";
import Logo from "../components/shared/Logo";
const destinations=[['/','Live'],['/future','Upcoming'],['/archive','Archive']] as const;
export default function Navbar(){const path=usePathname();const [open,setOpen]=useState(false);const [theme,setTheme]=useState<"system"|"light"|"black">("system");const menu=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(open&&!menu.current?.open)menu.current?.showModal();else if(!open&&menu.current?.open)menu.current.close()},[open]);
 useEffect(()=>{const saved=localStorage.getItem("nv-theme");if(saved==="light"||saved==="black")setTheme(saved)},[]);
 useEffect(()=>{if(theme==="system")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=theme;localStorage.setItem("nv-theme",theme)},[theme]);
 function cycleTheme(){setTheme(v=>v==="system"?"black":v==="black"?"light":"system")}
 function close(){setOpen(false);trigger.current?.focus()}
 const link=(href:string,label:string)=><Link key={href} href={href} aria-current={path===href?'page':undefined} onClick={()=>setOpen(false)}>{label}</Link>;
 return <><a className="nv-skip" href="#main-content">Skip to content</a><header className="nv-header"><Link href="/" aria-label="NVChess home" className="nv-brand"><Logo className=""/><span>NVChess</span></Link><nav className="nv-desktop-nav" aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}</nav><div className="nv-header-actions"><button type="button" className="nv-theme-toggle" aria-label={`Theme: ${theme==="black"?"dark":theme}. Change theme`} title="Change theme" onClick={cycleTheme}><AiOutlineBulb aria-hidden="true"/></button><button type="button" className="nv-menu-toggle" ref={trigger} aria-label="Open navigation" aria-expanded={open} onClick={()=>setOpen(true)}><BiMenuAltRight aria-hidden="true"/></button></div></header><dialog className="nv-mobile-menu" ref={menu} onCancel={e=>{e.preventDefault();close()}} onClose={()=>setOpen(false)} aria-label="Navigation"><div className="nv-menu-head"><span>NVChess</span><button type="button" aria-label="Close navigation" onClick={close}><AiOutlineClose aria-hidden="true"/></button></div><nav aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}<Link href="/about" onClick={()=>setOpen(false)}>About</Link></nav></dialog></>;
}
