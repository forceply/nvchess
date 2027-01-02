import {jest} from '@jest/globals';
import {createHash} from 'node:crypto';
import {fetchChesscomCatalogue,fetchChesscomTournament,fetchChesscomRoundFeed} from '../chesscom';
jest.unstable_mockModule('server-only',()=>({}),{virtual:true});
const {getRoundSnapshot,normalizeRoundPgn}=await import('../broadcast/round-snapshot.server');
// Jest's standalone ESM runner lacks Next's @ path alias. Resolve only the
// two route dependencies to the actual real modules, not mocked behavior.
jest.unstable_mockModule('@/lib/broadcast/round-snapshot.server',()=>import('../broadcast/round-snapshot.server'),{virtual:true});
jest.unstable_mockModule('@/lib/broadcast/chesscom-round-export',()=>import('../broadcast/chesscom-round-export'),{virtual:true});
const json=(value:unknown)=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
const date='2026-12-31T12:00:00Z',end='2027-01-05T12:00:00Z';
const sourceGame=(i:number,roundId=991)=>({id:7000+i,slug:'g-'+i,roomId:990,roundId,board:i+1,white:{id:10000+i,name:'White '+i},black:{id:20000+i,name:'Black '+i},result:'*',status:'live'});
const focus=(room:string,round:string,id:number)=>'game-'+createHash('sha256').update(`chesscom:${room}:${round}\0chesscom:${id}`).digest('hex').slice(0,32);

test('native raw search and directory detail distinguish 13 child rooms from zero rounds, reject raw conflicts',async()=>{
 const children=Array.from({length:13},(_,i)=>({id:1000+i,slug:'series-child-'+i,name:'Section '+i,startAt:date,endAt:end,eventType:'swiss'}));let indexCalls=0;
 const fetcher=jest.spyOn(globalThis,'fetch').mockImplementation(async(url,options)=>{const u=String(url);if(u.includes('/index/')){indexCalls++;return json({index:{id:998,slug:'classified-series',name:'Series',startAt:date,endAt:end},rooms:children})}const body=JSON.parse(String(options?.body));return new Response(body.home?' {"results":[]}':`{"results":[${JSON.stringify({event:{id:998,slug:'classified-series',name:'Series',type:'index',startAt:date,endAt:end,playerCount:20}})},{"event":{"id":123,"slug":"duplicate-invalid","slug":"duplicate-other","name":"Bad","startAt":"${date}","endAt":"${end}"}}]}`);});
 try{const cat=await fetchChesscomCatalogue('live',true);expect(indexCalls).toBe(1);expect(cat.items.filter(x=>x.tour.id.startsWith('chesscom:series-child-'))).toHaveLength(13);expect(cat.items.some(x=>x.tour.id.includes('duplicate'))).toBe(false);expect(cat.coverage).toBe('partial');const directory=await fetchChesscomTournament('classified-series',true);expect(directory?.rounds).toEqual([]);expect(directory?.directory?.children).toHaveLength(13);expect(directory?.defaultRoundId).toBeUndefined();expect(indexCalls).toBe(2);}finally{fetcher.mockRestore();}
});

test('500-board exact native room list starts zero sockets; one focused actual protocol fake starts one, no roster refetch',async()=>{
 const slug='bounded-500-test',round='one',id='chesscom:'+slug+':'+round;let roomCalls=0,sockets=0,closed=0,requests=0;const games=Array.from({length:500},(_,i)=>sourceGame(i));
 const fetcher=jest.spyOn(globalThis,'fetch').mockImplementation(async()=>{roomCalls++;return json({room:{id:990,slug,name:'500 board room',eventType:'swiss',startAt:date,endAt:end},rounds:[{id:991,roomId:990,slug:round,name:'Round 1'}],games,players:[]})});
 const original=globalThis.WebSocket;class FakeSocket {onmessage:any;onclose:any;onerror:any;constructor(){sockets++;queueMicrotask(()=>this.onmessage?.({data:'0{}'}))}send(v:string){if(v==='40/public,')queueMicrotask(()=>this.onmessage?.({data:'40/public,{}'}));else if(v.startsWith('42/public,')){requests++;const message=JSON.parse(v.slice('42/public,'.length))[1][1];expect(message.gameSlug).toBe('g-499');queueMicrotask(()=>this.onmessage?.({data:'42/public,'+JSON.stringify(['message',{message:{type:'get-game',data:{gameSlug:message.gameSlug,gameId:7499,moves:[{gameId:7499,ply:0,cbn:'e2e4_e4'},{gameId:7499,ply:1,cbn:'e7e5_e5'}]}}}])}));}}close(){closed++;queueMicrotask(()=>this.onclose?.({}))}}
 globalThis.WebSocket=FakeSocket as any;
 try{const list=await fetchChesscomRoundFeed(slug,round);expect(sockets).toBe(0);expect(Object.keys(list.histories)).toHaveLength(500);expect(Object.values(list.histories)).not.toContain('verified-full');const listed=await normalizeRoundPgn(id,new TextEncoder().encode(list.pgn),undefined,list.clocks,list.histories);expect(listed.games).toHaveLength(500);const selected=await fetchChesscomRoundFeed(slug,round,focus(slug,round,7499));expect(sockets).toBe(1);expect(closed).toBe(1);expect(requests).toBe(1);expect(roomCalls).toBe(1);expect(selected.histories['chesscom:7499']).toBe('verified-full');expect(Object.values(selected.histories).filter(x=>x==='verified-full')).toHaveLength(1);const full=await normalizeRoundPgn(id,new TextEncoder().encode(selected.pgn),undefined,selected.clocks,selected.histories);expect(full.games[499].pgn).toContain('1. e4 e5');expect(full.games[499].id).toBe(listed.games[499].id);}finally{globalThis.WebSocket=original;fetcher.mockRestore();}
});

