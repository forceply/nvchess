"use client";
import {useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,useCallback,type KeyboardEvent,type FocusEvent as ReactFocusEvent,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {usePathname,useSearchParams} from 'next/navigation';
import {GAME_NAV_RETAIN_EVENT,retainGameNavigation,takeGameNavigation} from "../lib/broadcast/game-navigation";
import {retainGameForSettings,takeGameSettingsSnapshot,SETTINGS_OPEN_EVENT} from '../lib/broadcast/settings-navigation';
import {Chessboard,useChessGame,algebraicOf,type PackedMove} from 'gigaboard';
import {gigaDiagram} from 'gigaboard/pieces/giga-diagram';
import {availableBoardThemes} from '../lib/viewer/boardThemes';
import {colorOf,pieceTypeOf,isEmptyCell} from 'gigaboard/core';
import {useGamePreferences} from './hooks/useGamePreferences';
import {boardSquareSpeech,pieceSpeech,preferredMoveAnnouncement,preferenceBoardDescription,pvSpeech} from '../lib/viewer/preferenceSpeech';
import {Chess,INITIAL_FEN} from 'gigachess/chessjs';
import {unpackMove} from 'gigachess/core';
import {FaStepBackward,FaChevronLeft,FaSyncAlt,FaChevronRight,FaStepForward,FaVolumeUp,FaVolumeMute,FaBroadcastTower,FaDownload,FaList,FaChessBoard,FaInfoCircle,FaCopy,FaExternalLinkAlt,FaChessPawn,FaChevronDown,FaChevronUp,FaPlay,FaStop} from 'react-icons/fa';
import {SiLichess} from 'react-icons/si';
import TournamentsContext from '../context/TournamentsContext';
import {parseViewerGame,type ViewerMoveData} from '../lib/viewer/pgnParser';
import {type BoardColor} from '../lib/viewer/nvAnnouncer';
import PlayerIdentity from './PlayerIdentity';
import {initialWorkspace,reconcileWorkspace,inspectNode,leaveFollow,returnLive,navigate,tryPersonalMove,promotePersonal,removePersonal,exportWithPersonal,type Workspace} from '../lib/viewer/workspace';
import {initialClockControl} from '../lib/viewer/initialClock';
import useStockfish from '../hooks/useStockfish';
import Spinner from './shared/Spinner';
import ScoreSheet from './ScoreSheet';
import {useTypedMove} from './hooks/useTypedMove';
import {originalBroadcastSource} from '../lib/broadcast/original-source';
import {clockAnnouncement,clockText,displayedClock,clockEmphasis,CLOCK_SHORTCUTS} from '../lib/viewer/clockDisplay';
import {adjacentPositionTransition,NV_BOARD_ANIMATION_MS,NV_RAPID_REPLAY_MS,type ReplayPosition} from '../lib/viewer/positionTransition';

type Direction='first'|'prev'|'next'|'last';
const replayDirections:Record<string,Direction>={ArrowLeft:'prev',ArrowRight:'next',ArrowUp:'first',ArrowDown:'last'};
const editing=(target:EventTarget|null)=>target instanceof HTMLElement&&!!target.closest('input,textarea,select,[contenteditable=true],[role=textbox]');
const modified=(e:{altKey:boolean;ctrlKey:boolean;metaKey:boolean;shiftKey:boolean;isComposing?:boolean})=>e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing;
const editor=(e:KeyboardEvent)=>modified(e.nativeEvent)||editing(e.target);
const icon=(label:string,body:ReactNode,onClick:()=>void,disabled=false)=><button type="button" className="nv-control" title={label} aria-label={label} onClick={onClick} disabled={disabled}>{body}</button>;
function download(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function PgnViewer({gameIndex,spinner=true}:{gameIndex:number;spinner?:boolean}){
 const {gamesPGN,gameIds,curRound,streaming,roundSnapshot,roundError,tournaments}=useContext(TournamentsContext);
 const pgn=gamesPGN?.[gameIndex]??'',gameKey=`${curRound}:${gameIds?.[gameIndex]??gameIndex}`;
 const game=useMemo(()=>pgn?parseViewerGame(pgn,roundSnapshot?.provider==='chess.com'?false:'https://lichess.org'):null,[pgn,roundSnapshot?.provider]);
 const live=Boolean(streaming&&roundSnapshot?.games?.[gameIndex]?.result==='*');
 const [state,setState]=useState<Workspace|null>(()=>game?initialWorkspace(gameKey,pgn,game,live):null);
 const {prefs,patch}=useGamePreferences();
 const [orientation,setOrientation]=useState<BoardColor>('white'),[downloads,setDownloads]=useState(false),[description,setDescription]=useState(false),[message,setMessage]=useState(''),[confirmRemove,setConfirmRemove]=useState<string|null>(null),[engine,setEngine]=useState(false);
 const [actionsMessage,setActionsMessage]=useState('');
 const pathname=usePathname(),query=useSearchParams(),queryString=query.toString();
 const gameOrigin=pathname+(queryString?'?'+queryString:'');
 const [headerSlot,setHeaderSlot]=useState<HTMLElement|null>(null),[returnSlot,setReturnSlot]=useState<HTMLElement|null>(null),[downloadSlot,setDownloadSlot]=useState<HTMLElement|null>(null),[clockNow,setClockNow]=useState<number>(Date.now),[clockSpeech,setClockSpeech]=useState('');
 const clockAnnouncementTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{setHeaderSlot(document.getElementById('nv-game-actions-slot'));setReturnSlot(document.getElementById('nv-game-return-slot'));setDownloadSlot(document.getElementById('nv-game-download-slot'));return()=>{if(clockAnnouncementTimer.current)clearTimeout(clockAnnouncementTimer.current);}},[]);
 const [pane,setPane]=useState<'moves'|'analysis'>('moves'),[engineExpanded,setEngineExpanded]=useState(false);
 useEffect(()=>{if(window.matchMedia('(max-width: 949px), (max-height: 719px)').matches)setPane('analysis')},[]);
 const [squareNavigation,setSquareNavigation]=useState(false),squareNavigationRef=useRef(false),tabEntry=useRef(false);
 const setBoardNavigation=useCallback((enabled:boolean)=>{squareNavigationRef.current=enabled;setSquareNavigation(enabled);},[]);
 const [preview,setPreview]=useState<{anchor:string;moves:string[];step:number}|null>(null);
 const replay=useRef<HTMLDivElement>(null),board=useRef<HTMLDivElement>(null),notation=useRef<HTMLDivElement>(null),engineRegion=useRef<HTMLDivElement>(null),downloadsMenu=useRef<HTMLDivElement>(null),descriptionDialog=useRef<HTMLDialogElement>(null),downloadsTrigger=useRef<HTMLButtonElement>(null);
 const lastAnnounced=useRef('');
 const selectionTimer=useRef<ReturnType<typeof setTimeout>|null>(null),[selectionSpeech,setSelectionSpeech]=useState('');
 const announceSelection=useCallback((text:string)=>{if(selectionTimer.current)clearTimeout(selectionTimer.current);setSelectionSpeech('');selectionTimer.current=setTimeout(()=>setSelectionSpeech(text),0)},[]);
 useEffect(()=>()=>{if(selectionTimer.current)clearTimeout(selectionTimer.current)},[]);
 const boardSpeech=useCallback<NonNullable<import('gigaboard').ChessboardProps['getSquareAriaLabel']>>((square,cell)=>boardSquareSpeech(algebraicOf(square),isEmptyCell(cell)?null:{color:colorOf(cell)===0?'white':'black',type:['p','n','b','r','q','k'][pieceTypeOf(cell)]},prefs),[prefs]);
 const promotionSpeech=useCallback<NonNullable<import('gigaboard').ChessboardProps['getPromotionPieceAriaLabel']>>((piece,color)=>(color===0?'White ':'Black ')+pieceSpeech(['p','n','b','r','q','k'][piece],prefs),[prefs]);
 const boardModel=useChessGame(),sf=useStockfish(engine);
 // Observe the actual GigaBoard-owned selection, not merely keyboard focus.
 // Position hashes distinguish a move/position sync from an origin selection.
 useEffect(()=>{let prior=boardModel.getSnapshot();return boardModel.subscribe(()=>{
  const current=boardModel.getSnapshot(),previous=prior;prior=current;
  if(current.hash!==previous.hash||current.selected===null||current.selected===previous.selected)return;
  const cell=current.board[current.selected] as Parameters<typeof boardSpeech>[1];
  if(isEmptyCell(cell)||colorOf(cell)!==current.turn){boardModel.selectSquare(null);return;}
  announceSelection(boardSpeech(current.selected,cell)+' selected');
 })},[boardModel,boardSpeech,announceSelection]);
 const rejectInitialSelection=useCallback((target:EventTarget|null)=>{
  const square=target instanceof Element?target.closest<HTMLElement>('[role="gridcell"][data-square]'):null;
  const name=square?.dataset.square;if(!name||! /^[a-h][1-8]$/.test(name))return false;
  const snapshot=boardModel.getSnapshot();if(snapshot.selected!==null)return false;
  const index=(name.charCodeAt(0)-97)+(Number(name[1])-1)*8;
  const cell=snapshot.board[index] as Parameters<typeof boardSpeech>[1];
  if(isEmptyCell(cell)){announceSelection('Empty square. Select a '+(snapshot.turn===0?'white':'black')+' piece');return true;}
  if(colorOf(cell)!==snapshot.turn){announceSelection('Select a '+(snapshot.turn===0?'white':'black')+' piece');return true;}
  return false;
 },[boardModel,announceSelection]);
 useEffect(()=>{if(!game)return;const restored=takeGameSettingsSnapshot(gameOrigin,gameKey)??takeGameNavigation(gameKey);
  if(restored){setOrientation(restored.orientation);setPane(restored.pane);}
  setState(prior=>{const base=restored?.workspace??prior;const next=!base||base.gameKey!==gameKey?initialWorkspace(gameKey,pgn,game,live):reconcileWorkspace(base,pgn,game);return live?next:leaveFollow(next)});
 },[game,gameKey,pgn,live,gameOrigin]);
 useEffect(()=>{const remember=()=>{if(state?.gameKey===gameKey)retainGameForSettings({origin:gameOrigin,gameKey,workspace:state,orientation,pane})};
  window.addEventListener(SETTINGS_OPEN_EVENT,remember);return()=>window.removeEventListener(SETTINGS_OPEN_EVENT,remember);
 },[state,gameOrigin,gameKey,orientation,pane]);
 useEffect(()=>{const remember=(event:Event)=>{if(state?.gameKey!==gameKey)return;if(!retainGameNavigation({gameKey,workspace:state,orientation,pane})){event.preventDefault();setActionsMessage('Download personal PGN before switching: analysis is too large to retain.');}};
  window.addEventListener(GAME_NAV_RETAIN_EVENT,remember);window.addEventListener('popstate',remember);return()=>{window.removeEventListener(GAME_NAV_RETAIN_EVENT,remember);window.removeEventListener('popstate',remember)};
 },[state,gameKey,orientation,pane]);
 const active=state?.nodes[state.current],actualFen=active?.fen??game?.initial.fen;
 const previewFen=useMemo(()=>{if(!preview||!state)return null;try{const chess=new Chess(state.nodes[preview.anchor].fen);for(const uci of preview.moves.slice(0,preview.step))chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});return chess.fen();}catch{return null}},[preview,state]);
 const fen=previewFen??actualFen;
 const gameRecord=roundSnapshot?.games?.find(g=>g.id===gameIds?.[gameIndex]);
 useEffect(()=>{const now=Date.now();setClockNow(now);const observed=roundSnapshot?.observedAt?Date.parse(roundSnapshot.observedAt):NaN;
  const sidecarObserved=gameRecord?.clock?.observedAt?Date.parse(gameRecord.clock.observedAt):NaN;
  const windowMs=roundSnapshot?.provider==='chess.com'?90_000:30_000;
  const deadlines=[observed,sidecarObserved].filter(Number.isFinite).map(t=>t+windowMs+1).filter(t=>t>now);
  if(!live||!deadlines.length)return;const timers=deadlines.map(t=>setTimeout(()=>setClockNow(Date.now()),Math.min(t-now,windowMs+5000)));return()=>timers.forEach(clearTimeout);
 },[roundSnapshot?.observedAt,roundSnapshot?.provider,gameRecord?.clock?.observedAt,live,roundError]);
 const selectedTourId=decodeURIComponent(pathname.split('/').filter(Boolean)[1]||'');
 const selectedTournament=tournaments?.find(item=>item?.tour?.id===selectedTourId);
 const initialControl=game?initialClockControl(game.metadata.gameClockControl,selectedTournament?.tour?.info?.timeControl):undefined;
 const noOfficialMoves=!!game?.noOfficialMoves&&game.initial.fen===INITIAL_FEN&&gameRecord?.result==='*';
 const clockInput=active&&state?{fen:active.fen,ply:active.ply,samples:active.data.clockSamples,kind:active.kind,preview:!!preview,live,
  following:state.mode==='following-live',latest:state.current===state.latest,noOfficialMoves,initialControl,providerClock:gameRecord?.clock,snapshotObservedAt:roundSnapshot?.observedAt,
  snapshotStale:!!roundSnapshot?.stale||!!roundError,provider:roundSnapshot?.provider,now:clockNow}:null;
 const clocks=clockInput?{white:displayedClock(clockInput,'white'),black:displayedClock(clockInput,'black')}:null;
 const clockStyles=clockInput&&clocks?{white:clockEmphasis(clockInput,"white",clocks.white),black:clockEmphasis(clockInput,"black",clocks.black)}:null;
 const announceClock=useCallback((color:BoardColor|'both')=>{if(!clocks)return;const text=color==='both'?clockAnnouncement('white',clocks.white,clockStyles?.white)+'. '+clockAnnouncement('black',clocks.black,clockStyles?.black):clockAnnouncement(color,clocks[color],clockStyles?.[color]);
  if(clockAnnouncementTimer.current)clearTimeout(clockAnnouncementTimer.current);setClockSpeech('');clockAnnouncementTimer.current=setTimeout(()=>setClockSpeech(text),0);
 },[clocks?.white.seconds,clocks?.white.status,clocks?.white.initialSource,clocks?.black.seconds,clocks?.black.status,clocks?.black.initialSource,clockStyles?.white,clockStyles?.black]);

 const previousPosition=useRef<ReplayPosition|null>(null),skipTransition=useRef(false),lastReplayStep=useRef(-Infinity);
 const renderedPosition:ReplayPosition|null=active&&fen?{gameKey,id:active.id,parent:active.parent,uci:active.uci,fen,orientation,preview:!!preview}:null;
 const transition=adjacentPositionTransition(previousPosition.current,renderedPosition,skipTransition.current);
 useLayoutEffect(()=>{previousPosition.current=renderedPosition;skipTransition.current=false;},[state,fen,orientation,preview]);
 useEffect(()=>{if(engine&&actualFen&&!preview)sf.startAnalysis(actualFen);},[engine,actualFen,preview,sf.startAnalysis]);
 useEffect(()=>{if(!active||!state||lastAnnounced.current===state.current)return;lastAnnounced.current=state.current;const d=active.data as ViewerMoveData;if(!active.uci){setMessage('Initial position');return;}setMessage(preferredMoveAnnouncement({ply:d.ply,color:d.turn==='white'?'b':'w',san:d.san,uci:d.uci,promotion:d.promotion,check:d.check,comments:d.comments,lastMove:state.current===state.latest,gameResult:roundSnapshot?.games?.[gameIndex]?.result??'*',},prefs));},[active,state,roundSnapshot,gameIndex,prefs]);
 const play=useCallback((move:string|{from:string;to:string;promotion?:string})=>{setPreview(null);setState(s=>{if(!s)return s;const result=tryPersonalMove(s,move);if(!result.ok)setMessage('Illegal move');else if(result.state.nodes[result.state.current]?.kind==='personal')setPane('moves');return result.state;});},[]);
 const beginTyping=useCallback(()=>{setState(s=>s?leaveFollow(s):s)},[]);
 const typed=useTypedMove(actualFen,play,beginTyping,setMessage);
 const enterBoard=useCallback(()=>{const square=board.current?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]');if(!square)return;typed.clear();setBoardNavigation(true);setState(s=>s?leaveFollow(s):s);square.focus({preventScroll:true});},[typed.clear,setBoardNavigation]);
 const focusReplay=useCallback(()=>{setBoardNavigation(false);boardModel.selectSquare(null);replay.current?.focus({preventScroll:true});},[setBoardNavigation,boardModel]);
 const returnFocus=useCallback(()=>{descriptionDialog.current?.close();typed.clear();setDownloads(false);setDescription(false);setConfirmRemove(null);focusReplay();},[focusReplay,typed.clear]);
 const closeDownloads=useCallback((restoreFocus=true)=>{setDownloads(false);if(restoreFocus)downloadsTrigger.current?.focus({preventScroll:true});},[]);
 const openDownloads=()=>{typed.clear();setActionsMessage('');setDownloads(open=>!open);};
 const copyFen=async()=>{closeDownloads();try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(fen??'');setActionsMessage('FEN copied');}catch{setActionsMessage('Unable to copy FEN');}};

 const moveTo=useCallback((id:string)=>{typed.clear();setPreview(null);setState(s=>s?inspectNode(s,id):s)},[typed.clear]);
 const step=useCallback((to:Direction)=>{const now=performance.now();skipTransition.current=to==='first'||to==='last'||now-lastReplayStep.current<NV_RAPID_REPLAY_MS;lastReplayStep.current=now;typed.clear();setPreview(null);setState(s=>s?navigate(s,to):s);},[typed.clear]);
 const returnOfficial=()=>{skipTransition.current=true;setPreview(null);setState(s=>s?returnLive(s):s);focusReplay();};
 useEffect(()=>{
  // Replay is the page default, not an interaction a visitor must discover by clicking.
  // Native controls and local context handlers retain their own semantics.
  if(!state)return;
  const trackTab=(e:globalThis.KeyboardEvent)=>{tabEntry.current=e.key==='Tab'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing;};
  const handler=(e:globalThis.KeyboardEvent)=>{
   if(e.defaultPrevented||e.isComposing||editing(e.target))return;
   const target=e.target instanceof HTMLElement?e.target:null;
   if(target?.closest('dialog[open],[role=menu]'))return;
   if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='b'){e.preventDefault();enterBoard();return;}
   if(e.ctrlKey||e.altKey||e.metaKey)return;
   const clockKey=CLOCK_SHORTCUTS[e.key];if(clockKey&&!e.shiftKey&&!e.repeat){e.preventDefault();announceClock(clockKey);return;}
   const boardCell=target?.closest('.nv-board-surface [role=gridcell]');
   if(!preview&&!(boardCell&&squareNavigationRef.current)&&!target?.closest('button,a,summary,.nv-notation,.nv-engine-content,[data-engine-preview]')&&typed.handle(e))return;
   if(e.shiftKey)return;
   if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();returnFocus();return;}
   if(!replayDirections[e.key])return;
   if(boardCell&&squareNavigationRef.current||target?.closest('.nv-notation button[data-node],.nv-engine-line,[data-engine-preview]'))return;
   if(target?.closest('a[href]')&&target.closest('.nv-header,.nv-mobile-menu'))return;
   e.preventDefault();step(replayDirections[e.key]);
  };
  const onFocus=(e:FocusEvent)=>{const target=e.target instanceof HTMLElement?e.target:null;if(target&&!target.closest('.nv-board-surface [role=gridcell]'))tabEntry.current=false;if(target?.closest('button,a,input,textarea,select,summary,[role=gridcell],dialog[open]'))typed.clear()};
  document.addEventListener('keydown',trackTab,true);document.addEventListener('focusin',onFocus);document.addEventListener('keydown',handler);document.addEventListener('nv-return-replay',returnFocus);return()=>{document.removeEventListener('keydown',trackTab,true);document.removeEventListener('focusin',onFocus);document.removeEventListener('keydown',handler);document.removeEventListener('nv-return-replay',returnFocus)};
 },[!!state,step,returnFocus,typed.handle,preview,announceClock,enterBoard]);
 useEffect(()=>{if(!downloads)return;const d=downloadsMenu.current;if(!d)return;
  const position=()=>{const anchor=downloadsTrigger.current?.getBoundingClientRect();if(!anchor)return;const margin=8,below=window.innerHeight-anchor.bottom-12,above=anchor.top-12;
   d.style.setProperty('--nv-actions-left',Math.max(margin,Math.min(anchor.left,window.innerWidth-d.offsetWidth-margin))+'px');
   d.style.setProperty('--nv-actions-top',Math.max(margin,below>=d.offsetHeight||below>=above?anchor.bottom+5:anchor.top-d.offsetHeight-5)+'px');};
  position();d.querySelector<HTMLElement>('[role=menuitem]')?.focus({preventScroll:true});
  const outside=(e:PointerEvent)=>{const target=e.target as Node|null;if(target&&!d.contains(target)&&!downloadsTrigger.current?.contains(target))closeDownloads(false)};
  const focusOutside=(e:FocusEvent)=>{const target=e.target as Node|null;if(target&&!d.contains(target)&&target!==downloadsTrigger.current)closeDownloads(false)};
  window.addEventListener('resize',position);document.addEventListener('pointerdown',outside);document.addEventListener('focusin',focusOutside);
  return()=>{window.removeEventListener('resize',position);document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',focusOutside);};
 },[downloads,closeDownloads]);
 useEffect(()=>{if(!actionsMessage)return;const id=setTimeout(()=>setActionsMessage(''),2500);return()=>clearTimeout(id);},[actionsMessage]);
 const downloadKeys=(e:KeyboardEvent)=>{const items=Array.from(downloadsMenu.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]')??[]);
  if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();closeDownloads();return;}
  if(e.key==='Tab'){closeDownloads();return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||!items.length)return;
  e.preventDefault();e.stopPropagation();const i=items.indexOf(document.activeElement as HTMLButtonElement);
  const next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
  items[next]?.focus();
 };
 useEffect(()=>{const d=descriptionDialog.current;if(!d)return;if(description&&!d.open)d.showModal();else if(!description&&d.open)d.close();},[description]);


 const enterNotation=()=>{typed.clear();setPane('moves');notation.current?.querySelector<HTMLElement>('[aria-current=true],button[data-node]')?.focus({preventScroll:false});};

 const playPacked=(word:PackedMove)=>{const m=unpackMove(word as number);play({from:algebraicOf(m.from as Parameters<typeof algebraicOf>[0]),to:algebraicOf(m.to as Parameters<typeof algebraicOf>[0]),promotion:['','n','b','r','q'][m.promo]||undefined})};
 const regionReturn=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();e.stopPropagation();returnFocus();}};
 // React's capture handler must take replay arrows before GigaBoard's native
 // grid keydown listener. Pointer selection does not opt into square browsing.
 const boardKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(!preview&&!e.repeat&&(e.key==='Enter'||e.key===' ')&&rejectInitialSelection(e.target)){e.preventDefault();e.stopPropagation();return;}if(e.key==='Escape'||e.key==='Backspace'){regionReturn(e);return;}
  if(!squareNavigationRef.current&&replayDirections[e.key]&&(e.target as HTMLElement).closest('[role="gridcell"]')){e.preventDefault();e.stopPropagation();step(replayDirections[e.key]);focusReplay();}
 };
 const boardPointer=()=>{tabEntry.current=false;setBoardNavigation(false);};
 const boardFocus=(e:ReactFocusEvent<HTMLDivElement>)=>{if(tabEntry.current&&(e.target as HTMLElement).closest('[role="gridcell"]')){tabEntry.current=false;setBoardNavigation(true);setState(s=>s?leaveFollow(s):s);}};
 const boardBlur=(e:ReactFocusEvent<HTMLDivElement>)=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setBoardNavigation(false);};

 const notationKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){regionReturn(e);return;}if(!replayDirections[e.key])return;const buttons=Array.from(notation.current?.querySelectorAll<HTMLButtonElement>('button[data-node]')??[]).filter(n=>n.getClientRects().length>0);const index=buttons.indexOf(e.target as HTMLButtonElement);if(index<0)return;e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)))]?.focus({preventScroll:false});};
 if(!state||!game||!active||!fen)return spinner?<Spinner/>:null;

 const enginePreview=(line:string)=>{const moves=line.trim().split(/\s+/).filter(Boolean);if(!moves.length)return;setState(s=>s?leaveFollow(s):s);setPreview({anchor:state.current,moves,step:0});};
 const insertPreview=()=>{if(!preview)return;setState(s=>{if(!s)return s;let next=inspectNode(s,preview.anchor);for(const uci of preview.moves){const result=tryPersonalMove(next,{from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(!result.ok){setMessage('Engine line is no longer valid');return s;}next=result.state;}return next;});setPreview(null);setPane('moves');};
 const engineKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){regionReturn(e);return;}if(preview&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&(e.target as HTMLElement).closest('[data-engine-preview],.nv-engine-line')){e.preventDefault();setPreview(v=>v?{...v,step:Math.min(v.moves.length,Math.max(0,v.step+(e.key==='ArrowRight'?1:-1)))}:v);return;}if(e.key==='ArrowUp'||e.key==='ArrowDown'){const buttons=Array.from(engineRegion.current?.querySelectorAll<HTMLButtonElement>('.nv-engine-line')??[]);const index=buttons.indexOf(e.target as HTMLButtonElement);if(index>=0){e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,index+(e.key==='ArrowDown'?1:-1)))]?.focus();}}};
 const toggleEngine=()=>{setEngine(x=>!x);if(engine){setPreview(null)}else setState(s=>s?leaveFollow(s):s)};
 const engineControls=(compact:boolean)=><div className={compact?'nv-engine-mobile-controls':'nv-engine-heading-actions'}>{engine&&<button className="nv-engine-expand" type="button" aria-expanded={engineExpanded} aria-controls="nv-engine-principal-lines" aria-label={engineExpanded?'Collapse engine lines':'Expand engine lines'} onClick={()=>setEngineExpanded(x=>!x)}>{engineExpanded?<FaChevronUp aria-hidden="true"/>:<FaChevronDown aria-hidden="true"/>}</button>}<button className="nv-engine-toggle" type="button" aria-pressed={engine} aria-label={engine?'Disable engine':'Enable engine'} onClick={toggleEngine}>{compact?engine?<FaStop aria-hidden="true"/>:<FaPlay aria-hidden="true"/>:engine?'Disable engine':'Enable engine'}</button></div>;
 const originalSource=originalBroadcastSource(roundSnapshot,game.metadata.externalLink);
 const top=orientation==='white'?'black':'white';
 const status=preview?'Engine preview':active.kind==='detached'?'Detached analysis':active.kind==='personal'?'Personal variation':state.mode==='following-live'&&live?'Following live':'Reviewing game';
 const player=(color:BoardColor)=>{const p=game.players[color],value=clocks?.[color]??{status:'unavailable' as const};
  return <div className="nv-player-strip"><PlayerIdentity color={color} player={p}/><button type="button" className="nv-clock" data-clock-color={color} data-clock-status={value.status} data-clock-emphasis={clockStyles?.[color]??"neutral"} aria-label={clockAnnouncement(color,value,clockStyles?.[color])} title={clockAnnouncement(color,value,clockStyles?.[color])} onClick={()=>announceClock(color)}><span className="nv-clock-time">{clockText(value)}</span></button></div>};
 const returnAction=live&&state.mode!=='following-live'?<button className="nv-return-live nv-game-header-action" type="button" aria-label="Return to Live" title="Return to Live" onClick={returnOfficial}><FaBroadcastTower aria-hidden="true"/></button>:null;
 const headerActions=<button type="button" className="nv-game-header-action nv-sound-toggle" aria-label={prefs.sound?'Mute board sounds':'Enable board sounds'} aria-pressed={prefs.sound} title={prefs.sound?'Sound on':'Sound off'} onClick={()=>patch({sound:!prefs.sound})}>{prefs.sound?<FaVolumeUp aria-hidden="true"/>:<FaVolumeMute aria-hidden="true"/>}</button>;
 const downloadAction=<button ref={downloadsTrigger} type="button" className="nv-board-actions-trigger" aria-label="Game downloads" title="Game downloads" aria-haspopup="menu" aria-expanded={downloads} aria-controls={downloads?"nv-board-actions":undefined} onClick={openDownloads}><FaDownload aria-hidden="true"/></button>;

 return <article className="nv-game-workspace" aria-label="Broadcast game">
  <h1 className="sr-only">{game.title}</h1><span className="sr-only">{status}</span>{headerSlot&&createPortal(headerActions,headerSlot)}{returnSlot&&createPortal(returnAction,returnSlot)}{downloadSlot&&createPortal(downloadAction,downloadSlot)}
  <div className="nv-game-geometry"><div className="nv-game-main">
   <section className="nv-board-column" aria-label="Game board">
    {player(top)}
    <div className="nv-board-wrap"><div ref={board} className="nv-board-surface" data-square-navigation={squareNavigation} onPointerDownCapture={boardPointer} onClickCapture={e=>{if(!preview&&rejectInitialSelection(e.target)){e.preventDefault();e.stopPropagation();}}} onFocusCapture={boardFocus} onBlurCapture={boardBlur} onKeyDownCapture={boardKeys}><Chessboard game={boardModel} positionFen={fen} fallbackFen={fen} positionTransition={transition} animation={{durationMs:NV_BOARD_ANIMATION_MS}} orientation={orientation} pieces={gigaDiagram} theme={availableBoardThemes[prefs.boardTheme]} showCoordinates sound={prefs.sound} getSquareAriaLabel={boardSpeech} getPromotionPieceAriaLabel={promotionSpeech} haptics={false} viewOnly={Boolean(preview)} onMove={playPacked} onIllegalMove={()=>{setState(s=>s?leaveFollow(s):s);setMessage('Illegal move')}} ariaLabel="Chess board"/></div><div className="nv-board-typing"><span className="nv-typed-buffer" aria-live="polite">{typed.buffer?'Typing: '+typed.buffer:''}</span><span className="nv-typed-feedback" aria-hidden="true">{typed.feedback}</span></div></div>
    {player(orientation)}
    <div ref={replay} tabIndex={0} className="nv-replay" aria-label="Replay controls. Left and Right previous and next move; Up and Down first and last position.">
     {icon('First position',<FaStepBackward aria-hidden="true"/>,()=>step('first'),!active.parent)}
     {icon('Previous move',<FaChevronLeft aria-hidden="true"/>,()=>step('prev'),!active.parent)}
     {icon('Flip board',<FaSyncAlt aria-hidden="true"/>,()=>setOrientation(x=>x==='white'?'black':'white'))}
     {icon('Next move',<FaChevronRight aria-hidden="true"/>,()=>step('next'))}
     {icon('Last position in line',<FaStepForward aria-hidden="true"/>,()=>step('last'))}
    </div>
    <div id="sr-status" role="status" aria-live="polite" className="sr-only">{message}</div><div id="nv-selection-announcement" role="status" aria-live="polite" className="sr-only">{selectionSpeech}</div><div role="status" aria-live="polite" className="sr-only" id="nv-clock-announcement">{clockSpeech}</div>
   </section>
   <aside className="nv-workbench" data-pane={pane} aria-label="Notation and analysis">
    <div className="nv-workbench-tabs" role="group" aria-label="Game panels"><button type="button" aria-pressed={pane==='moves'} onClick={()=>setPane('moves')}>Moves</button><button type="button" aria-pressed={pane==='analysis'} onClick={()=>setPane('analysis')}>Analysis</button>{pane==='analysis'&&engineControls(true)}</div>
    <section className="nv-score-panel" aria-label="Moves">
     <div className="nv-panel-heading"><h2>Moves</h2><div className="nv-panel-tools"><button type="button" title="Explore board" aria-label="Explore board" onClick={enterBoard}><FaChessBoard aria-hidden="true"/></button><button type="button" title="Notation" aria-label="Notation" onClick={enterNotation}><FaList aria-hidden="true"/></button><button type="button" title="Describe board" aria-label="Describe board" onClick={()=>setDescription(true)}><FaInfoCircle aria-hidden="true"/></button></div></div>
     <ScoreSheet preferences={prefs} state={state} moveTo={moveTo} notation={notation} onKeyDown={notationKeys}/>
     {active.kind==='personal'&&<div className="nv-personal-actions"><button onClick={()=>setState(s=>s?promotePersonal(s,active.id):s)}>Promote variation</button><button onClick={()=>setConfirmRemove(active.id)}>Remove variation</button></div>}
     {confirmRemove&&<div role="alertdialog" aria-label="Remove personal variation" className="nv-confirm"><p>Remove this personal branch and its descendants?</p><button onClick={()=>{setState(s=>s?removePersonal(s,confirmRemove):s);setConfirmRemove(null);focusReplay()}}>Remove</button><button onClick={()=>{setConfirmRemove(null);focusReplay()}}>Cancel</button></div>}
    </section>
    <section className="nv-engine-panel" data-expanded={engineExpanded} ref={engineRegion} onKeyDown={engineKeys} aria-label="Analysis">
     <div className="nv-panel-heading"><div><h2>Analysis</h2>{engine&&sf.evaluation.lines.length>0&&<span className="nv-engine-depth" data-depth={Math.max(...sf.evaluation.lines.map(l=>l.depth))}>Depth {Math.max(...sf.evaluation.lines.map(l=>l.depth))}</span>}</div>{engineControls(false)}</div>
     <div className="nv-engine-content">
      {!engine&&game.metadata.timeControl&&<p className="nv-engine-time-control">Time control: {Math.floor(game.metadata.timeControl.initial/60)} min + {game.metadata.timeControl.increment} sec</p>}

      {engine&&sf.error&&<p role="status" className="nv-engine-error">{sf.error}</p>}
      {engine&&!sf.error&&!sf.isReady&&<Spinner label="Loading engine" compact/>}
      {engine&&sf.terminal&&<p role="status" className="nv-engine-wait">No legal moves</p>}
      {engine&&!sf.error&&!sf.terminal&&sf.isReady&&!sf.evaluation.lines.length&&<Spinner label="Calculating engine analysis" compact/>}
      <div className="nv-engine-lines" id="nv-engine-principal-lines">{engine&&sf.evaluation.lines.map(line=><button key={line.id} type="button" className="nv-engine-line" data-depth={line.depth} aria-label={(line.mate!==undefined?'Mate '+line.mate:line.cp!==undefined?(line.cp/100).toFixed(2):'Calculating')+': '+pvSpeech(line.pvSan,prefs)} onClick={()=>enginePreview(line.pv)}><strong>{line.mate!==undefined?`Mate ${line.mate}`:line.cp!==undefined?(line.cp/100).toFixed(2):'Calculating'}</strong><span>{line.pvSan}</span></button>)}</div>
      {preview&&<div className="nv-preview-actions" data-engine-preview><button onClick={()=>setPreview(p=>p?{...p,step:Math.max(0,p.step-1)}:p)}>Previous preview move</button><span>{preview.step}/{preview.moves.length}</span><button onClick={()=>setPreview(p=>p?{...p,step:Math.min(p.moves.length,p.step+1)}:p)}>Next preview move</button><button onClick={insertPreview}>Add personal variation</button><button onClick={()=>setPreview(null)}>Close preview</button></div>}
      {originalSource&&<a className="nv-official-source" href={originalSource.href} target="_blank" rel="noopener noreferrer" aria-label={`Open original broadcast on ${originalSource.name}`} title={`Open original broadcast on ${originalSource.name} (new tab)`}>{originalSource.name==='Chess.com'?<FaChessPawn aria-hidden="true"/>:<SiLichess aria-hidden="true"/>}<FaExternalLinkAlt aria-hidden="true"/></a>}
     </div>
    </section>
   </aside>
  </div></div>
  {downloads&&typeof document!=="undefined"&&createPortal(<div id="nv-board-actions" ref={downloadsMenu} role="menu" aria-label="Game downloads" className="nv-board-actions-menu" onKeyDown={downloadKeys}>
   <button role="menuitem" tabIndex={-1} type="button" onClick={copyFen}><FaCopy aria-hidden="true"/><span>Copy FEN</span></button>
   <button role="menuitem" tabIndex={-1} type="button" onClick={()=>{download(fen+'\n','position.fen');closeDownloads()}}><FaDownload aria-hidden="true"/><span>Download FEN</span></button>
   <button role="menuitem" tabIndex={-1} type="button" onClick={()=>{download(state.officialPgn,'official.pgn');closeDownloads()}}><FaDownload aria-hidden="true"/><span>Official PGN</span></button>
   <button role="menuitem" tabIndex={-1} type="button" onClick={()=>{download(exportWithPersonal(state),'broadcast-and-personal.pgn');closeDownloads()}}><FaDownload aria-hidden="true"/><span>Official + personal PGN</span></button>
  </div>,document.body)}
  {actionsMessage&&<div role="status" className="nv-download-feedback">{actionsMessage}</div>}
  <dialog ref={descriptionDialog} className="nv-context-dialog" aria-label="Board description" onCancel={e=>{e.preventDefault();returnFocus()}} onClose={()=>setDescription(false)} onKeyDown={regionReturn}><div className="nv-dialog-heading"><h2>Board description</h2><button type="button" onClick={returnFocus}>Close</button></div>{(['white','black'] as const).map(color=><p key={color}>{color}: {preferenceBoardDescription(fen,prefs)[color].join(', ')}</p>)}</dialog>
 </article>;
}
