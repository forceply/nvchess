import {describe,expect,it,jest} from "@jest/globals";
import {
  chesscomTournamentMetadata,mergeTournamentMetadata,providerArtwork,
  tournamentExternalLink,tournamentPresentation,
} from "../broadcast/tournament-metadata";
import {mapRoomToStoredBroadcast} from "../chesscom";

const image="https://image.lichess.org/display?fmt=webp&h=400&op=thumbnail&path=fixture-image.webp&w=800&sig=fixture";
const chessImage="https://images.chesscomfiles.com/uploads/v1/event_index/fixture.320x180o.png";
const first=Date.UTC(2026,11,29,22),last=Date.UTC(2026,11,30,22);
const event={tour:{id:"fixture1",name:"Synthetic event",url:"https://lichess.org/broadcast/synthetic/fixture1",
  image,dates:[first,last],info:{location:"Tallinn, Estonia",format:"9-round Swiss",tc:"90 min + 30 sec / move",timeZone:"Europe/Tallinn",
    players:"Player One, Player Two",roundCount:9,website:"https://tournament.example.org/",standings:"https://tournament.example.org/standings",regulations:"https://tournament.example.org/rules"}},
  rounds:[{id:"rnd12345"}],status:"finished" as const};

describe("provider tournament presentation",()=>{
  it("uses venue, schedule, actual time control and source links without guessing",()=>{
    const result=tournamentPresentation(event);
    expect(result).toMatchObject({provider:"Lichess",artwork:image,location:"Tallinn, Estonia",rounds:9,
      featuredPlayers:"Player One, Player Two",dateZone:"Europe/Tallinn"});
    expect(result.facts).toEqual(expect.arrayContaining([
      {label:"Location",value:"Tallinn, Estonia"},
      {label:"Format",value:"9-round Swiss"},
      {label:"Time control",value:"90 min + 30 sec / move"},
    ]));
    expect(result.dates).toMatch(/Dec 30.*31, 2026/);
    expect(result.links.map(x=>x.label)).toEqual(["Tournament website","Official standings","Regulations","Broadcast on Lichess"]);
  });
  it("suppresses only an identical round count already present in the format",()=>{
    const same=tournamentPresentation(event);
    expect(same.rounds).toBe(9);
    expect(same.displayRounds).toBeUndefined();
    expect(same.facts.some(f=>f.label==="Rounds")).toBe(false);
    for (const format of ["11-round Swiss","Swiss","9-round qualifying and 4-round final"]) {
      const distinct=tournamentPresentation({...event,tour:{...event.tour,info:{...event.tour.info,format}}});
      expect(distinct.displayRounds).toBe(9);
      expect(distinct.facts).toContainEqual({label:"Rounds",value:"9"});
    }
  });
  it("does not fabricate archive metadata or count missing rounds",()=>{
    const metadata=tournamentPresentation({tour:{id:"chesscom:empty",name:"Empty"},status:"finished"});
    expect(metadata).toMatchObject({provider:"Chess.com",facts:[],links:[]});
    expect(metadata.artwork).toBeUndefined();
    expect(metadata.rounds).toBeUndefined();
  });
  it("prefers provider schedule dates rather than a derived archive ordering timestamp",()=>{
    const metadata=tournamentPresentation({...event,tour:{...event.tour,dates:[first],endsAt:last}});
    expect(metadata.dates).toBe("Dec 30, 2026");
  });
  it("omits invalid URLs and arbitrary artwork hosts, admits only known paths",()=>{
    for (const bad of ["http://image.lichess.org/display?path=fixture.webp","https://image.lichess.org.invalid/display",
      "https://image.lichess.org/display?fmt=svg&op=thumbnail&path=fixture.svg","https://image.lichess.org:81/display?op=thumbnail&path=fixture.webp",
      "https://image.lichess.org/display?op=thumbnail&path=fixture.webp&tracking=123","https://image.lichess.org/display?op=thumbnail&path=../fixture.webp",
      "https://username:pw@image.lichess.org/display?op=thumbnail&path=fixture.webp","javascript:alert(1)",chessImage])
      expect(providerArtwork("Lichess",bad)).toBeUndefined();
    expect(providerArtwork("Lichess",image.replace("image.lichess.org","image.lichess1.org"))).toBeDefined();
    expect(providerArtwork("Chess.com",chessImage)).toBe(chessImage);
    expect(providerArtwork("Chess.com",chessImage+"?tracking=1")).toBeUndefined();
    expect(providerArtwork("Chess.com","https://images.chesscomfiles.com/uploads/v1/player/a.png")).toBeUndefined();
    for(const bad of ["http://dummy.url","https://dummy.url","https://127.0.0.1/foo","https://localhost","https://test.local","https://example.com","https://foo.com/a https://bar.com/b","javascript:alert(1)"])
      expect(tournamentExternalLink(bad)).toBeUndefined();
  });
  it("only derives known enum labels, and never mistakes a placeholder for an official site",()=>{
    const metadata=chesscomTournamentMetadata({eventType:"knockout",timeControl:"180+2",playerCount:24,roundCount:4,officialUrl:"http://dummy.url",
      chessResultsUrls:["https://chess-results.com/tnr123.aspx"]},{mainV2ImageUrl:chessImage});
    expect(metadata).toEqual({image:chessImage,info:{format:"Knockout",tc:"180+2",playerCount:24,roundCount:4}});
    const displayOnly=chesscomTournamentMetadata({officialUrl:"https://chess-results.com/tnr123.aspx"});
    expect(displayOnly.info).toEqual({officialWebsite:"https://chess-results.com/tnr123.aspx"});
    expect(displayOnly.info).not.toHaveProperty("website");
    const mapped=mapRoomToStoredBroadcast({id:123,slug:"synthetic-room",name:"Synthetic room",eventType:"swiss",
      startAt:"2026-12-28T15:00:00Z",endAt:"2026-12-29T15:00:00Z",timeControl:"180+2",roundCount:4,
      chessResultsUrls:"https://chess-results.com/tnr123.aspx"},[],"Synthetic index",[],[],{mainV2ImageUrl:chessImage});
    expect(mapped.tour).toMatchObject({image:chessImage,info:{format:"Swiss",tc:"180+2",roundCount:4,standings:"https://chess-results.com/tnr123.aspx"}});
  });
  it("preserves verified optional fields across same-ID hydration without merging distinct events",()=>{
    const next={...event,tour:{id:"fixture1",name:"Hydrated name",info:{location:"Tartu, Estonia",format:undefined}},rounds:[{id:"newround"}]};
    const result=mergeTournamentMetadata(event,next);
    expect(result.tour).toMatchObject({name:"Hydrated name",image,info:{location:"Tartu, Estonia",format:"9-round Swiss"}});
    expect(result.rounds).toEqual([{id:"newround"}]);
    expect(mergeTournamentMetadata(event,{...next,tour:{...next.tour,id:"another"}}).tour).not.toHaveProperty("image");
  });
  it("does not duplicate official website and results links",()=>{
    const result=tournamentPresentation({...event,tour:{...event.tour,info:{website:"https://tournament.example.org/",standings:"https://tournament.example.org/"}}});
    expect(result.links.map(x=>x.label)).toEqual(["Tournament website","Broadcast on Lichess"]);
  });
});

