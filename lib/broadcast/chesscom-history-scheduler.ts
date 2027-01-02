/** Process-local admission gate for existing Chess.com history transport.
 * Not a deployment-wide limit. No network, retry or provider policy in this class. */
export type HistoryRequest={room:string;round:string;game:string;gameId?:string;focused:boolean;deadline:number;signal?:AbortSignal};
export type HistoryUnavailable='cancelled'|'deadline'|'busy'|'cooldown'|'transport';
export type HistoryOutcome<T>={kind:'verified';value:T}|{kind:'unavailable';reason:HistoryUnavailable};
type Waiter<T>={deadline:number;focused:boolean;resolve:(value:HistoryOutcome<T>)=>void;signal?:AbortSignal;timer?:ReturnType<typeof setTimeout>;abort?:()=>void};
type HistoryLimits={global:number;round:number;roundStarts:number;windowMs:number;maxQueue:number;maxTrackedRounds:number;globalStarts?:number};
type Work<T>={order:number;key:string;scope:string;request:HistoryRequest;waiters:Set<Waiter<T>>;controller:AbortController;active:boolean};
const key=(...parts:string[])=>JSON.stringify(parts);
export class ChesscomHistoryScheduler<T>{
 private readonly work=new Map<string,Work<T>>();private readonly queued:Work<T>[]=[];private readonly activeByRound=new Map<string,number>();private readonly starts=new Map<string,number[]>();private active=0;private nextOrder=0;private recentStarts:number[]=[];
 constructor(private readonly transport:(req:HistoryRequest,signal:AbortSignal)=>Promise<HistoryOutcome<T>>,private readonly limits:HistoryLimits={global:4,round:2,roundStarts:4,windowMs:30000,maxQueue:32,maxTrackedRounds:128,globalStarts:12},private readonly now=()=>Date.now()){}
 private unavailable(reason:HistoryUnavailable):HistoryOutcome<T>{return {kind:'unavailable',reason};}
 private settle(w:Waiter<T>,outcome:HistoryOutcome<T>){if(w.timer)clearTimeout(w.timer);if(w.abort&&w.signal)w.signal.removeEventListener('abort',w.abort);w.resolve(outcome);}
 private cancel(entry:Work<T>,w:Waiter<T>,reason:HistoryUnavailable){if(!entry.waiters.delete(w))return;this.settle(w,this.unavailable(reason));if(!entry.waiters.size){entry.controller.abort();if(!entry.active){if(this.work.get(entry.key)===entry)this.work.delete(entry.key);const i=this.queued.indexOf(entry);if(i>=0)this.queued.splice(i,1);}}}
 request(req:HistoryRequest):Promise<HistoryOutcome<T>>{
  if(req.signal?.aborted)return Promise.resolve(this.unavailable('cancelled'));if(req.deadline<=this.now())return Promise.resolve(this.unavailable('deadline'));
  const scope=key(req.room,req.round),id=key(req.room,req.round,req.game);let entry=this.work.get(id);
  if(entry?.controller.signal.aborted||entry?.request.gameId&&req.gameId&&entry.request.gameId!==req.gameId)return Promise.resolve(this.unavailable('busy'));
  if(!entry){if(this.queued.length>=this.limits.maxQueue){let displaced=-1;if(req.focused)for(let i=this.queued.length-1;i>=0;i--)if(!this.queued[i].request.focused){displaced=i;break;}if(displaced<0)return Promise.resolve(this.unavailable('busy'));const [old]=this.queued.splice(displaced,1);old.controller.abort();this.finish(old,this.unavailable('busy'));}entry={order:this.nextOrder++,key:id,scope,request:req,waiters:new Set(),controller:new AbortController(),active:false};this.work.set(id,entry);this.queued.push(entry);}
  else if(req.focused&&!entry.request.focused&&!entry.active){entry.request={...entry.request,focused:true};}
  const target=entry;
  const promise=new Promise<HistoryOutcome<T>>(resolve=>{const w:Waiter<T>={resolve,signal:req.signal,deadline:req.deadline,focused:req.focused};target.waiters.add(w);w.timer=setTimeout(()=>this.cancel(target,w,'deadline'),Math.max(1,req.deadline-this.now()));if(req.signal){w.abort=()=>this.cancel(target,w,'cancelled');req.signal.addEventListener('abort',w.abort,{once:true});}});
  this.pump();return promise;
 }
 private budget(scope:string):boolean{
  const cutoff=this.now()-this.limits.windowMs;
  for(const [id,list] of this.starts){const fresh=list.filter(t=>t>cutoff);if(fresh.length)this.starts.set(id,fresh);else this.starts.delete(id);}
  if(this.limits.globalStarts!==undefined){this.recentStarts=this.recentStarts.filter(t=>t>cutoff);if(this.recentStarts.length>=this.limits.globalStarts)return false;}
  const history=this.starts.get(scope);return history?history.length<this.limits.roundStarts:this.starts.size<this.limits.maxTrackedRounds;
 }
 private finish(entry:Work<T>,outcome:HistoryOutcome<T>){for(const w of entry.waiters)this.settle(w,outcome);entry.waiters.clear();if(this.work.get(entry.key)===entry)this.work.delete(entry.key);}
 private pump(){
  // Focused work wins over queued background work. Never preempt in-flight
  // work or reset its budget. An expired queued request is not retried.
  // Timer delivery may lag behind the wall clock. Recheck every waiting
  // deadline/signal before any physical start, and remove cancelled work.
  const now=this.now();
  for(let i=this.queued.length-1;i>=0;i--){const entry=this.queued[i];
   for(const w of entry.waiters){if(w.deadline<=now||w.signal?.aborted){entry.waiters.delete(w);this.settle(w,this.unavailable(w.signal?.aborted?'cancelled':'deadline'));}}
   if(!entry.waiters.size){this.queued.splice(i,1);entry.controller.abort();if(this.work.get(entry.key)===entry)this.work.delete(entry.key);continue;}
   let deadline=0,focused=false;for(const w of entry.waiters){deadline=Math.max(deadline,w.deadline);focused=focused||w.focused;}
   entry.request={...entry.request,deadline,focused};
  }
  this.queued.sort((a,b)=>Number(b.request.focused)-Number(a.request.focused)||a.order-b.order);
  for(let i=0;i<this.queued.length;){const entry=this.queued[i];if(!entry.waiters.size){this.queued.splice(i,1);continue;}
   if(!this.budget(entry.scope)){this.queued.splice(i,1);this.finish(entry,this.unavailable('cooldown'));continue;}
   if(this.active>=this.limits.global)break;if((this.activeByRound.get(entry.scope)??0)>=this.limits.round){i++;continue;}
   this.queued.splice(i,1);entry.active=true;this.active++;this.activeByRound.set(entry.scope,(this.activeByRound.get(entry.scope)??0)+1);const startedAt=this.now();this.starts.set(entry.scope,[...(this.starts.get(entry.scope)??[]),startedAt]);if(this.limits.globalStarts!==undefined)this.recentStarts.push(startedAt);
   // Transport owns its own deadline and must close/reap on abort. A caller's
   // cancellation cannot free the physical slot until the transport settles.
   void Promise.resolve().then(()=>this.transport(entry.request,entry.controller.signal)).then(value=>this.finish(entry,value),()=>this.finish(entry,this.unavailable('transport'))).finally(()=>{this.active--;const n=(this.activeByRound.get(entry.scope)??1)-1;if(n)this.activeByRound.set(entry.scope,n);else this.activeByRound.delete(entry.scope);this.pump();});
  }
 }
}
