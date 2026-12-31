"use client";
import {useContext,useEffect,useMemo,useRef,useState,useCallback,type KeyboardEvent,type ReactNode} from 'react';
import {Chessboard,useChessGame,algebraicOf,type PackedMove} from 'gigaboard';
import {gigaDiagram} from 'gigaboard/pieces/giga-diagram';
import {availableBoardThemes} from '../lib/viewer/boardThemes';
import {colorOf,pieceTypeOf,isEmptyCell} from 'gigaboard/core';
import {useGamePreferences} from './hooks/useGamePreferences';
import {boardSquareSpeech,pieceSpeech,preferredMoveAnnouncement,preferenceBoardDescription,pvSpeech} from '../lib/viewer/preferenceSpeech';
import {Chess} from 'gigachess/chessjs';
import {unpackMove} from 'gigachess/core';
import {FaStepBackward,FaChevronLeft,FaExchangeAlt,FaChevronRight,FaStepForward,FaVolumeUp,FaVolumeMute,FaCog,FaDownload,FaList,FaChessBoard,FaInfoCircle,FaKeyboard} from 'react-icons/fa';
import TournamentsContext from '../context/TournamentsContext';
import {parseViewerGame,type ViewerMoveData} from '../lib/viewer/pgnParser';
import {formatClock,formatPlayerAriaLabel,type BoardColor} from '../lib/viewer/nvAnnouncer';
import {initialWorkspace,reconcileWorkspace,inspectNode,leaveFollow,returnLive,navigate,tryPersonalMove,promotePersonal,removePersonal,exportWithPersonal,type Workspace} from '../lib/viewer/workspace';
import useStockfish from '../hooks/useStockfish';
import Spinner from './shared/Spinner';
import ScoreSheet from './ScoreSheet';
import {useTypedMove} from './hooks/useTypedMove';

