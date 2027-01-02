import {ChesscomHistoryScheduler,type HistoryOutcome,type HistoryRequest} from '../broadcast/chesscom-history-scheduler';
const req=(game:string,round='r',focused=false,signal?:AbortSignal):HistoryRequest=>({room:'room',round,game,focused,deadline:Date.now()+2000,signal});
const tick=()=>new Promise(r=>setTimeout(r,0));
test('500-board demand never exceeds queue, round or global ceiling; focused queued demand wins',async()=>{
 const started:string[]=[],pending=new Map<string,(r:HistoryOutcome<number>)=>void>();let active=0,max=0;
 const gate=new ChesscomHistoryScheduler<number>((r)=>new Promise(resolve=>{started.push(r.game);active++;max=Math.max(max,active);pending.set(r.game,v=>{active--;pending.delete(r.game);resolve(v)})}));
 const one=gate.request(req('first')),two=gate.request(req('second'));const others=Array.from({length:497},(_,i)=>gate.request(req('g'+i)));const focused=gate.request(req('focus','r',true));
 await tick();expect(started).toEqual(['first','second']);pending.get('first')!({kind:'verified',value:1});await tick();expect(started.at(-1)).toBe('focus');pending.get('second')!({kind:'verified',value:2});await tick();expect(started.at(-1)).toBe('g0');for(const done of [...pending.values()])done({kind:'verified',value:0});
 const results=await Promise.all([one,two,focused,...others]);expect(started).toHaveLength(4);expect(max).toBe(2);expect(results.filter(x=>x.kind==='verified')).toHaveLength(4);expect(results.filter(x=>x.kind==='unavailable')).toHaveLength(496);
});
test('same identity coalesces; waiter cancellation does not abort shared physical transport',async()=>{
 let n=0,shared!:AbortSignal,finish!:(v:HistoryOutcome<number>)=>void;const gate=new ChesscomHistoryScheduler<number>((_,sig)=>new Promise(resolve=>{n++;shared=sig;finish=resolve}));const a=new AbortController(),b=new AbortController();const x=gate.request(req('same','r',false,a.signal)),y=gate.request(req('same','r',true,b.signal));await tick();a.abort();expect(await x).toEqual({kind:'unavailable',reason:'cancelled'});expect(shared.aborted).toBe(false);finish({kind:'verified',value:0});expect(await y).toEqual({kind:'verified',value:0});expect(n).toBe(1);
});
test('global cap across rounds, abort owns slot until transport actually settles',async()=>{
 let active=0,max=0;const pending=new Map<string,{signal:AbortSignal;finish:(v:HistoryOutcome<number>)=>void}>();const gate=new ChesscomHistoryScheduler<number>((r,s)=>new Promise(resolve=>{active++;max=Math.max(max,active);pending.set(r.game,{signal:s,finish:v=>{active--;resolve(v)}})}));const c=new AbortController();const requests=['a','b','c','d','e'].map((g,i)=>gate.request(req(g,'r'+i,false,i===0?c.signal:undefined)));await tick();expect(pending.size).toBe(4);c.abort();expect(await requests[0]).toEqual({kind:'unavailable',reason:'cancelled'});expect(pending.get('a')!.signal.aborted).toBe(true);expect(await gate.request(req('a','r0',true))).toEqual({kind:'unavailable',reason:'busy'});await tick();expect(pending.has('e')).toBe(false);pending.get('a')!.finish({kind:'unavailable',reason:'cancelled'});await tick();expect(pending.has('e')).toBe(true);for(const g of ['b','c','d','e'])pending.get(g)!.finish({kind:'verified',value:1});await Promise.all(requests);expect(max).toBe(4);
});
test('opt-in process rolling start budget bounds sequential multi-round demand without retries; next window recovers',async()=>{
 let now=Date.now(),starts=0;
 const gate=new ChesscomHistoryScheduler<number>(async()=>({kind:'verified',value:++starts}),undefined,()=>now);
 const request=(g:string,r:string)=>({...req(g,r,true),deadline:now+2000});
 for(let r=0;r<3;r++)for(let i=0;i<4;i++)expect((await gate.request(request('g'+i,'r'+r))).kind).toBe('verified');
 for(let i=0;i<30;i++)expect(await gate.request(request('new'+i,'unseen'+i))).toEqual({kind:'unavailable',reason:'cooldown'});
 expect(starts).toBe(12);now+=30000;
 expect(await gate.request(request('fresh','unseen'))).toEqual({kind:'verified',value:13});
});
test('opt-in global budget counts active attempts even if cancelled; denied request never auto-retries',async()=>{
 let starts=0,finish!:(v:HistoryOutcome<number>)=>void;
 const gate=new ChesscomHistoryScheduler<number>(()=>new Promise(resolve=>{starts++;finish=resolve}),{global:4,round:2,roundStarts:4,windowMs:30000,maxQueue:32,maxTrackedRounds:128,globalStarts:1});
 const c=new AbortController();const a=gate.request(req('a','r1',true,c.signal));await tick();c.abort();expect(await a).toEqual({kind:'unavailable',reason:'cancelled'});expect(await gate.request(req('b','r2',true))).toEqual({kind:'unavailable',reason:'cooldown'});finish({kind:'unavailable',reason:'cancelled'});await tick();expect(starts).toBe(1);
});
test('expired queued work is never physically started even when its timer has not fired; live shared waiter remains eligible',async()=>{
 let now=Date.now();const starts:string[]=[],pending=new Map<string,(v:HistoryOutcome<number>)=>void>();
 const gate=new ChesscomHistoryScheduler<number>(r=>new Promise(resolve=>{starts.push(r.game);pending.set(r.game,resolve)}),undefined,()=>now);
 const request=(game:string,round:string,ms:number,focused=false)=>({...req(game,round,focused),deadline:now+ms});
 const active=['a','b','c','d'].map((g,i)=>gate.request(request(g,'r'+i,4000)));await tick();expect(starts).toEqual(['a','b','c','d']);
 const expired=gate.request(request('expired','r4',1000,true));const old=gate.request(request('shared','r5',1000,true));const live=gate.request(request('shared','r5',3500,false));const fresh=gate.request(request('fresh','r6',3500,true));
 now+=1500;pending.get('a')!({kind:'verified',value:1});await tick();
 expect(await expired).toEqual({kind:'unavailable',reason:'deadline'});expect(await old).toEqual({kind:'unavailable',reason:'deadline'});expect(starts.at(-1)).toBe('fresh');expect(starts).not.toContain('expired');
 pending.get('b')!({kind:'verified',value:1});await tick();expect(starts.at(-1)).toBe('shared');
 for(const g of ['c','d','fresh','shared'])pending.get(g)!({kind:'verified',value:1});await Promise.all([...active,live,fresh]);
});
