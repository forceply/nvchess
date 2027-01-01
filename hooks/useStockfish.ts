import {useEffect,useRef,useState,useCallback} from 'react';
import {EngineIteration,type EngineLine} from '../lib/viewer/engineIteration';
export type {EngineLine} from '../lib/viewer/engineIteration';
export interface EngineEvaluation{lines:EngineLine[]}
export interface StockfishHook{evaluation:EngineEvaluation;isReady:boolean;engineName:string;error:string|null;terminal:boolean;startAnalysis:(fen:string)=>void;stopAnalysis:()=>void;setDepth:(depth:number)=>void}
const STOP_LIMIT_MS=2500;
const useStockfish=(enabled=true):StockfishHook=>{
 const worker=useRef<Worker|null>(null),iteration=useRef<EngineIteration|null>(null),ready=useRef(false),activeFen=useRef<string|null>(null),pendingFen=useRef<string|null>(null),phase=useRef<'IDLE'|'SEARCHING'|'STOPPING'>('IDLE');
 const stopTimer=useRef<ReturnType<typeof setTimeout>|null>(null),recoveryUsed=useRef(false),depthRef=useRef(99);
 const [isReady,setIsReady]=useState(false),[engineName,setEngineName]=useState(''),[evaluation,setEvaluation]=useState<EngineEvaluation>({lines:[]}),[error,setError]=useState<string|null>(null),[terminal,setTerminal]=useState(false),[restart,setRestart]=useState(0);
 const clearStop=useCallback(()=>{if(stopTimer.current)clearTimeout(stopTimer.current);stopTimer.current=null},[]);
 const dispose=useCallback((instance:Worker)=>{if(worker.current===instance)worker.current=null;instance.onmessage=null;/* queued errors from a disposed generation are not active errors */instance.onerror=e=>e.preventDefault();instance.terminate();},[]);
 const fail=useCallback((message:string,instance?:Worker)=>{clearStop();if(instance&&worker.current!==instance)return;if(instance)dispose(instance);ready.current=false;phase.current='IDLE';iteration.current=null;pendingFen.current=null;activeFen.current=null;setIsReady(false);setEvaluation({lines:[]});setTerminal(false);setError(message);},[clearStop,dispose]);
 const runPending=useCallback(()=>{const fen=pendingFen.current,instance=worker.current;if(!fen||!instance||!ready.current||phase.current!=='IDLE')return;pendingFen.current=null;activeFen.current=fen;setEvaluation({lines:[]});setError(null);
  try{const next=new EngineIteration(fen);iteration.current=next;setTerminal(!next.expectedRanks);if(!next.expectedRanks)return;phase.current='SEARCHING';instance.postMessage(`position fen ${fen}`);instance.postMessage(`go depth ${depthRef.current}`)}catch{fail('Analysis engine unavailable. Toggle to retry.',instance)}
 },[fail]);
 const armStop=useCallback((instance:Worker)=>{clearStop();stopTimer.current=setTimeout(()=>{if(worker.current!==instance||phase.current!=='STOPPING')return;if(!pendingFen.current){dispose(instance);ready.current=false;phase.current='IDLE';setIsReady(false);setRestart(x=>x+1);return;}if(recoveryUsed.current){fail('Analysis engine stopped responding. Toggle to retry.',instance);return;}recoveryUsed.current=true;dispose(instance);ready.current=false;phase.current='IDLE';iteration.current=null;setIsReady(false);setRestart(x=>x+1);},STOP_LIMIT_MS)},[clearStop,dispose,fail]);
 useEffect(()=>{
  if(!enabled){ready.current=false;phase.current='IDLE';pendingFen.current=null;activeFen.current=null;iteration.current=null;recoveryUsed.current=false;clearStop();setIsReady(false);setEvaluation({lines:[]});setTerminal(false);setError(null);return;}
  let instance:Worker;let initTimer:ReturnType<typeof setTimeout>|undefined;let retried=false;
  const initTimeout=()=>{if(worker.current!==instance||ready.current)return;if(retried){fail('Analysis engine did not start. Toggle to retry.',instance);return;}retried=true;instance.postMessage('uci');initTimer=setTimeout(initTimeout,6000)};
  try{instance=new Worker('/stockfish/stockfish.js');worker.current=instance;ready.current=false;phase.current='IDLE';setIsReady(false);
   instance.onerror=e=>{e.preventDefault();if(worker.current===instance)fail('Analysis engine unavailable. Toggle to retry.',instance)};
   instance.onmessage=e=>{if(worker.current!==instance||typeof e.data!=='string')return;const msg=e.data.trim();
    if(msg==='uciok'){instance.postMessage('setoption name MultiPV value 3');instance.postMessage('setoption name Threads value 1');instance.postMessage('setoption name Hash value 32');instance.postMessage('isready');return;}
    if(msg.startsWith('id name ')){setEngineName(msg.slice(8));return;}
    if(msg==='readyok'){if(initTimer)clearTimeout(initTimer);ready.current=true;setIsReady(true);runPending();return;}
    if(msg.startsWith('info depth')&&phase.current==='SEARCHING'){const lines=iteration.current?.admit(msg);if(lines)setEvaluation({lines});return;}
    if(msg.startsWith('bestmove')){clearStop();phase.current='IDLE';runPending();}
   };
   instance.postMessage('uci');initTimer=setTimeout(initTimeout,6000);
  }catch{fail('Analysis engine unavailable. Toggle to retry.');return;}
  return()=>{if(initTimer)clearTimeout(initTimer);clearStop();if(worker.current===instance)dispose(instance);};
 },[enabled,restart,runPending,clearStop,dispose,fail]);
 const startAnalysis=useCallback((fen:string)=>{if(activeFen.current===fen&&phase.current==='SEARCHING'&&!pendingFen.current)return;pendingFen.current=fen;recoveryUsed.current=false;
  // A different position must not display the previous position's exact score.
  if(activeFen.current!==fen){iteration.current=null;setEvaluation({lines:[]});setTerminal(false);}
  const instance=worker.current;if(!instance||!ready.current)return;if(phase.current==='SEARCHING'){phase.current='STOPPING';instance.postMessage('stop');armStop(instance);}else if(phase.current==='IDLE')runPending();
 },[armStop,runPending]);
 const stopAnalysis=useCallback(()=>{pendingFen.current=null;iteration.current=null;setEvaluation({lines:[]});setTerminal(false);const instance=worker.current;if(instance&&phase.current==='SEARCHING'){phase.current='STOPPING';instance.postMessage('stop');armStop(instance)}},[armStop]);
 const setDepth=useCallback((depth:number)=>{if(Number.isSafeInteger(depth)&&depth>0&&depth<=256)depthRef.current=depth},[]);
 return {evaluation,isReady,engineName,error,terminal,startAnalysis,stopAnalysis,setDepth};
};
export default useStockfish;