type Direction='first'|'prev'|'next'|'last';
const replayDirections:Record<string,Direction>={ArrowLeft:'prev',ArrowRight:'next',ArrowUp:'first',ArrowDown:'last'};
const editing=(target:EventTarget|null)=>target instanceof HTMLElement&&!!target.closest('input,textarea,select,[contenteditable=true],[role=textbox]');
const modified=(e:{altKey:boolean;ctrlKey:boolean;metaKey:boolean;shiftKey:boolean;isComposing?:boolean})=>e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing;
const editor=(e:KeyboardEvent)=>modified(e.nativeEvent)||editing(e.target);
const icon=(label:string,body:ReactNode,onClick:()=>void,disabled=false)=><button type="button" className="nv-control" title={label} aria-label={label} onClick={onClick} disabled={disabled}>{body}</button>;
function download(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function PgnViewer({gameIndex,spinner=true,backHref}:{gameIndex:number;spinner?:boolean;backHref?:string}){
 const {gamesPGN,gameIds,curRound,streaming,roundSnapshot}=useContext(TournamentsContext);
 const pgn=gamesPGN?.[gameIndex]??'',gameKey=`${curRound}:${gameIds?.[gameIndex]??gameIndex}`;
 const game=useMemo(()=>pgn?parseViewerGame(pgn,roundSnapshot?.provider==='chess.com'?false:'https://lichess.org'):null,[pgn,roundSnapshot?.provider]);
 const live=Boolean(streaming&&roundSnapshot?.games?.[gameIndex]?.result==='*');
 const [state,setState]=useState<Workspace|null>(()=>game?initialWorkspace(gameKey,pgn,game,live):null);
 const {prefs,patch}=useGamePreferences();
 const [orientation,setOrientation]=useState<BoardColor>('white'),[settings,setSettings]=useState(false),[description,setDescription]=useState(false),[moveEntry,setMoveEntry]=useState(''),[message,setMessage]=useState(''),[confirmRemove,setConfirmRemove]=useState<string|null>(null),[engine,setEngine]=useState(false),[moveDialogOpen,setMoveDialogOpen]=useState(false);
 const [pane,setPane]=useState<'moves'|'analysis'>('moves');
 const [preview,setPreview]=useState<{anchor:string;moves:string[];step:number}|null>(null);
 const replay=useRef<HTMLDivElement>(null),board=useRef<HTMLDivElement>(null),notation=useRef<HTMLDivElement>(null),engineRegion=useRef<HTMLDivElement>(null),settingsDialog=useRef<HTMLDialogElement>(null),descriptionDialog=useRef<HTMLDialogElement>(null),moveDialog=useRef<HTMLDialogElement>(null),moveInput=useRef<HTMLInputElement>(null);
 const lastAnnounced=useRef('');
 const boardSpeech=useCallback<NonNullable<import('gigaboard').ChessboardProps['getSquareAriaLabel']>>((square,cell)=>boardSquareSpeech(algebraicOf(square),isEmptyCell(cell)?null:{color:colorOf(cell)===0?'white':'black',type:['p','n','b','r','q','k'][pieceTypeOf(cell)]},prefs),[prefs]);
 const promotionSpeech=useCallback<NonNullable<import('gigaboard').ChessboardProps['getPromotionPieceAriaLabel']>>((piece,color)=>(color===0?'White ':'Black ')+pieceSpeech(['p','n','b','r','q','k'][piece],prefs),[prefs]);
 const boardModel=useChessGame(),sf=useStockfish(engine);
 useEffect(()=>{if(!game)return;setState(prior=>{const next=!prior||prior.gameKey!==gameKey?initialWorkspace(gameKey,pgn,game,live):reconcileWorkspace(prior,pgn,game);return live?next:leaveFollow(next)});},[game,gameKey,pgn,live]);
 const active=state?.nodes[state.current],actualFen=active?.fen??game?.initial.fen;
 const previewFen=useMemo(()=>{if(!preview||!state)return null;try{const chess=new Chess(state.nodes[preview.anchor].fen);for(const uci of preview.moves.slice(0,preview.step))chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});return chess.fen();}catch{return null}},[preview,state]);
 const fen=previewFen??actualFen;
 useEffect(()=>{if(engine&&actualFen&&!preview)sf.startAnalysis(actualFen);},[engine,actualFen,preview,sf.startAnalysis]);
 useEffect(()=>{if(!active||!state||lastAnnounced.current===state.current)return;lastAnnounced.current=state.current;const d=active.data as ViewerMoveData;if(!active.uci){setMessage('Initial position');return;}setMessage(preferredMoveAnnouncement({ply:d.ply,color:d.turn==='white'?'b':'w',san:d.san,uci:d.uci,promotion:d.promotion,check:d.check,comments:d.comments,lastMove:state.current===state.latest,gameResult:roundSnapshot?.games?.[gameIndex]?.result??'*',},prefs));},[active,state,roundSnapshot,gameIndex,prefs]);
 const play=useCallback((move:string|{from:string;to:string;promotion?:string})=>{setPreview(null);setState(s=>{if(!s)return s;const result=tryPersonalMove(s,move);if(!result.ok)setMessage('Illegal move');return result.state;});},[]);
 const beginTyping=useCallback(()=>{setState(s=>s?leaveFollow(s):s)},[]);
 const typed=useTypedMove(actualFen,play,beginTyping,setMessage);
 const focusReplay=useCallback(()=>replay.current?.focus({preventScroll:true}),[]);
 const returnFocus=useCallback(()=>{settingsDialog.current?.close();descriptionDialog.current?.close();moveDialog.current?.close();setMoveDialogOpen(false);setMoveEntry("");typed.clear();setSettings(false);setDescription(false);setConfirmRemove(null);focusReplay();},[focusReplay,typed.clear]);
 const moveTo=useCallback((id:string)=>{typed.clear();setPreview(null);setState(s=>s?inspectNode(s,id):s)},[typed.clear]);
 const step=useCallback((to:Direction)=>{typed.clear();setPreview(null);setState(s=>s?navigate(s,to):s);},[typed.clear]);
 const returnOfficial=()=>{setPreview(null);setState(s=>s?returnLive(s):s);focusReplay();};
 useEffect(()=>{
  // Replay is the page default, not an interaction a visitor must discover by clicking.
  // Native controls and local context handlers retain their own semantics.
  if(!state)return;
  const handler=(e:globalThis.KeyboardEvent)=>{
   if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||editing(e.target))return;
   const target=e.target instanceof HTMLElement?e.target:null;
   if(target?.closest('dialog[open]'))return;
   if(!preview&&!target?.closest('button,a,summary,.nv-board-surface [role=gridcell],.nv-notation,.nv-engine-content,[data-engine-preview]')&&typed.handle(e))return;
   if(e.shiftKey)return;
   if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();returnFocus();return;}
   if(!replayDirections[e.key])return;
   if(target?.closest('.nv-board-surface [role=gridcell],.nv-notation button[data-node],.nv-engine-line,[data-engine-preview]'))return;
   if(target?.closest('a[href]')&&target.closest('.nv-header,.nv-mobile-menu'))return;
   e.preventDefault();step(replayDirections[e.key]);
  };
  const onFocus=(e:FocusEvent)=>{const target=e.target instanceof HTMLElement?e.target:null;if(target?.closest('button,a,input,textarea,select,summary,[role=gridcell],dialog[open]'))typed.clear()};
  document.addEventListener('focusin',onFocus);document.addEventListener('keydown',handler);document.addEventListener('nv-return-replay',returnFocus);return()=>{document.removeEventListener('focusin',onFocus);document.removeEventListener('keydown',handler);document.removeEventListener('nv-return-replay',returnFocus)};
 },[!!state,step,returnFocus,typed.handle,preview]);
 useEffect(()=>{const d=settingsDialog.current;if(!d)return;if(settings&&!d.open)d.showModal();else if(!settings&&d.open)d.close();},[settings]);
 useEffect(()=>{const d=descriptionDialog.current;if(!d)return;if(description&&!d.open)d.showModal();else if(!description&&d.open)d.close();},[description]);
 useEffect(()=>{const d=moveDialog.current;if(!d)return;if(moveDialogOpen&&!d.open){d.showModal();moveInput.current?.focus()}else if(!moveDialogOpen&&d.open)d.close();},[moveDialogOpen]);
 const enterBoard=()=>{typed.clear();setState(s=>s?leaveFollow(s):s);board.current?.querySelector<HTMLElement>('[tabindex="0"][role="gridcell"], [role="gridcell"][tabindex="0"]')?.focus({preventScroll:true});};
 const enterNotation=()=>{typed.clear();setPane('moves');notation.current?.querySelector<HTMLElement>('[aria-current=true],button[data-node]')?.focus({preventScroll:false});};

 const playPacked=(word:PackedMove)=>{const m=unpackMove(word as number);play({from:algebraicOf(m.from as Parameters<typeof algebraicOf>[0]),to:algebraicOf(m.to as Parameters<typeof algebraicOf>[0]),promotion:['','n','b','r','q'][m.promo]||undefined})};
 const regionReturn=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();e.stopPropagation();returnFocus();}};
 const notationKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){regionReturn(e);return;}if(!replayDirections[e.key])return;const buttons=Array.from(notation.current?.querySelectorAll<HTMLButtonElement>('button[data-node]')??[]).filter(n=>n.getClientRects().length>0);const index=buttons.indexOf(e.target as HTMLButtonElement);if(index<0)return;e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)))]?.focus({preventScroll:false});};
 if(!state||!game||!active||!fen)return spinner?<Spinner/>:null;

 const enginePreview=(line:string)=>{const moves=line.trim().split(/\s+/).filter(Boolean);if(!moves.length)return;setState(s=>s?leaveFollow(s):s);setPreview({anchor:state.current,moves,step:0});};
 const insertPreview=()=>{if(!preview)return;setState(s=>{if(!s)return s;let next=inspectNode(s,preview.anchor);for(const uci of preview.moves){const result=tryPersonalMove(next,{from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(!result.ok){setMessage('Engine line is no longer valid');return s;}next=result.state;}return next;});setPreview(null);};
 const engineKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){regionReturn(e);return;}if(preview&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&(e.target as HTMLElement).closest('[data-engine-preview],.nv-engine-line')){e.preventDefault();setPreview(v=>v?{...v,step:Math.min(v.moves.length,Math.max(0,v.step+(e.key==='ArrowRight'?1:-1)))}:v);return;}if(e.key==='ArrowUp'||e.key==='ArrowDown'){const buttons=Array.from(engineRegion.current?.querySelectorAll<HTMLButtonElement>('.nv-engine-line')??[]);const index=buttons.indexOf(e.target as HTMLButtonElement);if(index>=0){e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,index+(e.key==='ArrowDown'?1:-1)))]?.focus();}}};
 const top=orientation==='white'?'black':'white';
 const result=roundSnapshot?.games?.[gameIndex]?.result;
 const status=preview?'Engine preview':active.kind==='detached'?'Detached analysis':active.kind==='personal'?'Personal variation':state.mode==='following-live'&&live?'Following live':'Reviewing game';
 const player=(color:BoardColor,placement:"top"|"bottom")=>{const p=game.players[color],clock=active.data.clocks[color];return <div className="nv-player-strip"><div className="nv-player-identity">{backHref&&(placement==="top"?<a className="nv-player-back" href={backHref} aria-label="Back to round" title="Back to round"><FaChevronLeft aria-hidden="true"/></a>:<span className="nv-player-back-space" aria-hidden="true"/>)}<span className="nv-color-dot" data-color={color} aria-hidden="true"/><span aria-label={formatPlayerAriaLabel(color,p)}>{[p.title,p.name??'Unknown player',p.rating,p.team].filter(Boolean).join(' · ')}</span></div><div className="nv-player-actions">{live&&<span className="nv-clock" aria-label={`${color} time ${clock===undefined?'not reported':formatClock(clock)}`}>{clock===undefined?'—':formatClock(clock)}</span>}<div className="nv-player-end-action" data-live={live}>{placement==="top"&&<button type="button" className="nv-enter-move" aria-label="Enter move" title="Enter move" onClick={()=>{typed.clear();beginTyping();setMoveDialogOpen(true)}}><FaKeyboard aria-hidden="true"/></button>}{placement==="bottom"&&result&&result!=="*"&&<span className="nv-result-badge" aria-label={`Result: ${result}`}>{result}</span>}{placement==="bottom"&&live&&<button className="nv-return-live" type="button" aria-label="Return to Live" aria-pressed={state.mode==="following-live"} onClick={returnOfficial}>Live</button>}</div></div></div>};
 return <article className="nv-game-workspace" aria-label="Broadcast game">
  <h1 className="sr-only">{game.title}</h1><span className="sr-only">{status}</span>
  <div className="nv-game-geometry"><div className="nv-game-main">
   <section className="nv-board-column" aria-label="Game board">
    {player(top,"top")}
    <div className="nv-board-wrap"><div ref={board} className="nv-board-surface" onKeyDownCapture={regionReturn}><Chessboard game={boardModel} positionFen={fen} fallbackFen={fen} orientation={orientation} pieces={gigaDiagram} theme={availableBoardThemes[prefs.boardTheme]} showCoordinates sound={prefs.sound} getSquareAriaLabel={boardSpeech} getPromotionPieceAriaLabel={promotionSpeech} haptics={false} viewOnly={Boolean(preview)} onMove={playPacked} onIllegalMove={()=>{setState(s=>s?leaveFollow(s):s);setMessage('Illegal move')}} ariaLabel="Chess board"/></div><div className="nv-board-typing"><span className="nv-typed-buffer" aria-live="polite">{typed.buffer?'Typing: '+typed.buffer:''}</span><span className="nv-typed-feedback" aria-hidden="true">{typed.feedback}</span></div></div>
    {player(orientation,"bottom")}
    <div ref={replay} tabIndex={0} className="nv-replay" aria-label="Replay controls. Left and Right previous and next move; Up and Down first and last position.">
     {icon('First position',<FaStepBackward aria-hidden="true"/>,()=>step('first'),!active.parent)}
     {icon('Previous move',<FaChevronLeft aria-hidden="true"/>,()=>step('prev'),!active.parent)}
     {icon('Flip board',<FaExchangeAlt aria-hidden="true"/>,()=>setOrientation(x=>x==='white'?'black':'white'))}
     {icon('Next move',<FaChevronRight aria-hidden="true"/>,()=>step('next'))}
     {icon('Last position in line',<FaStepForward aria-hidden="true"/>,()=>step('last'))}
     {icon('Board settings',<FaCog aria-hidden="true"/>,()=>setSettings(true))}
    </div>
    <div id="sr-status" role="status" aria-live="polite" className="sr-only">{message}</div>
   </section>
   <aside className="nv-workbench" data-pane={pane} aria-label="Notation and analysis">
    <div className="nv-workbench-tabs" role="group" aria-label="Game panels"><button type="button" aria-pressed={pane==='moves'} onClick={()=>setPane('moves')}>Moves</button><button type="button" aria-pressed={pane==='analysis'} onClick={()=>setPane('analysis')}>Analysis</button></div>
    <section className="nv-score-panel" aria-label="Moves">
     <div className="nv-panel-heading"><h2>Moves</h2><div className="nv-panel-tools"><button type="button" title="Explore board" aria-label="Explore board" onClick={enterBoard}><FaChessBoard aria-hidden="true"/></button><button type="button" title="Notation" aria-label="Notation" onClick={enterNotation}><FaList aria-hidden="true"/></button><button type="button" title="Describe board" aria-label="Describe board" onClick={()=>setDescription(true)}><FaInfoCircle aria-hidden="true"/></button></div></div>
     <ScoreSheet preferences={prefs} state={state} moveTo={moveTo} notation={notation} onKeyDown={notationKeys}/>
     {active.kind==='personal'&&<div className="nv-personal-actions"><button onClick={()=>setState(s=>s?promotePersonal(s,active.id):s)}>Promote variation</button><button onClick={()=>setConfirmRemove(active.id)}>Remove variation</button></div>}
     {confirmRemove&&<div role="alertdialog" aria-label="Remove personal variation" className="nv-confirm"><p>Remove this personal branch and its descendants?</p><button onClick={()=>{setState(s=>s?removePersonal(s,confirmRemove):s);setConfirmRemove(null);focusReplay()}}>Remove</button><button onClick={()=>{setConfirmRemove(null);focusReplay()}}>Cancel</button></div>}
    </section>
    <section className="nv-engine-panel" ref={engineRegion} onKeyDown={engineKeys} aria-label="Analysis">
     <div className="nv-panel-heading"><div><h2>Analysis</h2>{engine&&sf.evaluation.lines.length>0&&<span className="nv-engine-depth" data-depth={Math.max(...sf.evaluation.lines.map(l=>l.depth))}>Depth {Math.max(...sf.evaluation.lines.map(l=>l.depth))}</span>}</div><button className="nv-engine-toggle" type="button" aria-pressed={engine} onClick={()=>{setEngine(x=>!x);if(engine){sf.stopAnalysis();setPreview(null)}else setState(s=>s?leaveFollow(s):s)}}>{engine?'Disable engine':'Enable engine'}</button></div>
     <div className="nv-engine-content">
      {!engine&&game.metadata.timeControl&&<p className="nv-engine-time-control">Time control: {Math.floor(game.metadata.timeControl.initial/60)} min + {game.metadata.timeControl.increment} sec</p>}

      {engine&&!sf.isReady&&<p role="status" className="nv-engine-wait">Loading engine…</p>}
      {engine&&sf.isReady&&!sf.evaluation.lines.length&&<p role="status" className="nv-engine-wait">Calculating…</p>}
      <div className="nv-engine-lines">{engine&&sf.evaluation.lines.map(line=><button key={line.id} type="button" className="nv-engine-line" data-depth={line.depth} aria-label={(line.mate!==undefined?'Mate '+line.mate:line.cp!==undefined?(line.cp/100).toFixed(2):'Calculating')+': '+pvSpeech(line.pvSan,prefs)} onClick={()=>enginePreview(line.pv)}><strong>{line.mate!==undefined?`Mate ${line.mate}`:line.cp!==undefined?(line.cp/100).toFixed(2):'Calculating'}</strong><span>{line.pvSan}</span></button>)}</div>
      {preview&&<div className="nv-preview-actions" data-engine-preview><button onClick={()=>setPreview(p=>p?{...p,step:Math.max(0,p.step-1)}:p)}>Previous preview move</button><span>{preview.step}/{preview.moves.length}</span><button onClick={()=>setPreview(p=>p?{...p,step:Math.min(p.moves.length,p.step+1)}:p)}>Next preview move</button><button onClick={insertPreview}>Add personal variation</button><button onClick={()=>setPreview(null)}>Close preview</button></div>}
      {game.metadata.externalLink&&<a className="nv-official-source" href={game.metadata.externalLink} target="_blank" rel="noopener noreferrer">Official broadcast source</a>}
     </div>
    </section>
   </aside>
  </div></div>
  <dialog ref={moveDialog} className="nv-context-dialog" aria-label="Enter personal move" onCancel={e=>{e.preventDefault();returnFocus()}} onClose={()=>setMoveDialogOpen(false)}><div className="nv-dialog-heading"><h2>Enter move</h2><button type="button" onClick={returnFocus}>Close</button></div><form className="nv-move-entry" onSubmit={e=>{e.preventDefault();const r=typed.resolve(moveEntry);if(r.kind==="complete"){play(r.san);returnFocus();setPane("moves")}else setMessage(r.kind==="ambiguous"?"Ambiguous move: "+r.candidates.join(", "):"Illegal move")}}><label htmlFor="nv-move-input">Personal move</label><input ref={moveInput} id="nv-move-input" autoComplete="off" autoCapitalize="off" spellCheck={false} value={moveEntry} placeholder="SAN or UCI" onChange={e=>setMoveEntry(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"&&!e.nativeEvent.isComposing){e.preventDefault();returnFocus()}}}/><button type="submit">Play</button></form><p role="status">{message}</p></dialog>
  <dialog ref={settingsDialog} className="nv-context-dialog" aria-label="Board settings" onCancel={e=>{e.preventDefault();returnFocus()}} onClose={()=>setSettings(false)} onKeyDown={regionReturn}><div className="nv-dialog-heading"><h2>Board settings</h2><button type="button" onClick={returnFocus}>Close</button></div><div className="nv-dialog-actions"><button aria-label={prefs.sound?'Mute board sounds':'Enable board sounds'} type="button" onClick={()=>patch({sound:!prefs.sound})}>{prefs.sound?<FaVolumeUp aria-hidden="true"/>:<FaVolumeMute aria-hidden="true"/>} {prefs.sound?'Sound on':'Sound off'}</button><button type="button" onClick={()=>navigator.clipboard?.writeText(fen)}>Copy FEN</button><button type="button" onClick={()=>download(state.officialPgn,'official.pgn')}><FaDownload aria-hidden="true"/> Official PGN</button><button type="button" onClick={()=>download(exportWithPersonal(state),'broadcast-and-personal.pgn')}>Official + personal PGN</button></div><a className="nv-official-source" href="/settings">Game preferences</a> · <a className="nv-official-source" href="/about#keyboard-shortcuts">Keyboard shortcuts</a></dialog>
  <dialog ref={descriptionDialog} className="nv-context-dialog" aria-label="Board description" onCancel={e=>{e.preventDefault();returnFocus()}} onClose={()=>setDescription(false)} onKeyDown={regionReturn}><div className="nv-dialog-heading"><h2>Board description</h2><button type="button" onClick={returnFocus}>Close</button></div>{(['white','black'] as const).map(color=><p key={color}>{color}: {preferenceBoardDescription(fen,prefs)[color].join(', ')}</p>)}</dialog>
 </article>;
}