jest.unstable_mockModule("server-only",()=>({}),{virtual:true});
const {withCanonicalTimeControl}=await import("../broadcast/time-control.server");
describe("server-only clock projection, no schema migration or browser parser",()=>{
 const room=(tc:string)=>({tour:{id:"chesscom:fixture",name:"Synthetic",info:{tc}},rounds:[],status:"finished" as const});
 for(const [raw,display] of [["180","3+0"],["180+2","3+2"],["900+10","15+10"],["150+2","2m 30s+2s"],["unknown clock","unknown clock"]]){
  it(`preserves raw "${raw}" while displaying "${display}"`,()=>{
   const old=room(raw),canonical=withCanonicalTimeControl(old);
   expect(old.tour.info).toEqual({tc:raw});
   expect(canonical.tour.info).toMatchObject({tc:raw});
   expect(tournamentPresentation(canonical).timeControl).toBe(display);
   expect(withCanonicalTimeControl(canonical)).toEqual(canonical);
  });
 }
 it("preserves conflicting alternate clock metadata without coercing either",()=>{const previous=room("180");const conflicting={...previous,tour:{...previous.tour,info:{tc:"180",tcAlternate:"300"}}};const canonical=withCanonicalTimeControl(conflicting);expect(canonical.tour.info).toMatchObject({tc:"180",tcAlternate:"300",timeControl:{state:"unknown"}});expect(mergeTournamentMetadata(conflicting,room("300")).tour.info).toEqual({tc:"300"});expect(chesscomTournamentMetadata({timeControls:"180"}).info).toEqual({tc:"180"});});
 it("normalizes only narrow Lichess human compact or explicit units without mutating raw metadata",()=>{
  expect(withCanonicalTimeControl(event).tour.info).toMatchObject({tc:"90 min + 30 sec / move",timeControl:{state:"value",value:{stages:[{initial_seconds:5400,increment_seconds:30,moves:null}]}}});
  for(const [tc,seconds,increment] of [["15+10",900,10],["3+2",180,2],[" 5 + 0 ",300,0]] as const){const numeric={...event,tour:{...event.tour,info:{tc}}};expect(withCanonicalTimeControl(numeric).tour.info).toMatchObject({tc,timeControl:{state:"value",value:{stages:[{initial_seconds:seconds,increment_seconds:increment,moves:null}]}}});expect(numeric.tour.info).toEqual({tc});}
  for(const tc of ["180","0+10","900+10","15+10, 3+2","15+10/40",'"15+10"',"15:10","3+2 and 5+0"]){const unknown={...event,tour:{...event.tour,info:{tc}}};expect(withCanonicalTimeControl(unknown)).toBe(unknown);}
  expect(tournamentPresentation(event).timeControl).toBe("90 min + 30 sec / move");
 });
 it("labels inferred observed schedule count as published rather than total",()=>{
  const observed={...event,tour:{...event.tour,info:{format:"Swiss"}},rounds:[{id:"a"},{id:"b"}]};
  expect(tournamentPresentation(observed).facts).toContainEqual({label:"Published rounds",value:"2"});
 });
});
