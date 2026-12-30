"use client";
import {useContext,useEffect,useMemo,useRef,useState,useCallback,type KeyboardEvent,type ReactNode} from 'react';
import {Chessboard,useChessGame,algebraicOf,type PackedMove} from 'gigaboard';
import {gigaDiagram} from 'gigaboard/pieces/giga-diagram';
import {brown} from 'gigaboard/themes/brown';
import {Chess} from 'gigachess/chessjs';
import {unpackMove} from 'gigachess/core';
import {FaStepBackward,FaChevronLeft,FaExchangeAlt,FaChevronRight,FaStepForward,FaVolumeUp,FaVolumeMute,FaCog,FaDownload,FaList,FaChessBoard,FaInfoCircle} from 'react-icons/fa';
import TournamentsContext from '../context/TournamentsContext';
import {parseViewerGame,type ViewerMoveData} from '../lib/viewer/pgnParser';
import {buildBoardDescription,formatClock,formatMoveAnnouncement,formatPlayerAriaLabel,type BoardColor} from '../lib/viewer/nvAnnouncer';
import {initialWorkspace,reconcileWorkspace,inspectNode,leaveFollow,returnLive,navigate,tryPersonalMove,promotePersonal,removePersonal,exportWithPersonal,type Workspace} from '../lib/viewer/workspace';
import useStockfish from '../hooks/useStockfish';
import Spinner from './shared/Spinner';
import ScoreSheet from './ScoreSheet';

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
 const [orientation,setOrientation]=useState<BoardColor>('white'),[sound,setSound]=useState(true),[settings,setSettings]=useState(false),[description,setDescription]=useState(false),[moveEntry,setMoveEntry]=useState(''),[message,setMessage]=useState(''),[confirmRemove,setConfirmRemove]=useState<string|null>(null),[engine,setEngine]=useState(false);
 const [pane,setPane]=useState<'moves'|'analysis'>('moves');
 const [preview,setPreview]=useState<{anchor:string;moves:string[];step:number}|null>(null);
 const replay=useRef<HTMLDivElement>(null),board=useRef<HTMLDivElement>(null),notation=useRef<HTMLDivElement>(null),engineRegion=useRef<HTMLDivElement>(null),settingsDialog=useRef<HTMLDialogElement>(null),descriptionDialog=useRef<HTMLDialogElement>(null);
 const lastAnnounced=useRef('');
 const boardModel=useChessGame(),sf=useStockfish(engine);
 useEffect(()=>{if(!game)return;setState(prior=>!prior||prior.gameKey!==gameKey?initialWorkspace(gameKey,pgn,game,live):reconcileWorkspace(prior,pgn,game));},[game,gameKey,pgn,live]);
 const active=state?.nodes[state.current],actualFen=active?.fen??game?.initial.fen;
 const previewFen=useMemo(()=>{if(!preview||!state)return null;try{const chess=new Chess(state.nodes[preview.anchor].fen);for(const uci of preview.moves.slice(0,preview.step))chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});return chess.fen();}catch{return null}},[preview,state]);
 const fen=previewFen??actualFen;
 useEffect(()=>{if(engine&&actualFen&&!preview)sf.startAnalysis(actualFen);},[engine,actualFen,preview,sf.startAnalysis]);
 useEffect(()=>{if(!active||!state||lastAnnounced.current===state.current)return;lastAnnounced.current=state.current;const d=active.data as ViewerMoveData;if(!active.uci){setMessage('Initial position');return;}setMessage(formatMoveAnnouncement({ply:d.ply,color:d.turn==='white'?'b':'w',san:d.san,uci:d.uci,promotion:d.promotion,check:d.check,comments:d.comments,lastMove:state.current===state.latest,gameResult:roundSnapshot?.games?.[gameIndex]?.result??'*',config:{comments:true}}));},[active,state,roundSnapshot,gameIndex]);
 const focusReplay=useCallback(()=>replay.current?.focus({preventScroll:true}),[]);
 const returnFocus=useCallback(()=>{settingsDialog.current?.close();descriptionDialog.current?.close();setSettings(false);setDescription(false);setConfirmRemove(null);focusReplay();},[focusReplay]);
 const moveTo=useCallback((id:string)=>{setPreview(null);setState(s=>s?inspectNode(s,id):s)},[]);
 const step=useCallback((to:Direction)=>{setPreview(null);setState(s=>s?navigate(s,to):s);},[]);
 const returnOfficial=()=>{setPreview(null);setState(s=>s?returnLive(s):s);focusReplay();};
 useEffect(()=>{
  // Replay is the page default, not an interaction a visitor must discover by clicking.
  // Native controls and local context handlers retain their own semantics.
  if(!state)return;
  const handler=(e:globalThis.KeyboardEvent)=>{
   if(e.defaultPrevented||modified(e)||editing(e.target))return;
   const target=e.target instanceof HTMLElement?e.target:null;
   if(target?.closest('dialog[open]'))return;
   if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();returnFocus();return;}
   if(!replayDirections[e.key])return;
   if(target?.closest('.nv-board-surface [role=gridcell],.nv-notation button[data-node],.nv-engine-line,[data-engine-preview]'))return;
   if(target?.closest('a[href]')&&target.closest('.nv-header,.nv-mobile-menu'))return;
   e.preventDefault();step(replayDirections[e.key]);
  };
  document.addEventListener('keydown',handler);document.addEventListener('nv-return-replay',returnFocus);return()=>{document.removeEventListener('keydown',handler);document.removeEventListener('nv-return-replay',returnFocus)};
 },[!!state,step,returnFocus]);
 useEffect(()=>{const d=settingsDialog.current;if(!d)return;if(settings&&!d.open)d.showModal();else if(!settings&&d.open)d.close();},[settings]);
 useEffect(()=>{const d=descriptionDialog.current;if(!d)return;if(description&&!d.open)d.showModal();else if(!description&&d.open)d.close();},[description]);
 const enterBoard=()=>{setState(s=>s?leaveFollow(s):s);board.current?.querySelector<HTMLElement>('[tabindex="0"][role="gridcell"], [role="gridcell"][tabindex="0"]')?.focus({preventScroll:true});};
 const enterNotation=()=>{setPane('moves');requestAnimationFrame(()=>notation.current?.querySelector<HTMLElement>('[aria-current=true],button[data-node]')?.focus());};
 const play=useCallback((move:string|{from:string;to:string;promotion?:string})=>{setPreview(null);setState(s=>{if(!s)return s;const result=tryPersonalMove(s,move);if(!result.ok)setMessage('Illegal move');return result.state;});},[]);
 const playPacked=(word:PackedMove)=>{const m=unpackMove(word as number);play({from:algebraicOf(m.from as Parameters<typeof algebraicOf>[0]),to:algebraicOf(m.to as Parameters<typeof algebraicOf>[0]),promotion:['','n','b','r','q'][m.promo]||undefined})};
 const regionReturn=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();e.stopPropagation();returnFocus();}};
 const notationKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){regionReturn(e);return;}if(!replayDirections[e.key])return;const buttons=Array.from(notation.current?.querySelectorAll<HTMLButtonElement>('button[data-node]')??[]).filter(n=>n.getClientRects().length>0);const index=buttons.indexOf(e.target as HTMLButtonElement);if(index<0)return;e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)))]?.focus({preventScroll:false});};
 if(!state||!game||!active||!fen)return spinner?<Spinner/>:null;
 const player=(color:BoardColor)=>{const p=game.players[color],clock=active.data.clocks[color];return <div className="nv-player-strip"><div className="nv-player-identity"><span className="nv-color-dot" data-color={color} aria-hidden="true"/><span aria-label={formatPlayerAriaLabel(color,p)}>{[p.title,p.name??'Unknown player',p.rating,p.team].filter(Boolean).join(' · ')}</span></div><span className="nv-clock" aria-label={`${color} time ${clock===undefined?'not reported':formatClock(clock)}`}>{clock===undefined?'—':formatClock(clock)}</span></div>};
 const enginePreview=(line:string)=>{const moves=line.trim().split(/\s+/).filter(Boolean);if(!moves.length)return;setState(s=>s?leaveFollow(s):s);setPreview({anchor:state.current,moves,step:0});};
 const insertPreview=()=>{if(!preview)return;setState(s=>{if(!s)return s;let next=inspectNode(s,preview.anchor);for(const uci of preview.moves){const result=tryPersonalMove(next,{from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(!result.ok){setMessage('Engine line is no longer valid');return s;}next=result.state;}return next;});setPreview(null);};
 const engineKeys=(e:KeyboardEvent)=>{if(editor(e))return;if(e.key==='Backspace'||e.key==='Escape'){regionReturn(e);return;}if(preview&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&(e.target as HTMLElement).closest('[data-engine-preview],.nv-engine-line')){e.preventDefault();setPreview(v=>v?{...v,step:Math.min(v.moves.length,Math.max(0,v.step+(e.key==='ArrowRight'?1:-1)))}:v);return;}if(e.key==='ArrowUp'||e.key==='ArrowDown'){const buttons=Array.from(engineRegion.current?.querySelectorAll<HTMLButtonElement>('.nv-engine-line')??[]);const index=buttons.indexOf(e.target as HTMLButtonElement);if(index>=0){e.preventDefault();buttons[Math.min(buttons.length-1,Math.max(0,index+(e.key==='ArrowDown'?1:-1)))]?.focus();}}};
 const top=orientation==='white'?'black':'white';
 const result=roundSnapshot?.games?.[gameIndex]?.result;
 const status=preview?'Engine preview':active.kind==='detached'?'Detached analysis':active.kind==='personal'?'Personal variation':state.mode==='following-live'?(live?'Following live':'Latest official position'):'Reviewing game';
 return <article className="nv-game-workspace" aria-label="Broadcast game">
  <header className="nv-workspace-head"><div className="nv-game-heading">{backHref&&<a className="nv-game-back" href={backHref} aria-label="Back to round"><FaChevronLeft aria-hidden="true"/></a>}<div className="nv-game-title-wrap"><h1 className="nv-game-title">{game.title}</h1><span className="nv-game-status-label" data-live={live&&state.mode==='following-live'}>{status}</span></div>{result&&result!=='*'&&<span className="nv-result-badge" aria-label={`Result: ${result}`}>{result}</span>}</div><button className="nv-return-live" type="button" onClick={returnOfficial}>{live?'Return to Live':'Latest official position'}</button></header>
  <div className="nv-game-geometry"><div className="nv-game-main">
   <section className="nv-board-column" aria-label="Game board">
    {player(top)}
    <div ref={board} className="nv-board-surface" onKeyDownCapture={regionReturn}><Chessboard game={boardModel} positionFen={fen} fallbackFen={fen} orientation={orientation} pieces={gigaDiagram} theme={brown} showCoordinates sound={sound} haptics={false} viewOnly={Boolean(preview)} onMove={playPacked} onIllegalMove={()=>{setState(s=>s?leaveFollow(s):s);setMessage('Illegal move')}} ariaLabel="Chess board"/></div>
    {player(orientation)}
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
     <ScoreSheet state={state} moveTo={moveTo} notation={notation} onKeyDown={notationKeys}/>
     {active.kind==='personal'&&<div className="nv-personal-actions"><button onClick={()=>setState(s=>s?promotePersonal(s,active.id):s)}>Promote variation</button><button onClick={()=>setConfirmRemove(active.id)}>Remove variation</button></div>}
     {confirmRemove&&<div role="alertdialog" aria-label="Remove personal variation" className="nv-confirm"><p>Remove this personal branch and its descendants?</p><button onClick={()=>{setState(s=>s?removePersonal(s,confirmRemove):s);setConfirmRemove(null);focusReplay()}}>Remove</button><button onClick={()=>{setConfirmRemove(null);focusReplay()}}>Cancel</button></div>}
    </section>
    <section className="nv-engine-panel" ref={engineRegion} onKeyDown={engineKeys} aria-label="Analysis">
     <div className="nv-panel-heading"><div><h2>Analysis</h2>{engine&&sf.evaluation.lines.length>0&&<span className="nv-engine-depth" data-depth={Math.max(...sf.evaluation.lines.map(l=>l.depth))}>Depth {Math.max(...sf.evaluation.lines.map(l=>l.depth))}</span>}</div><button className="nv-engine-toggle" type="button" aria-pressed={engine} onClick={()=>{setEngine(x=>!x);if(engine){sf.stopAnalysis();setPreview(null)}else setState(s=>s?leaveFollow(s):s)}}>{engine?'Disable engine':'Enable engine'}</button></div>
     <div className="nv-engine-content">
      <form className="nv-move-entry" onSubmit={e=>{e.preventDefault();if(moveEntry.trim()){play(moveEntry.trim());setMoveEntry('');setPane('moves')}}}><label htmlFor="nv-move-input">Personal move</label><input id="nv-move-input" value={moveEntry} placeholder="SAN or UCI" onChange={e=>setMoveEntry(e.target.value)} onFocus={()=>setState(s=>s?leaveFollow(s):s)} onKeyDown={e=>{if((e.key==='Escape'||e.key==='Backspace'&&!moveEntry)&&!e.nativeEvent.isComposing){e.preventDefault();e.stopPropagation();focusReplay()}}}/><button type="submit">Play</button></form>
      {engine&&!sf.isReady&&<p role="status" className="nv-engine-wait">Loading engine…</p>}
      {engine&&sf.isReady&&!sf.evaluation.lines.length&&<p role="status" className="nv-engine-wait">Calculating…</p>}
      <div className="nv-engine-lines">{engine&&sf.evaluation.lines.map(line=><button key={line.id} type="button" className="nv-engine-line" data-depth={line.depth} onClick={()=>enginePreview(line.pv)}><strong>{line.mate!==undefined?`Mate ${line.mate}`:line.cp!==undefined?(line.cp/100).toFixed(2):'Calculating'}</strong><span>{line.pvSan}</span></button>)}</div>
      {preview&&<div className="nv-preview-actions" data-engine-preview><button onClick={()=>setPreview(p=>p?{...p,step:Math.max(0,p.step-1)}:p)}>Previous preview move</button><span>{preview.step}/{preview.moves.length}</span><button onClick={()=>setPreview(p=>p?{...p,step:Math.min(p.moves.length,p.step+1)}:p)}>Next preview move</button><button onClick={insertPreview}>Add personal variation</button><button onClick={()=>setPreview(null)}>Close preview</button></div>}
      {game.metadata.externalLink&&<a className="nv-official-source" href={game.metadata.externalLink} target="_blank" rel="noopener noreferrer">Official broadcast source</a>}
     </div>
    </section>
   </aside>
  </div></div>
  <dialog ref={settingsDialog} className="nv-context-dialog" aria-label="Board settings" onCancel={e=>{e.preventDefault();returnFocus()}} onClose={()=>setSettings(false)} onKeyDown={regionReturn}><div className="nv-dialog-heading"><h2>Board settings</h2><button type="button" onClick={returnFocus}>Close</button></div><div className="nv-dialog-actions"><button aria-label={sound?'Mute board sounds':'Enable board sounds'} type="button" onClick={()=>setSound(x=>!x)}>{sound?<FaVolumeUp aria-hidden="true"/>:<FaVolumeMute aria-hidden="true"/>} {sound?'Sound on':'Sound off'}</button><button type="button" onClick={()=>navigator.clipboard?.writeText(fen)}>Copy FEN</button><button type="button" onClick={()=>download(state.officialPgn,'official.pgn')}><FaDownload aria-hidden="true"/> Official PGN</button><button type="button" onClick={()=>download(exportWithPersonal(state),'broadcast-and-personal.pgn')}>Official + personal PGN</button></div><details><summary>Keyboard controls</summary><p>Replay anywhere: Left/Right move, Up/Down first/last. Explore board: arrows, Enter or Space. Notation: arrows select, Enter opens. Escape or Backspace returns to replay. Normal text editing is unchanged.</p></details></dialog>
  <dialog ref={descriptionDialog} className="nv-context-dialog" aria-label="Board description" onCancel={e=>{e.preventDefault();returnFocus()}} onClose={()=>setDescription(false)} onKeyDown={regionReturn}><div className="nv-dialog-heading"><h2>Board description</h2><button type="button" onClick={returnFocus}>Close</button></div>{(['white','black'] as const).map(color=><p key={color}>{color}: {buildBoardDescription(fen)[color].join(', ')}</p>)}</dialog>
 </article>;
}