test('retains same-ID prior full history if new unavailable, accepts admitted shorter correction',async()=>{
 const id='chesscom:history-retention:one',provider='chesscom:1';const pgn=(moves:string)=>new TextEncoder().encode(`[Event "Fixture"]\n[Site "Chess.com"]\n[Date "2027.01.02"]\n[Round "1"]\n[White "A"]\n[Black "B"]\n[NVChessGameId "${provider}"]\n[Result "*"]\n\n${moves} *`);const t=(moves:string,history:'verified-full'|'unavailable')=>async()=>({pgn:pgn(moves),clocks:{},histories:{[provider]:history}});
 const first=await getRoundSnapshot(id,t('1. e4 e5','verified-full'),100000);const failed=await getRoundSnapshot(id,t('','unavailable'),140000);expect(failed.games[0].id).toBe(first.games[0].id);expect(failed.games[0].history).toBe('retained-stale');expect(failed.games[0].pgn).toBe(first.games[0].pgn);const correction=await getRoundSnapshot(id,t('1. d4','verified-full'),180000);expect(correction.games[0].history).toBe('verified-full');expect(correction.games[0].pgn).toContain('1. d4');expect(correction.games[0].pgn).not.toContain('e5');
});

test('actual native explicit team and result-only observations remain separate from replay',async()=>{
 const slug='explicit-team-fixture';const games=[{...sourceGame(0),whiteTeam:'North',blackTeam:'South',result:'1-0',status:'finished'},{...sourceGame(1),whiteTeam:'South',blackTeam:'North',result:'0-1',status:'finished'}];const fetcher=jest.spyOn(globalThis,'fetch').mockImplementation(async()=>json({room:{id:990,slug,name:'Team room',eventType:'team-round-robin',format:'round-robin',startAt:date,endAt:end},rounds:[{id:991,roomId:990,slug:'one',name:'Round 1'}],games,players:[]}));
 try{const data=await fetchChesscomTournament(slug);expect(data?.tour.teamTable).toBe(true);const feed=await fetchChesscomRoundFeed(slug,'one');expect(feed.histories).toEqual({'chesscom:7000':'result-only','chesscom:7001':'result-only'});expect(feed.pgn).toContain('[WhiteTeam "North"]');expect(feed.pgn).toContain('[WhiteTeam "South"]');expect(feed.pgn).not.toContain('1. ');}finally{fetcher.mockRestore();}
});

test('actual legacy HTTP handlers return 409 for incomplete roster and share a single observation with no sockets',async()=>{
 const slug='legacy-partial-fixture';let roomCalls=0,sockets=0;
 const fetcher=jest.spyOn(globalThis,'fetch').mockImplementation(async()=>{roomCalls++;return json({room:{id:990,slug,name:'Legacy fixture',eventType:'swiss',startAt:date,endAt:end},rounds:[{id:991,roomId:990,slug:'one',name:'Round 1'}],games:[sourceGame(0)],players:[]})});
 const original=globalThis.WebSocket;globalThis.WebSocket=class {constructor(){sockets++;throw Error('Unexpected nonfocused transport')}} as any;
 try{
  const {GET:round}=await import('../../app/api/broadcasts/round/[...slug]/route');
  const {GET:stream}=await import('../../app/api/broadcasts/stream/[...slug]/route');
  const request=new Request('http://localhost/legacy-round');const context={params:Promise.resolve({slug:[slug,'one']})};
  const [a,b]=await Promise.all([round(request,context),stream(request,context)]);
  for(const response of [a,b]){expect(response.status).toBe(409);expect(response.headers.get('Cache-Control')).toBe('no-store');expect(await response.text()).toBe('Complete round history unavailable');}
  expect(roomCalls).toBe(1);expect(sockets).toBe(0);
  for(const handler of [round,stream])expect((await handler(request,{params:Promise.resolve({slug:[slug,'one','unexpected']})})).status).toBe(400);
  expect(roomCalls).toBe(1);
 }finally{globalThis.WebSocket=original;fetcher.mockRestore();}
});

test('native cancelled/live/unknown/unplayed outcomes never turn raw score text into a played PGN result',async()=>{
 const slug='contradictory-raw-results';const statuses=['finished','aborted','cancelled','live','weird','unplayed','finished','finished'];const games=statuses.map((status,i)=>({...sourceGame(i),result:i===6?'1F-0F':i===7?'bye':'1-0',status}));const fetcher=jest.spyOn(globalThis,'fetch').mockImplementation(async()=>json({room:{id:990,slug,name:'Score fixture',eventType:'swiss',startAt:date,endAt:end},rounds:[{id:991,roomId:990,slug:'one',name:'Round 1'}],games,players:[]}));
 try{const feed=await fetchChesscomRoundFeed(slug,'one');const normalized=await normalizeRoundPgn('chesscom:'+slug+':one',new TextEncoder().encode(feed.pgn),undefined,feed.clocks,feed.histories);expect(normalized.games.map(g=>g.result)).toEqual(['1-0','*','*','*','*','*','*','*']);expect(normalized.games[6].history).toBe('result-only');expect(normalized.games[7].history).toBe('result-only');expect(normalized.games[0].history).toBe('result-only');expect(normalized.games[5].history).toBe('pairing-only');}finally{fetcher.mockRestore();}
});
