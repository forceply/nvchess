import {describe,it,expect,jest} from '@jest/globals';
import {readFileSync} from 'node:fs';
jest.unstable_mockModule('server-only',()=>({}),{virtual:true});
const {adaptChesscomRoom,deriveChesscomRoomResult}=await import('../results/chesscom.server');
const fixture=()=>JSON.parse(readFileSync('docs/ci-fixtures/results/chesscom-fide-knockout-observation.json','utf8'));
const slug='observed-knockout-fixture', at='2026-12-30T12:00:00Z';
describe('observed Chess.com FIDE identity and ranking scope',()=>{
 it('admits the minimized observed knockout without synthesizing account usernames',()=>{
  const model=adaptChesscomRoom(fixture(),slug)!;
  expect(model.games).toHaveLength(12);expect(model.rounds).toHaveLength(9);
  const players=model.games.flatMap(g=>[g.white,g.black]);
  expect(players.every(p=>p.username==='')).toBe(true);
  expect(new Set(players.map(p=>p.fideId)).size).toBe(4);
  expect(model.complete).toBeNull();
 });
 it('exposes native participant, pairing and schedule views, never knockout game-point rankings',()=>{
  const raw=fixture();
  const starting=deriveChesscomRoomResult(raw,slug,'starting_list',at);
  expect(starting.status).toBe('available');
  if(starting.status==='available'&&starting.snapshot.view.kind==='starting_list'){
   expect(starting.snapshot.view.rows).toHaveLength(4);
   expect(starting.snapshot.source.support).toBe('experimental');
   expect(starting.snapshot.source.coverage).not.toBe('complete');
  }
  const pairings=deriveChesscomRoomResult(raw,slug,'pairings',at);
  expect(pairings.status).toBe('available');
  if(pairings.status==='available'&&pairings.snapshot.view.kind==='pairings'){
   const games=pairings.snapshot.view.rounds.flatMap(r=>r.games);
   expect(games).toHaveLength(12);
   expect(games.filter(g=>g.status==='played')).toHaveLength(11);
  }
  const schedule=deriveChesscomRoomResult(raw,slug,'schedule',at);
  expect(schedule.status).toBe('available');
  if(schedule.status==='available'&&schedule.snapshot.view.kind==='schedule')expect(schedule.snapshot.view.rounds).toHaveLength(9);
  expect(deriveChesscomRoomResult(raw,slug,'standings',at)).toMatchObject({status:'unsupported',message:expect.stringContaining('knockout placements')});
 });
 it('keeps genuine FIDE identities distinct despite identical display names and mutable metadata',()=>{
  const raw=fixture();for(const g of raw.games)for(const side of ['white','black']){g[side].name='Same name';g[side].rating=2000+g.id;}
  const view=deriveChesscomRoomResult(raw,slug,'starting_list',at);
  expect(view.status).toBe('available');if(view.status==='available'&&view.snapshot.view.kind==='starting_list')expect(view.snapshot.view.rows).toHaveLength(4);
 });
 it('rejects missing, contradictory and cross-room references instead of guessing',()=>{
  for(const mutate of [
   (r:any)=>delete r.games[0].white.fideId,
   (r:any)=>{r.games[0].white.fideId=0;},
   (r:any)=>{r.games[0].white.fideId=Number.MAX_SAFE_INTEGER+1;},
   (r:any)=>{r.games[0].white.fide_id='123456789';},
   (r:any)=>{r.games[0].whiteId=999;},
   (r:any)=>{r.games[0].roomId=999;},
   (r:any)=>{r.rounds[0].roomId=999;},
  ]){const raw=fixture();mutate(raw);expect(adaptChesscomRoom(raw,slug)).toBeNull();}
 });
 it('does not derive rankings for an unspecified competition system',()=>{
  const raw=fixture();delete raw.room.eventType;
  expect(deriveChesscomRoomResult(raw,slug,'standings',at)).toMatchObject({status:'unsupported',message:expect.stringContaining('ranking format')});
 });
});
