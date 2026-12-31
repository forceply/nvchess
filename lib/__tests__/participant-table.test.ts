import {participantColumns,identifyParticipants,type ParticipantView} from "../results/participant-table";
import type {Fact,Participant,Standing,ScoreText} from "plyresults";
const f=<T,>(value:T):Fact<T>=>({state:"value",value});
const sc=(raw:string):Fact<ScoreText>=>f({raw,decimal:{state:"value",value:{coefficient:raw,scale:0}}});
const p=(name:string,id?:string,rating?:string):Participant=>({kind:"player",name:f(name),provider_id:id?f(id):undefined,id_namespace:id?f("chess_results_start_number"):undefined,rating:rating!==undefined?f(rating):undefined});
const row=(participant:Participant,values:Fact<ScoreText>[]):Standing=>({participant,rank:f("1"),rank_shared:false,game_points:sc("0"),match_points:sc("9"),values});
const view=(rows:Standing[]):ParticipantView=>({kind:"standings",participant_kind:"player",columns:[{key:"typ",label:"Typ"},{key:"rtgi",label:"RtgI"},{key:"tb1",label:"TB1",meaning:f("Buchholz cut 1")},{key:"rtg",label:"Rtg"}],rows});
test("all-missing and unrated columns are hidden, meaningful zero and meaning are retained, individual match points excluded",()=>{
 const v=view([row(p("Alpha","1","2100"),[{state:"missing"},sc("0"),sc("0"),sc("2100")]),row(p("Beta","2","0"),[{state:"missing"},sc("0"),sc("3"),sc("0")])]);
 const cols=participantColumns(v);expect(cols.map(c=>c.key)).toEqual(["rank","name","rating","game_points","extra:2:tb1"]);
 expect(cols.find(c=>c.key==="rating")!.cell(v.rows[1]).text).toBe("Unrated");expect(cols.at(-1)!.cell(v.rows[0]).text).toBe("0");expect(cols.at(-1)!.meaning).toBe("Buchholz cut 1");
});
test("stable provider identities, exact fallback changes with facts, ambiguous duplicate refuses detail",()=>{
 const a=row(p("Same","1"),[]),b=row(p("Same","2"),[]),c=row(p("Same"),[sc("3")]),d=row(p("Same"),[sc("4")]);
 const keys=identifyParticipants(view([a,b,c,d])).map(r=>r.key);expect(new Set(keys).size).toBe(4);expect(identifyParticipants(view([d,a,c,b])).map(r=>r.key)).toEqual([keys[3],keys[0],keys[2],keys[1]]);
 expect(identifyParticipants(view([c,c])).map(r=>r.key)).toEqual([null,null]);
 expect(identifyParticipants(view([row(p("Same"),[sc("5")])]))[0].key).not.toBe(keys[2]);
});

import {detailHref,participantListHref,listPage} from "../results/participant-navigation";
test("detail return keeps origin, table, search and page and restores exact row focus",()=>{
 const start=new URLSearchParams("from=archive&view=standings&q=Alpha&page=4");
 const detail=detailHref("/live/event",start,"standings","id:source:12");
 const url=new URL(detail,"https://example.test");
 expect(url.searchParams.get("participant")).toBe("id:source:12");
 const parent=participantListHref(url.pathname,url.searchParams)!;
 expect(parent.label).toBe("Back to standings");
 const back=new URL(parent.href,"https://example.test");
 expect(back.searchParams.get("q")).toBe("Alpha");expect(back.searchParams.get("from")).toBe("archive");expect(back.searchParams.get("focus")).toBe("id:source:12");expect(listPage(back.searchParams.get("page"))).toBe(3);expect(back.searchParams.has("participant")).toBe(false);
 expect(participantListHref("/live/event",new URLSearchParams("view=schedule&participant=id"))).toBeUndefined();
});

test("an international rating identical to the canonical rating is not duplicated; source ID zero is absent",()=>{
 const v:ParticipantView={kind:"starting_list",participant_kind:"player",columns:[{key:"rtg",label:"RtgI"},{key:"extra1",label:"ID"}],rows:[{participant:p("A","1","2100"),values:[sc("2100"),sc("80")]},{participant:p("B","2","0"),values:[sc("0"),sc("0")]}]};
 const cols=participantColumns(v);expect(cols.map(c=>c.key)).toEqual(["rank","name","rating","extra:1:extra1"]);expect(cols.at(-1)!.cell(v.rows[1]).missing).toBe("Not reported");
});

test("scoped room IDs are identities, never starting numbers; missing rankings are hidden",()=>{
 const participant:Participant={...p("A","12345"),id_namespace:f("chess_com_player_id")};
 const starting:ParticipantView={kind:"starting_list",participant_kind:"player",columns:[],rows:[{participant,values:[]}]};
 expect(participantColumns(starting).map(c=>c.key)).toEqual(["name"]);
 expect(identifyParticipants(starting)[0].key).toBe("id:chess_com_player_id:12345");
 const standings:ParticipantView={kind:"standings",participant_kind:"player",columns:[],rows:[{...row(participant,[]),rank:undefined}]};
 expect(participantColumns(standings).some(c=>c.key==="rank")).toBe(false);
});
