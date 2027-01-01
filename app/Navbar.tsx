"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {Suspense,useContext,useEffect,useRef,useState} from "react";
import {BiMenuAltRight} from "react-icons/bi";
import {AiOutlineClose,AiOutlineBulb} from "react-icons/ai";
import {FaAdjust,FaChevronLeft,FaCog,FaInfoCircle,FaBroadcastTower,FaCalendarAlt,FaArchive,FaKeyboard,FaChevronRight,FaCheck} from "react-icons/fa";
import GameNavigation from "../components/GameNavigation";
import {gameIndexForId} from "../lib/broadcast/game-navigation";
import KeyboardHelp from "../components/KeyboardHelp";
import Logo from "../components/shared/Logo";
import {useAppearance} from "../components/hooks/useAppearance";
import TournamentsContext from "../context/TournamentsContext";
import {participantListHref,validParticipantView} from "../lib/results/participant-navigation";
import {broadcastParent,validOrigin} from "../lib/broadcast/navigation";
import {settingsHref,beginSettingsNavigation,discardSettingsSnapshotOutside,safeSettingsReturn,settingsReturnLabel} from "../lib/broadcast/settings-navigation";
import {gameShortTitle} from "../utils/parsePGN";
import {groupRoundByMatch,matchTitle} from "../utils/broadcastTeams";
import {deriveClientStatus} from "../utils/broadcastStatus";
function ContextLeading({parent,game=false}:{parent?:{href:string;label:string};game?:boolean}){
 return <div className="nv-header-leading">{parent&&<Link className="nv-game-back" prefetch={false} href={parent.href} aria-label={parent.label} title={parent.label}><FaChevronLeft aria-hidden="true"/></Link>}<Link prefetch={false} href="/" aria-label="NVChess home" className="nv-brand"><Logo className=""/></Link>{game&&<div id="nv-game-download-slot" className="nv-game-download-slot"/>}</div>
}
function SettingsLeading(){
 const query=useSearchParams(),href=safeSettingsReturn(query.get("returnTo"));
 return <ContextLeading parent={{href,label:settingsReturnLabel(href)}}/>;
}
function NestedLeading({path}:{path:string}){
 const query=useSearchParams(),{tournaments}=useContext(TournamentsContext);
 const tourId=decodeURIComponent(path.split('/').filter(Boolean)[1]||'');
 const entry=(tournaments||[]).find((item:any)=>item?.tour?.id===tourId);
 const parent=(path.split("/").filter(Boolean).length===2?participantListHref(path,new URLSearchParams(query.toString())):undefined)??broadcastParent(path,validOrigin(query.get("from")),entry?deriveClientStatus(entry):undefined,query.get("match"));
 return <ContextLeading parent={parent} game={path.split("/").filter(Boolean).length===4}/>;
}
function NestedTitle({path,title,game,result}:{path:string;title:string;game:boolean;result?:string|null}){
 const query=useSearchParams(),{resultDetailTitle}=useContext(TournamentsContext);
 const entry=query.get("participant"),view=validParticipantView(query.get("view")),tourId=decodeURIComponent(path.split("/").filter(Boolean)[1]||"");
 const detail=path.split("/").filter(Boolean).length===2&&entry&&view;
 const actual=detail?(resultDetailTitle?.tourId===tourId&&resultDetailTitle?.view===view&&resultDetailTitle?.key===entry?resultDetailTitle.title:"Participant details"):title;
 return <div className="nv-game-header-result" data-game={game}><div className="nv-game-header-identity"><span className="nv-context-title" title={actual}>{actual}</span>{game&&result&&result!=="*"&&<span className="nv-result-badge" aria-label={`Result: ${result}`}>{result}</span>}</div>{game&&<GameNavigation path={path}/>}</div>
}
function SettingsLinkContent({path,query,menu,onNavigate}:{path:string;query:string;menu?:boolean;onNavigate?:()=>void}){
 const href=settingsHref(path,query);
 return <Link prefetch={false} href={href} aria-current={path==="/settings"?"page":undefined} className={menu?undefined:"nv-header-settings"} aria-label={menu?undefined:"Settings"} title={menu?undefined:"Settings"} onClick={e=>{beginSettingsNavigation(e);onNavigate?.()}}>{menu?<><FaCog aria-hidden="true"/><span>Settings</span><FaChevronRight className="nv-menu-chevron" aria-hidden="true"/></>:<FaCog aria-hidden="true"/>}</Link>;
}
function SettingsQueryLink({path,menu,onNavigate}:{path:string;menu?:boolean;onNavigate?:()=>void}){
 const query=useSearchParams().toString();
 useEffect(()=>{if(!menu)discardSettingsSnapshotOutside(path,path+(query?"?"+query:""))},[path,query,menu]);
 return <SettingsLinkContent path={path} query={query} menu={menu} onNavigate={onNavigate}/>;
}
function SettingsLink(props:{path:string;menu?:boolean;onNavigate?:()=>void}){
 return <Suspense fallback={<SettingsLinkContent {...props} query=""/>}><SettingsQueryLink {...props}/></Suspense>;
}
const destinations=[['/','Live'],['/future','Upcoming'],['/archive','Archive']] as const;
export default function Navbar(){
 const path=usePathname(),[open,setOpen]=useState(false),[helpOpen,setHelpOpen]=useState(false),[closing,setClosing]=useState(false),[pointerOpen,setPointerOpen]=useState(false),[menuOrigin,setMenuOrigin]=useState<string|null>(null);
 const {theme,contrast,setTheme,setContrast}=useAppearance();
 const {roundSnapshot,getTournamentTitle,getRoundTitle}=useContext(TournamentsContext);
 const segments=path.split('/').filter(Boolean);
 const gameRoute=segments.length===4&&segments[0]==='live';
 const browseRoute=path==="/"||path==="/future"||path==="/archive";
 const browseLabel=path==="/future"?"Upcoming":path==="/archive"?"Archive":"Live";
 const nestedRoute=segments[0]==='live'&&segments.length>=2;
 const settingsRoute=path==='/settings';
 const roundId=segments[2]?decodeURIComponent(segments[2]):undefined;
 const gameId=gameRoute?decodeURIComponent(segments[3]):undefined;
 const currentRound=roundId&&roundSnapshot?.roundId===roundId?roundSnapshot:undefined;
 const currentGame=gameRoute&&currentRound?(gameId&&/^\d+$/.test(gameId)?currentRound.games[gameIndexForId(currentRound.games.map(g=>g.id),gameId)]:currentRound.games.find(g=>g.id===gameId)):undefined;
 const result=currentGame?.result;
 const tourTitle=nestedRoute?getTournamentTitle(decodeURIComponent(segments[1])):"";
 const roundTitle=roundId?getRoundTitle(roundId):"";
 let nestedTitle=segments.length===2?tourTitle||"Tournament":roundTitle||"Round";
 if(gameRoute){const name=currentGame?gameShortTitle(currentGame.pgn,false,false):"";nestedTitle=name&&name!=="No games yet"?name:"Game";}
 else if(segments.length===5&&segments[3]==="match"&&currentRound){const grouped=groupRoundByMatch(currentRound.games.map(g=>g.pgn)),index=Number(segments[4]);nestedTitle=grouped.matches[index]?matchTitle(grouped.matches[index]):index===grouped.matches.length&&grouped.ungroupedIndexes.length?`Ungrouped boards (${grouped.ungroupedIndexes.length})`:"Match";}
 else if(segments.length===5&&segments[3]==="match")nestedTitle="Match";
 const menu=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),help=useRef<HTMLDialogElement>(null),helpTrigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
 const closeTimer=useRef<ReturnType<typeof setTimeout>|null>(null),closeReplay=useRef(false),helpFromMenu=useRef(false);
 useEffect(()=>{if(open&&!menu.current?.open){setMenuOrigin(validOrigin(new URLSearchParams(window.location.search).get("from"))??null);menu.current?.showModal();closeButton.current?.focus({preventScroll:true})}else if(!open&&menu.current?.open)menu.current.close()},[open]);
 useEffect(()=>{const d=help.current;if(helpOpen&&!d?.open)d?.showModal();else if(!helpOpen&&d?.open)d.close()},[helpOpen]);
 useEffect(()=>()=>{if(closeTimer.current)clearTimeout(closeTimer.current)},[]);
 function closeHelp(replay=false){help.current?.close();setHelpOpen(false);if(replay&&document.querySelector(".nv-replay"))document.dispatchEvent(new Event("nv-return-replay"));else if(helpFromMenu.current)trigger.current?.focus({preventScroll:true});else if(helpTrigger.current?.getClientRects().length)helpTrigger.current.focus({preventScroll:true});else trigger.current?.focus({preventScroll:true});helpFromMenu.current=false}
 function cycleTheme(){setTheme(theme==="system"?"black":theme==="black"?"light":"system")}
 function finishClose(){if(closeTimer.current){clearTimeout(closeTimer.current);closeTimer.current=null}menu.current?.close();setOpen(false);setClosing(false);if(closeReplay.current&&document.querySelector(".nv-replay"))document.dispatchEvent(new Event("nv-return-replay"));else trigger.current?.focus({preventScroll:true});closeReplay.current=false}
 function close(replay=false,immediate=false){
  closeReplay.current=replay;
  if(immediate||window.matchMedia("(prefers-reduced-motion: reduce)").matches){finishClose();return}
  if(closing)return;setClosing(true);closeTimer.current=setTimeout(finishClose,240);
 }
 const menuLink=(href:string,label:string,Icon:typeof FaCog,active:boolean)=><Link prefetch={false} href={href} key={href} aria-current={active?"page":undefined} onClick={()=>close(false,true)}><Icon aria-hidden="true"/><span>{label}</span>{active?<FaCheck className="nv-menu-selection" aria-hidden="true"/>:<FaChevronRight className="nv-menu-chevron" aria-hidden="true"/>}</Link>;
 const activeBrowse=browseRoute?browseLabel.toLowerCase():nestedRoute?menuOrigin:null;
 const link=(href:string,label:string)=><Link prefetch={false} key={href} href={href} aria-current={path===href||(href==='/'&&path.startsWith('/live/'))?'page':undefined} onClick={()=>setOpen(false)}>{label}</Link>;
 return <><a className="nv-skip" href="#main-content">Skip to content</a><header data-game-route={gameRoute} className={nestedRoute||settingsRoute?"nv-header nv-game-header":browseRoute?"nv-header nv-browse-navbar":"nv-header"}>{settingsRoute?<Suspense fallback={<ContextLeading parent={{href:"/",label:"Back to broadcasts"}}/>}><SettingsLeading/></Suspense>:nestedRoute?<NestedLeading path={path}/>:<div className="nv-header-leading"><Link prefetch={false} href="/" aria-label="NVChess home" className="nv-brand"><Logo variant="header"/></Link>{browseRoute&&<span className="nv-mobile-category" aria-current="page">{browseLabel}</span>}</div>}{settingsRoute?<div className="nv-game-header-result" data-game={false}><span className="nv-context-title">Settings</span></div>:nestedRoute?<NestedTitle path={path} title={nestedTitle} game={gameRoute} result={result}/>:<nav className="nv-desktop-nav" aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}</nav>}<div className="nv-header-actions">{browseRoute&&<div id="nv-navbar-search-slot" className="nv-navbar-search-slot"/>}{gameRoute&&<div id="nv-game-actions-slot" className="nv-game-actions-slot"/>}<button type="button" className="nv-theme-toggle" aria-label={`Theme: ${theme==="black"?"dark":theme}. Change theme`} title="Change theme" onClick={cycleTheme}><AiOutlineBulb aria-hidden="true"/></button><button type="button" className="nv-contrast-toggle" aria-label="High contrast" aria-pressed={contrast} title="High contrast" onClick={()=>setContrast(!contrast)}><FaAdjust aria-hidden="true"/></button><button ref={helpTrigger} type="button" className="nv-help-toggle" aria-label="About and keyboard shortcuts" title="About and keyboard shortcuts" onClick={()=>{helpFromMenu.current=false;setHelpOpen(true)}}><FaInfoCircle aria-hidden="true"/></button><SettingsLink path={path}/>{gameRoute&&<div id="nv-game-return-slot" className="nv-game-actions-slot nv-game-return-slot"/>}<button type="button" className="nv-menu-toggle" ref={trigger} aria-label="Open navigation" aria-expanded={open} onPointerDown={()=>setPointerOpen(true)} onKeyDown={()=>setPointerOpen(false)} onClick={e=>{if(e.detail===0)setPointerOpen(false);setClosing(false);setOpen(true)}}><BiMenuAltRight aria-hidden="true"/></button></div></header><dialog className="nv-mobile-menu" ref={menu} data-closing={closing} data-pointer-open={pointerOpen} onCancel={e=>{e.preventDefault();close(true)}} onKeyDown={e=>{setPointerOpen(false);if(e.key==="Backspace"){e.preventDefault();close(true)}}} onClose={()=>{setOpen(false);setClosing(false)}} aria-label="Navigation">
  <div className="nv-menu-surface" onAnimationEnd={e=>{if(closing&&e.target===e.currentTarget)finishClose()}}>
   <div className="nv-menu-head"><Link prefetch={false} href="/" aria-label="NVChess home" onClick={()=>close(false,true)}><Logo variant="menu"/></Link><button ref={closeButton} className="nv-menu-close" type="button" aria-label="Close navigation" onClick={()=>close()}><AiOutlineClose aria-hidden="true"/></button></div>
   <div className="nv-mobile-menu-body">
    <nav aria-label="Broadcasts" className="nv-menu-group">{menuLink("/","Live",FaBroadcastTower,activeBrowse==="live")}{menuLink("/future","Upcoming",FaCalendarAlt,activeBrowse==="upcoming")}{menuLink("/archive","Archive",FaArchive,activeBrowse==="archive")}</nav>
    <nav aria-label="Application" className="nv-menu-group"><SettingsLink path={path} menu onNavigate={()=>close(false,true)}/><button type="button" onClick={()=>{helpFromMenu.current=true;close(false,true);setHelpOpen(true)}}><FaKeyboard aria-hidden="true"/><span>Keyboard shortcuts</span><FaChevronRight className="nv-menu-chevron" aria-hidden="true"/></button>{menuLink("/about","About NVChess",FaInfoCircle,path==="/about")}</nav>
    <div className="nv-menu-group nv-menu-appearance" role="group" aria-label="Appearance"><button type="button" onClick={cycleTheme} aria-label={`Theme: ${theme==="black"?"dark":theme}. Change theme`}><AiOutlineBulb aria-hidden="true"/><span>Theme</span><span className="nv-menu-value" aria-hidden="true">{theme==="black"?"Dark":theme==="light"?"Light":"System"}</span></button><button type="button" aria-pressed={contrast} onClick={()=>setContrast(!contrast)}><FaAdjust aria-hidden="true"/><span>High contrast</span><span className="nv-menu-switch" data-active={contrast} aria-hidden="true"><span/></span></button></div>
   </div>
  </div>
 </dialog><dialog ref={help} className="nv-context-dialog nv-help-dialog" aria-label="About and keyboard shortcuts" onCancel={e=>{e.preventDefault();closeHelp(true)}} onClose={()=>setHelpOpen(false)} onKeyDown={e=>{if(e.key==="Backspace"){e.preventDefault();closeHelp(true)}}}><div className="nv-dialog-heading"><h2>NVChess</h2><button type="button" aria-label="Close keyboard shortcuts" onClick={()=>closeHelp()}><AiOutlineClose aria-hidden="true"/></button></div><KeyboardHelp/><p><Link prefetch={false} href="/about" className="nv-official-source" onClick={()=>setHelpOpen(false)}>About NVChess</Link></p></dialog></>;
}
