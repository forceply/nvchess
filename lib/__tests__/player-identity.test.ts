import {describe,expect,it} from '@jest/globals';
import {displayPlayer,gameListIdentity} from '../viewer/playerIdentity';

describe('game list identity',()=>{
 it('reads the actual initial tags including escaped names, not commentary',()=>{
  const pgn='\uFEFF  [Event "Fixture"]\r\n[White "Zoë \\"Z\\" Example"]\r\n[WhiteTitle "FM"] [WhiteElo "2240"]\r\n[Black "Alex Example"]\n[BlackTitle "GM"] [BlackElo "2505"] [BlackTeam "Team B"]\n[ECO "b12"]\n\n1. e4 {comment\n[White "Not a header"]\n[ECO "E99"]} e5 *';
  const result=gameListIdentity(pgn);
  expect(result.white).toMatchObject({name:'Zoë "Z" Example',title:'FM',rating:2240});
  expect(result.black).toMatchObject({name:'Alex Example',title:'GM',rating:2505,team:'Team B'});
  expect(result.eco).toBe('B12');
 });
 it('does not confuse WhiteElo or title prefixes, unknown metadata or invalid ratings',()=>{
  const result=gameListIdentity('[WhiteElo "2020x"] [WhiteTitle "?"] [Black "-"] [BlackElo "0"] [ECO "?"]\n\n*');
  expect(result.white.name).toBe('Unknown player');
  expect(result.white.rating).toBeUndefined();
  expect(result.white.title).toBeUndefined();
  expect(result.black.name).toBe('Unknown player');
  expect(result.black.rating).toBeUndefined();
  expect(result.eco).toBeUndefined();
 });
 it('never infers missing data from move text',()=>{
  const result=gameListIdentity('[White "Player"]\n1. e4 {\n[Black "Not a header"]\n[ECO "A10"]}');
  expect(result.black.name).toBe('Unknown player');
  expect(result.eco).toBeUndefined();
 });
 it('shares the board placeholder admission policy',()=>{
  expect(displayPlayer({name:'  Player  ',title:'?',rating:NaN,team:'-'})).toEqual({name:'Player',title:undefined,rating:undefined,team:undefined});
 });
});
