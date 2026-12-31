import {describe,it,expect,jest} from '@jest/globals';
import {readFileSync} from 'node:fs';
import {factValue,resultSourceLabel,resultSourceNote,displayPairingSide,displayPairingResult,publishedPairings} from '../results/contracts';
jest.unstable_mockModule('server-only',()=>({}),{virtual:true});
const {admitChesscomEnvelope,deriveChesscomRoomResult}=await import('../results/chesscom.server');
const fixture=(name='chesscom-fide-knockout-observation')=>JSON.parse(readFileSync('docs/ci-fixtures/results/'+name+'.json','utf8'));
const at='2026-12-30T12:00:00Z';
const derive=(raw:any,view:'standings'|'starting_list'|'pairings'|'schedule')=>deriveChesscomRoomResult(raw,raw.room.slug,view,at);
describe('published native canonical Chess.com results integration',()=>{
 it('retains genuine FIDE identity without manufacturing usernames, never claims official knockout placements',()=>{
  const raw=fixture();
  const envelope=admitChesscomEnvelope(raw,raw.room.slug)!;
  expect(envelope).toEqual({...raw,room:{...raw.room,complete:null}});
  for(const view of ['starting_list','pairings','schedule'] as const){
   const result=derive(raw,view);expect(result.status).toBe('available');
   if(result.status==='available'){
    expect(result.snapshot.schema_version).toBe(2);
    expect(result.snapshot.source.support).toBe('unofficially_supported');
    expect(result.snapshot.source.input_contract).toBe('unofficial_provider_envelope');
    expect(result.snapshot.source.authority).toBe('derived_provisional');
    expect(result.snapshot.source.coverage).not.toBe('complete');
   }
  }
  const start=derive(raw,'starting_list');
  if(start.status==='available'&&start.snapshot.view.kind==='starting_list')expect(start.snapshot.view.rows).toHaveLength(4);
  const pair=derive(raw,'pairings');
  if(pair.status==='available'&&pair.snapshot.view.kind==='pairings')expect(pair.snapshot.view.rounds.flatMap(r=>r.games)).toHaveLength(12);
  expect(derive(raw,'standings')).toMatchObject({status:'unsupported'});
 });
 it('uses real scoped player identities from native envelope and rejects invented ranks',()=>{
  const raw=fixture('chesscom-events-id-only-knockout');
  const start=derive(raw,'starting_list');
  expect(start.status).toBe('available');
  if(start.status==='available'&&start.snapshot.view.kind==='starting_list'){
   expect(start.snapshot.view.rows).toHaveLength(3);
   expect(start.snapshot.view.rows.every(r=>factValue(r.participant.id_namespace)==='chess_com_player_id')).toBe(true);
   expect(start.snapshot.view.rows.map(r=>factValue(r.participant.name))).toEqual(expect.arrayContaining(['Squad One','Squad Two','Squad Three']));
  }
  expect(derive(raw,'standings').status).toBe('unsupported');
 });
 it('preserves canonical byes, lifecycle and provisional Swiss scoring',()=>{
  const raw=fixture('chesscom-events-swiss-bye-override');
  const pair=derive(raw,'pairings');expect(pair.status).toBe('available');
  if(pair.status==='available'&&pair.snapshot.view.kind==='pairings'){
   const games=pair.snapshot.view.rounds.flatMap(r=>r.games);
   const bye=games.find(g=>g.status==='bye');expect(bye).toBeDefined();
   expect([displayPairingSide(bye!.first,bye!.status),displayPairingSide(bye!.second,bye!.status)]).toContain('Bye');
  }
  const standings=derive(raw,'standings');expect(standings.status).toBe('available');
  if(standings.status==='available'){
   expect(resultSourceLabel(standings.snapshot.source)).toBe('Provisional results');
   expect(resultSourceNote(standings.snapshot.source)).toContain('Unofficial');
   expect(standings.snapshot.time_control).toMatchObject({state:'value',value:{compact:'3+2'}});
  }
 });
 it('rejects contradictory attachments, absent room scope and wrong requested slug',()=>{
  for(const mutate of [
   (r:any)=>{r.games[0].white.fide_id='123456789';},
   (r:any)=>{r.games[0].white.id=888;r.games[0].whiteId=999;},
   (r:any)=>{r.games[0].roomId=999;},
   (r:any)=>{r.rounds[0].roomId=999;},
   (r:any)=>{delete r.room.id;},
  ]){const raw=fixture();mutate(raw);expect(derive(raw,'starting_list').status).toBe('unsupported');}
  const raw=fixture();expect(deriveChesscomRoomResult(raw,'wrong','pairings',at).status).toBe('unsupported');
 });
 it('withholds ranking for unknown competition format',()=>{
  const raw=fixture();delete raw.room.eventType;
  expect(derive(raw,'standings').status).toBe('unsupported');
 });
 it('never treats unpaired source zero or non-played awarded score as a played result',()=>{
  const base={first:{},second:{},result:{state:'value',value:'0'}} as const;
  const unpaired={...base,status:'unpaired'} as const;
  expect(displayPairingResult(unpaired)).toBe('Not paired');
  expect(publishedPairings([unpaired])).toEqual([]);
  expect(displayPairingResult({...base,status:'unknown'})).toBe('Unknown');
  expect(displayPairingResult({...base,status:'awarded',result:{state:'value',value:'½-½'}})).toBe('½-½ (awarded)');
 });
});
