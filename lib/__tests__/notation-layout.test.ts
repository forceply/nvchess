import {describe,it,expect} from '@jest/globals';
import {parseViewerGame} from '../viewer/pgnParser';
import {initialWorkspace,tryPersonalMove,inspectNode} from '../viewer/workspace';
import {moveAlternatives,moveLabel,rootLine,pairLine} from '../viewer/notation';
const make=(body:string,tags='')=>{const p='[Event "Synthetic"]\n[White "One"]\n[Black "Two"]\n[Result "*"]\n'+tags+'\n'+body+' *';return initialWorkspace('fixture',p,parseViewerGame(p),false)};
describe('structured broadcast notation',()=>{
 it('pairs official moves and preserves comments/variations and personal root branches',()=>{
  let s=make('1. e4 e5 2. Nf3 {A comment} (2. Bc4) Nc6');
  const rows=rootLine(s,s.root).rows;
  expect(rows.map(r=>[r.number,r.white?.san,r.black?.san])).toEqual([[1,'e4','e5'],[2,'Nf3','Nc6']]);
  const variation=moveAlternatives(s,rows[0].black!.id).alternatives;
  expect(pairLine(s,variation[0])[0].white?.san).toBe('Bc4');
  expect(rows[1].white?.data.comments).toContain('A comment');
  s=tryPersonalMove(inspectNode(s,s.root),'d4').state;
  expect(rootLine(s,s.root).rootAlternatives.map(x=>s.nodes[x].san)).toContain('d4');
 });
 it('renders black-first FEN with absolute move number then complete pairs',()=>{
  const s=make('12... e5 13. Nf3 Nc6','[SetUp "1"]\n[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 12"]\n');
  const rows=rootLine(s,s.root).rows;
  expect(rows.map(r=>[r.number,r.white?.san,r.black?.san])).toEqual([[12,undefined,'e5'],[13,'Nf3','Nc6']]);
  expect(moveLabel(rows[0].black!)).toBe('12... e5');
 });
});
