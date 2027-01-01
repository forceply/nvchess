"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {Suspense,useContext,useEffect,useRef,useState} from "react";
import {BiMenuAltRight} from "react-icons/bi";
import {AiOutlineClose,AiOutlineBulb} from "react-icons/ai";
import {FaAdjust,FaChevronLeft,FaCog,FaInfoCircle} from "react-icons/fa";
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
 return <div className="nv-game-header-result" data-game={game}><span className="nv-context-title" title={actual}>{actual}</span>{game&&result&&result!=="*"&&<span className="nv-result-badge" aria-label={`Result: ${result}`}>{result}</span>}</div>
}
function SettingsLinkContent({path,query,menu,onNavigate}:{path:string;query:string;menu?:boolean;onNavigate?:()=>void}){
 const href=settingsHref(path,query);
 return <Link prefetch={false} href={href} aria-current={path==="/settings"?"page":undefined} className={menu?undefined:"nv-header-settings"} aria-label={menu?undefined:"Settings"} title={menu?undefined:"Settings"} onClick={e=>{beginSettingsNavigation(e);onNavigate?.()}}>{menu?"Settings":<FaCog aria-hidden="true"/>}</Link>;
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
 const path=usePathname(),[open,setOpen]=useState(false),[helpOpen,setHelpOpen]=useState(false);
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
 const currentGame=gameRoute&&currentRound?(gameId&&/^\d+$/.test(gameId)?currentRound.games[Number(gameId)]:currentRound.games.find(g=>g.id===gameId)):undefined;
 const result=currentGame?.result;
 const tourTitle=nestedRoute?getTournamentTitle(decodeURIComponent(segments[1])):"";
 const roundTitle=roundId?getRoundTitle(roundId):"";
 let nestedTitle=segments.length===2?tourTitle||"Tournament":roundTitle||"Round";
 if(gameRoute){const name=currentGame?gameShortTitle(currentGame.pgn,false,false):"";nestedTitle=name&&name!=="No games yet"?name:"Game";}
 else if(segments.length===5&&segments[3]==="match"&&currentRound){const grouped=groupRoundByMatch(currentRound.games.map(g=>g.pgn)),index=Number(segments[4]);nestedTitle=grouped.matches[index]?matchTitle(grouped.matches[index]):index===grouped.matches.length&&grouped.ungroupedIndexes.length?`Ungrouped boards (${grouped.ungroupedIndexes.length})`:"Match";}
 else if(segments.length===5&&segments[3]==="match")nestedTitle="Match";
 const menu=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),help=useRef<HTMLDialogElement>(null),helpTrigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(open&&!menu.current?.open)menu.current?.showModal();else if(!open&&menu.current?.open)menu.current.close()},[open]);
 useEffect(()=>{const d=help.current;if(helpOpen&&!d?.open)d?.showModal();else if(!helpOpen&&d?.open)d.close()},[helpOpen]);
 function closeHelp(replay=false){help.current?.close();setHelpOpen(false);if(replay&&document.querySelector(".nv-replay"))document.dispatchEvent(new Event("nv-return-replay"));else if(helpTrigger.current?.getClientRects().length)helpTrigger.current.focus();else trigger.current?.focus()}
 function cycleTheme(){setTheme(theme==="system"?"black":theme==="black"?"light":"system")}
 function close(replay=false){menu.current?.close();setOpen(false);if(replay&&document.querySelector(".nv-replay"))document.dispatchEvent(new Event("nv-return-replay"));else trigger.current?.focus()}
 const link=(href:string,label:string)=><Link prefetch={false} key={href} href={href} aria-current={path===href||(href==='/'&&path.startsWith('/live/'))?'page':undefined} onClick={()=>setOpen(false)}>{label}</Link>;
 return <><a className="nv-skip" href="#main-content">Skip to content</a><header className={nestedRoute||settingsRoute?"nv-header nv-game-header":browseRoute?"nv-header nv-browse-navbar":"nv-header"}>{settingsRoute?<Suspense fallback={<ContextLeading parent={{href:"/",label:"Back to broadcasts"}}/>}><SettingsLeading/></Suspense>:nestedRoute?<NestedLeading path={path}/>:<div className="nv-header-leading"><Link prefetch={false} href="/" aria-label="NVChess home" className="nv-brand"><Logo className=""/><span className="nv-brand-wordmark">NVChess</span></Link>{browseRoute&&<span className="nv-mobile-category" aria-current="page">{browseLabel}</span>}</div>}{settingsRoute?<div className="nv-game-header-result" data-game={false}><span className="nv-context-title">Settings</span></div>:nestedRoute?<NestedTitle path={path} title={nestedTitle} game={gameRoute} result={result}/>:<nav className="nv-desktop-nav" aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}</nav>}<div className="nv-header-actions">{browseRoute&&<div id="nv-navbar-search-slot" className="nv-navbar-search-slot"/>}{gameRoute&&<div id="nv-game-actions-slot" className="nv-game-actions-slot"/>}<button type="button" className="nv-theme-toggle" aria-label={`Theme: ${theme==="black"?"dark":theme}. Change theme`} title="Change theme" onClick={cycleTheme}><AiOutlineBulb aria-hidden="true"/></button><button type="button" className="nv-contrast-toggle" aria-label="High contrast" aria-pressed={contrast} title="High contrast" onClick={()=>setContrast(!contrast)}><FaAdjust aria-hidden="true"/></button><button ref={helpTrigger} type="button" className="nv-help-toggle" aria-label="About and keyboard shortcuts" title="About and keyboard shortcuts" onClick={()=>setHelpOpen(true)}><FaInfoCircle aria-hidden="true"/></button><SettingsLink path={path}/>{gameRoute&&<div id="nv-game-return-slot" className="nv-game-actions-slot nv-game-return-slot"/>}<button type="button" className="nv-menu-toggle" ref={trigger} aria-label="Open navigation" aria-expanded={open} onClick={()=>setOpen(true)}><BiMenuAltRight aria-hidden="true"/></button></div></header><dialog className="nv-mobile-menu" ref={menu} onCancel={e=>{e.preventDefault();close(true)}} onKeyDown={e=>{if(e.key==="Backspace"){e.preventDefault();close(true)}}} onClose={()=>setOpen(false)} aria-label="Navigation"><div className="nv-menu-head"><span>NVChess</span><button type="button" aria-label="Close navigation" onClick={()=>close()}><AiOutlineClose aria-hidden="true"/></button></div><nav aria-label="Broadcasts">{destinations.map(([href,label])=>link(href,label))}{<SettingsLink path={path} menu onNavigate={()=>setOpen(false)}/>}{link("/about","About NVChess")}</nav>{(nestedRoute||settingsRoute)&&<div className="nv-nested-menu-actions"><button type="button" onClick={cycleTheme} aria-label={`Theme: ${theme==="black"?"dark":theme}. Change theme`}><AiOutlineBulb aria-hidden="true"/> Theme</button><button type="button" aria-pressed={contrast} onClick={()=>setContrast(!contrast)}><FaAdjust aria-hidden="true"/> High contrast</button><button type="button" onClick={()=>{close();setHelpOpen(true)}}>Keyboard shortcuts</button></div>}</dialog><dialog ref={help} className="nv-context-dialog nv-help-dialog" aria-label="About and keyboard shortcuts" onCancel={e=>{e.preventDefault();closeHelp(true)}} onClose={()=>setHelpOpen(false)} onKeyDown={e=>{if(e.key==="Backspace"){e.preventDefault();closeHelp(true)}}}><div className="nv-dialog-heading"><h2>NVChess</h2><button type="button" aria-label="Close keyboard shortcuts" onClick={()=>closeHelp()}><AiOutlineClose aria-hidden="true"/></button></div><KeyboardHelp/><p><Link prefetch={false} href="/about" className="nv-official-source" onClick={()=>setHelpOpen(false)}>About NVChess</Link></p></dialog></>;
}
