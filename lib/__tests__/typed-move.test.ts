import {describe,it,expect} from "@jest/globals";
import {moveSpellings,resolveTypedMove} from "../viewer/typedMove";
import {Chess} from "gigachess/chessjs";
const resolve=(fen:string,input:string,commit=false)=>resolveTypedMove(moveSpellings(fen),input,commit);
const start=new Chess().fen();
describe("legal on-the-fly SAN/UCI",()=>{
 it("applies only a complete unique move and rejects illegal input",()=>{
  expect(resolve(start,"e")).toEqual({kind:"prefix"});
  expect(resolve(start,"e4")).toEqual({kind:"complete",san:"e4"});
  expect(resolve(start,"e2e")).toEqual({kind:"prefix"});
  expect(resolve(start,"e2e4")).toEqual({kind:"complete",san:"e4"});
  expect(resolve(start,"nf3")).toEqual({kind:"complete",san:"Nf3"});
  expect(resolve(start,"e5")).toEqual({kind:"invalid"});
 });
 it("requires disambiguation when two pieces answer",()=>{
  const fen="4k3/8/8/8/8/8/3N3N/4K3 w - - 0 1";
  expect(resolve(fen,"Nf3")).toMatchObject({kind:"ambiguous",candidates:["Ndf3","Nhf3"]});
  expect(resolve(fen,"Ndf3")).toEqual({kind:"complete",san:"Ndf3"});
  expect(resolve(fen,"Nf3",true).kind).toBe("ambiguous");
 });
 it("does not prematurely castle or guess the promotion piece",()=>{
  const castle="r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
  expect(resolve(castle,"O-O").kind).toBe("ambiguous");
  expect(resolve(castle,"O-O",true)).toEqual({kind:"complete",san:"O-O"});
  expect(resolve(castle,"0-0-0")).toEqual({kind:"complete",san:"O-O-O"});
  const promotion="4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
  expect(resolve(promotion,"a8").kind).toBe("prefix");
  expect(resolve(promotion,"a8",true).kind).toBe("invalid");
  expect(resolve(promotion,"a8=N")).toEqual({kind:"complete",san:"a8=N"});
 });
});
