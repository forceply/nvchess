import {describe,it,expect} from "@jest/globals";
import {adjacentPositionTransition,NV_BOARD_ANIMATION_MS,type ReplayPosition} from "../viewer/positionTransition";
const root:ReplayPosition={gameKey:"a",id:"root",parent:null,uci:"",fen:"root-fen",orientation:"white",preview:false};
const next:ReplayPosition={...root,id:"one",parent:"root",uci:"e2e4",fen:"one-fen"};
const next2:ReplayPosition={...next,id:"two",parent:"one",uci:"e7e5",fen:"two-fen"};
describe("controlled board glides only proved adjacent committed edges",()=>{
 it("supports forward and backward adjacent replay with explicit UCI",()=>{
  expect(NV_BOARD_ANIMATION_MS).toBe(150);
  expect(adjacentPositionTransition(root,next)).toEqual({uci:"e2e4",direction:"forward",key:"root>one"});
  expect(adjacentPositionTransition(next,root)).toEqual({uci:"e2e4",direction:"backward",key:"one>root"});
  expect(adjacentPositionTransition(next,next2)?.uci).toBe("e7e5");
 });
 it("snaps resets, jumps, fast cadence, game/orientation/preview changes and invalid edges",()=>{
  expect(adjacentPositionTransition(root,next2)).toBeNull();
  expect(adjacentPositionTransition(root,next,true)).toBeNull();
  expect(adjacentPositionTransition(root,{...next,gameKey:"b"})).toBeNull();
  expect(adjacentPositionTransition(root,{...next,orientation:"black"})).toBeNull();
  expect(adjacentPositionTransition(root,{...next,preview:true})).toBeNull();
  expect(adjacentPositionTransition(root,{...next,uci:"invalid"})).toBeNull();
  expect(adjacentPositionTransition(root,{...next,fen:root.fen})).toBeNull();
 });
});
