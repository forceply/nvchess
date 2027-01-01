import {describe,it,expect} from '@jest/globals';
import {GameIdentityMemo,gameListIdentity} from '../viewer/playerIdentity';
const pgn=(id:number,move='*')=>`[White "Player ${id}"]\n[Black "Opponent ${id}"]\n[Result "*"]\n\n${move}`;
describe('bounded active round identity memo',()=>{
 it('500 row current server cap: no closed parse, one changed row, no unchanged reparses',()=>{let parses=0;const memo=new GameIdentityMemo(input=>{parses++;return gameListIdentity(input)});const entries=Array.from({length:500},(_,i)=>({id:`game-${i}`,pgn:pgn(i)}));expect(parses).toBe(0);const render=()=>{memo.keep(entries.map(e=>e.id));return entries.map(e=>memo.read(e.id,e.pgn))};const a=render();expect(parses).toBe(500);for(let i=0;i<100;i++)render();expect(parses).toBe(500);entries[207].pgn=pgn(207,'1. e4 *');const b=render();expect(parses).toBe(501);expect(b[206]).toBe(a[206]);expect(b[208]).toBe(a[208]);expect(b[207]).toEqual(a[207]);entries[207].pgn=pgn(999);expect(render()[207].white.name).toBe('Player 999');expect(parses).toBe(502);memo.keep([]);memo.read(entries[0].id,entries[0].pgn);expect(parses).toBe(503)});
 it('refuses caching ambiguous absent identity',()=>{let parses=0;const m=new GameIdentityMemo(p=>{parses++;return gameListIdentity(p)});m.read(undefined,pgn(1));m.read(undefined,pgn(1));expect(parses).toBe(2)});
});
