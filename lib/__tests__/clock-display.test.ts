import {describe,it,expect,jest} from "@jest/globals";
import {clockMillisecondsToSeconds,chesscomProviderClock,clockForRecord} from "../broadcast/provider-clocks";
import {displayedClock,clockText,clockAnnouncement,clockEmphasis,CLOCK_SHORTCUTS} from "../viewer/clockDisplay";
import {originalBroadcastSource} from "../broadcast/original-source";
import {gameClockControl,initialClockControl,tournamentInitialClock} from "../viewer/initialClock";
import {parseViewerGame,parseViewerComments} from "../viewer/pgnParser";
jest.unstable_mockModule("server-only",()=>({}),{virtual:true});
const {normalizeRoundPgn}=await import("../broadcast/round-snapshot.server");
const fen="rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const observed="2027-01-01T06:00:00.000Z",now=Date.parse(observed)+1000;
const base={fen,ply:1,samples:{white:{seconds:298,reportedAtPly:1}},kind:"official" as const,preview:false,live:true,following:true,latest:true,
 provider:"chess.com" as const,snapshotObservedAt:observed,snapshotStale:false,now};
const sidecar=chesscomProviderClock({id:123,currentFEN:fen,whiteClock:298500,blackClock:290200},observed,false)!;
describe("authoritative clocks never invent elapsed time",()=>{
 it("validates actual provider milliseconds and same exact FEN/identity",()=>{
   expect(clockMillisecondsToSeconds(0)).toBe(0);expect(clockMillisecondsToSeconds(298500)).toBe(298.5);
   for(const invalid of [-1,Infinity,NaN,"300000",null,99999999999])expect(clockMillisecondsToSeconds(invalid)).toBeUndefined();
   expect(chesscomProviderClock({id:123,currentFEN:"not fen",whiteClock:123},observed,false)).toBeUndefined();
   expect(clockForRecord("chesscom:124",sidecar)).toBeUndefined();
   expect(clockForRecord("chesscom:123",sidecar)).toMatchObject({white:298.5,black:290.2,fen});
   expect(displayedClock({...base,providerClock:sidecar},"white")).toEqual({seconds:298.5,status:"reported"});
   expect(displayedClock({...base,providerClock:sidecar},"black")).toEqual({seconds:290.2,status:"reported"});
   expect(displayedClock({...base,providerClock:{...sidecar,fen:fen.replace("0 1","1 1")}},"black")).toEqual({status:"unavailable"});
   expect(displayedClock({...base,providerClock:sidecar,now:now+120000},"white")).toEqual({seconds:298.5,status:"stale"});
   expect(displayedClock({...base,providerClock:{...sidecar,cached:true}},"white").status).toBe("stale");
 });
 it("historical viewed samples stay historical, no fabricated initial or analysis clocks",()=>{
   expect(displayedClock({...base,following:false,providerClock:sidecar},"black")).toEqual({status:"unavailable"});
   expect(displayedClock({...base,following:false,providerClock:sidecar},"white")).toEqual({seconds:298,status:"recorded"});
   expect(displayedClock({...base,latest:false,following:false,ply:7},"white")).toEqual({seconds:298,status:"last-report"});
   expect(displayedClock({...base,live:false,following:false,providerClock:sidecar},"black")).toEqual({seconds:290.2,status:"recorded"});
   expect(displayedClock({...base,kind:"personal"},"white")).toEqual({status:"analysis"});
   expect(displayedClock({...base,preview:true},"white")).toEqual({status:"analysis"});
   expect(displayedClock({...base,samples:{},providerClock:undefined},"white")).toEqual({status:"unavailable"});
 });
 it("admits only valid initial seconds and only before any official moves",()=>{
  const tournament={state:"value",value:{stages:[{initial_seconds:900,increment_seconds:10,moves:null}],compact:"15+10"}};
  expect(tournamentInitialClock(tournament)).toBe(900);
  expect(tournamentInitialClock({state:"unknown"})).toBeUndefined();
  expect(tournamentInitialClock({state:"value",value:{stages:[{initial_seconds:Infinity}]}})).toBeUndefined();
  expect(gameClockControl("40/7200:3600+30")).toEqual({state:"known",value:{initial:7200,increment:0}});
  for(const bad of ["15 min + 10 sec","900+bad","900x","0","-","?+1","900:bad","900:300","900+-1","99999999999999"])expect(gameClockControl(bad).state).toBe("unsupported");
  expect(initialClockControl(gameClockControl("300+2"),tournament)).toEqual({seconds:300,source:"game"});
  expect(initialClockControl(gameClockControl("?"),tournament)).toEqual({seconds:900,source:"tournament"});
  expect(initialClockControl(gameClockControl("300x"),tournament)).toBeUndefined();
  const initial={...base,ply:0,samples:{},noOfficialMoves:true,initialControl:{seconds:900,source:"tournament" as const}};
  expect(displayedClock(initial,"white")).toEqual({seconds:900,status:"initial",initialSource:"tournament"});
  expect(clockText(displayedClock(initial,"black"))).toBe("15:00");
  expect(clockAnnouncement("white",displayedClock(initial,"white"))).toContain("initial tournament time control, not a running clock");
  expect(displayedClock({...initial,noOfficialMoves:false},"white")).toEqual({status:"unavailable"});
  expect(displayedClock({...initial,ply:1},"white")).toEqual({status:"unavailable"});
  expect(displayedClock({...initial,snapshotStale:true},"white")).toEqual({status:"unavailable"});
  expect(displayedClock({...initial,providerClock:sidecar},"white")).toEqual({seconds:298.5,status:"reported"});
  expect(displayedClock({...initial,samples:{white:{seconds:299,reportedAtPly:0}}},"white")).toEqual({seconds:299,status:"reported"});
 });
 it("distinguishes color emphasis from ticking and terminal or historical position",()=>{
  const reported={seconds:290,status:"reported" as const},recorded={seconds:290,status:"recorded" as const};
  expect(clockEmphasis(base,"black",reported)).toBe("live-turn");
  expect(clockEmphasis(base,"white",reported)).toBe("neutral");
  expect(clockEmphasis({...base,noOfficialMoves:true},"black",reported)).toBe("neutral");
  expect(clockEmphasis({...base,following:false,latest:false},"black",recorded)).toBe("viewed-turn");
  expect(clockEmphasis({...base,following:false,live:false},"black",recorded)).toBe("neutral");
  expect(clockEmphasis({...base,snapshotStale:true},"black",reported)).toBe("neutral");
  expect(clockEmphasis(base,"black",{seconds:290,status:"stale"})).toBe("neutral");
  expect(clockAnnouncement("black",reported,"live-turn")).toContain("to move at latest reported position");
 });
 it("does not call a malformed or already started PGN an empty scheduled game",()=>{
  const raw='[White "A"]\n[Black "B"]\n[Result "*"]\n[TimeControl "900+10"]\n\n';
  expect(parseViewerGame(raw+"*").noOfficialMoves).toBe(true);
  expect(parseViewerGame(raw+"1. e4 *").noOfficialMoves).toBe(false);
  expect(parseViewerGame(raw+"1. e5 *").noOfficialMoves).toBe(false);
  expect(parseViewerGame(raw+"*").metadata.gameClockControl).toEqual({state:"known",value:{initial:900,increment:10}});
 });
 it("uses explicit move tags with precise provenance and rejects malformed times",()=>{
   const raw='[Event "clock fixture"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n[TimeControl "300+0"]\n\n1. e4 {[%clk 0:04:58.5]} e5 {[%clk 04:55]} 2. Nf3 *';
   const game=parseViewerGame(raw,false)!;
   expect(game.initial.clockSamples).toEqual({});
   expect(game.mainline[0].data.clockSamples).toEqual({white:{seconds:298.5,reportedAtPly:1}});
   expect(game.mainline[1].data.clockSamples).toMatchObject({black:{seconds:295,reportedAtPly:2}});
   expect(game.mainline[2].data.clockSamples?.white?.reportedAtPly).toBe(1);
   expect(parseViewerComments(["[%clk 0:60:20]"]).clock).toBeUndefined();
   expect(parseViewerComments(["[%clk 00:99]"]).clock).toBeUndefined();
   expect(parseViewerComments(["[%clk 90:00]"]).clock).toBe(5400);
 });
 it("clearly describes each color and no clock shortcut conflicts with SAN/UCI",()=>{
   expect(clockText({status:"unavailable"})).toBe("—");expect(clockText({seconds:0,status:"reported"})).toBe("00:00");
   expect(clockAnnouncement("white",{seconds:62,status:"recorded"})).toBe("White clock 1 minute, 2 seconds, recorded at viewed position");
   expect(clockAnnouncement("black",{status:"analysis"})).toContain("not applicable");
   expect(Object.keys(CLOCK_SHORTCUTS).every(k=>!/^[a-zA-Z0-9+#=\-]$/.test(k))).toBe(true);
 });
 it("uses only verified original game/round source links",()=>{
  const lichess={provider:"lichess" as const,source:"https://lichess.org/api/broadcast/round/test1234.pgn",roundId:"test1234"};
  const link="https://lichess.org/broadcast/fixture/round/test1234/game0001";
  expect(originalBroadcastSource(lichess,link)).toEqual({name:"Lichess",href:link});
  expect(originalBroadcastSource(lichess,"https://evil.example/broadcast/fixture/test1234/game0001")).toBeUndefined();
  expect(originalBroadcastSource(lichess,link.replace("test1234","test4321"))).toBeUndefined();
  const chesscom={provider:"chess.com" as const,source:"https://www.chess.com/events/verified/1",roundId:"chesscom:verified:1"};
  expect(originalBroadcastSource(chesscom,undefined)).toEqual({name:"Chess.com",href:chesscom.source});
  expect(originalBroadcastSource({...chesscom,source:"https://www.chess.com/events/other/1"},undefined)).toBeUndefined();
 });
 it("clock sidecars bind to exact stable provider game id without changing official PGN",async()=>{
   const pgn='[Event "clock"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n[NVChessGameId "chesscom:123"]\n\n1. e4 *\n';
   const bytes=new TextEncoder().encode(pgn);
   const a=await normalizeRoundPgn("chesscom:synthetic-room:1",bytes,observed);
   const b=await normalizeRoundPgn("chesscom:synthetic-room:1",bytes,observed,{"chesscom:123":sidecar});
   expect(a.games[0].id).toBe(b.games[0].id);expect(a.games[0].pgn).toBe(b.games[0].pgn);expect(b.games[0].clock).toEqual(sidecar);
   expect(a.revision).not.toBe(b.revision);
   const wrong=await normalizeRoundPgn("chesscom:synthetic-room:1",bytes,observed,{"chesscom:123":{...sidecar,providerGameId:"chesscom:456"}});
   expect(wrong.games[0].clock).toBeUndefined();
 });
});
