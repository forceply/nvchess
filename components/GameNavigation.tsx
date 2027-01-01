"use client";
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useContext,useEffect,useMemo,useRef,useState,type MouseEvent} from 'react';
import {FaChevronLeft,FaChevronRight,FaCheck,FaTimes} from 'react-icons/fa';
import TournamentsContext from '../context/TournamentsContext';
import {adjacentGameHref,beginAdjacentGame,gameNavigationScope} from '../lib/broadcast/game-navigation';
import {GameIdentityMemo} from '../lib/viewer/playerIdentity';
import PlayerIdentity from './PlayerIdentity';

export default function GameNavigation({path}:{path:string}){
 const {roundSnapshot}=useContext(TournamentsContext),query=useSearchParams(),parts=path.split('/').filter(Boolean),roundId=decodeURIComponent(parts[2]||''),gameId=decodeURIComponent(parts[3]||'');
 const matchQuery=query.get('match');const scope=useMemo(()=>roundSnapshot?.roundId===roundId?gameNavigationScope(roundSnapshot,gameId,matchQuery):undefined,[roundSnapshot?.games,roundSnapshot?.roundId,roundId,gameId,matchQuery]);
 const identities=useRef(new GameIdentityMemo());
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null),focusAfterNav=useRef(false),dialog=useRef<HTMLDialogElement>(null),count=useRef<HTMLButtonElement>(null),close=useRef<HTMLButtonElement>(null);
 const finishClose=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;dialog.current?.close();setOpen(false);setClosing(false);count.current?.focus({preventScroll:true});};
 const returnCount=(immediate=false)=>{if(immediate||window.matchMedia('(prefers-reduced-motion: reduce)').matches){finishClose();return;}if(closing)return;setClosing(true);timer.current=setTimeout(finishClose,240)};
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
 useEffect(()=>{if(open&&dialog.current&&!dialog.current.open){dialog.current.showModal();const anchor=count.current?.getBoundingClientRect();if(anchor&&window.innerWidth>720){const d=dialog.current,w=d.offsetWidth;d.style.setProperty('--nv-picker-left',Math.max(10,Math.min(window.innerWidth-w-10,anchor.x+anchor.width/2-w/2))+'px');d.style.setProperty('--nv-picker-top',anchor.bottom+6+'px')}(dialog.current.querySelector<HTMLElement>('[aria-current=page]')??close.current)?.focus({preventScroll:true});}},[open]);
 useEffect(()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;setOpen(false);setClosing(false);dialog.current?.close();if(focusAfterNav.current){focusAfterNav.current=false;count.current?.focus({preventScroll:true})}},[path]);
 if(!scope)return <span className="nv-game-nav" aria-hidden="true"/>;
 const {position,entries,match}=scope;if(open)identities.current.keep(entries.map(e=>e.game.id));const href=(id:string)=>adjacentGameHref(path,id,query.get('from'),match);
 const retain=(e:MouseEvent<HTMLAnchorElement>)=>{if(!beginAdjacentGame(e)){e.preventDefault();return false;}if(e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey)focusAfterNav.current=true;return true;};
 const arrow=(delta:number,label:string,Icon:typeof FaChevronLeft)=>{const item=entries[position+delta];return item?<Link prefetch={false} href={href(item.game.id)} aria-label={label} title={label} onClick={retain}><Icon aria-hidden="true"/></Link>:<span aria-hidden="true"/>;};
 return <div className="nv-game-nav" role="group" aria-label="Games in this round">
  {arrow(-1,'Previous game',FaChevronLeft)}<button type="button" ref={count} className="nv-game-count" aria-label={`Game ${position+1} of ${entries.length}. Choose game`} title="Choose game" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>{position+1}/{entries.length}</button>{arrow(1,'Next game',FaChevronRight)}
  <dialog ref={dialog} className="nv-game-picker" data-closing={closing} aria-label="Choose game" onAnimationEnd={e=>{if(closing&&e.target===e.currentTarget)finishClose()}} onCancel={e=>{e.preventDefault();returnCount()}} onClick={e=>{if(e.target===dialog.current)returnCount()}} onClose={()=>setOpen(false)}>
   <div className="nv-game-picker-head"><h2>Games</h2><button type="button" ref={close} aria-label="Close game picker" onClick={()=>returnCount()}><FaTimes aria-hidden="true"/></button></div>
   <div className="nv-game-picker-list" role="list">{open&&entries.map(({game,roundIndex},i)=>{const identity=identities.current.read(game.id,game.pgn),current=i===position;const name=`Game ${roundIndex+1}. White ${identity.white.name||'Unknown'}. Black ${identity.black.name||'Unknown'}. ${game.result==='*'?'Unfinished':game.result||'Result unavailable'}${current?'. Current game':''}`;return <div key={game.id} role="listitem"><Link href={href(game.id)} prefetch={false} aria-label={name} aria-current={current?'page':undefined} onClick={e=>{if(current){e.preventDefault();returnCount()}else if(retain(e))returnCount(true)}}><span aria-hidden="true" className="nv-game-picker-index">{roundIndex+1}</span><div aria-hidden="true" className="nv-game-picker-players"><PlayerIdentity player={identity.white} color="white" announce={false} showColor={false}/><PlayerIdentity player={identity.black} color="black" announce={false} showColor={false}/></div><span className="nv-game-picker-result" aria-hidden="true">{game.result==='*'?'—':game.result||'—'}{current&&<FaCheck/>}</span></Link></div>})}</div>
  </dialog>
 </div>;
}
