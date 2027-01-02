import { describe, expect, it, jest } from "@jest/globals";
import {
  isQualifyingCurrentChesscomEvent,
  mergeChesscomLiveResults,
  fetchChesscomRawEvents,
  fetchChesscomCatalogue,
  fetchChesscomTournament,
  mapRoomToStoredBroadcast,
  schedulesCache,
} from "../chesscom";

const jsonResponse = (value: unknown) =>
  new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json" },
  });

const ev = (overrides: Record<string, unknown>) => ({
  event: {
    id: 1,
    slug: "sample-event",
    name: "Sample Event",
    startAt: "2026-12-28T14:15:00+00:00",
    endAt: "2027-01-05T20:00:00+00:00",
    playerCount: 100,
    ...overrides,
  },
});

describe("Chess.com live/past discovery", () => {
  it("filters spam playerCount=0 and multi-year current entries while keeping real events", () => {
    expect(
      isQualifyingCurrentChesscomEvent(
        ev({
          id: 101,
          slug: "2026-hastings-international-chess-congress",
          name: "Hastings International Chess Congress 2026",
          playerCount: 251,
          startAt: "2026-12-28T14:15:00+00:00",
          endAt: "2027-01-05T20:00:00+00:00",
        }).event
      )
    ).toBe(true);

    // Legitimate season-long championships (e.g. ~397 days) stay admitted
    expect(
      isQualifyingCurrentChesscomEvent(
        ev({
          id: 102,
          slug: "2027-fide-freestyle-chess-world-championship",
          name: "2027 FIDE Freestyle Chess World Championship",
          playerCount: 279,
          startAt: "2026-11-29T11:00:00+00:00",
          endAt: "2027-12-31T17:55:00+00:00",
        }).event
      )
    ).toBe(true);

    // Optional counts may be absent or encoded as a decimal string.
    for(const playerCount of [undefined,null,"251"])expect(isQualifyingCurrentChesscomEvent(ev({playerCount}).event)).toBe(true);
    const clock=jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-31T12:22:00Z"));
    try{expect(isQualifyingCurrentChesscomEvent(ev({playerCount:undefined,endAt:undefined}).event)).toBe(true);}
    finally{clock.mockRestore();}
    // Explicit zero/spam or malformed windows are excluded.
    for (const bad of [
      { slug: "10-minute-rapid", playerCount: 0, startAt: "2025-01-01T08:00:00+00:00", endAt: "2125-01-02T07:59:00+00:00" },
      { slug: "kietdeptrai777", playerCount: 0, startAt: "2025-12-30T08:00:00+00:00", endAt: "2042-12-07T14:02:00+00:00" },
      { slug: "explicit-zero-string", playerCount: "0" },
      { slug: "i-am-doing-stuff", playerCount: 2, startAt: "2026-01-26T00:00:00+00:00", endAt: "2028-11-30T00:00:00+00:00" },
      { slug: "invalid-dates", playerCount: 10, startAt: "not-a-date", endAt: "2027-01-05T20:00:00+00:00" },
      { slug: "inverted-dates", playerCount: 10, startAt: "2027-02-01T00:00:00+00:00", endAt: "2027-01-01T00:00:00+00:00" },
    ]) {
      expect(isQualifyingCurrentChesscomEvent(ev(bad).event)).toBe(false);
    }
  });

  it("merges home and current with home priority, retaining concluded featured events", () => {
    const home = [
      ev({ id: 21085, slug: "2026-3-0-thursday", name: "3 0 Thursday 2026", playerCount: 21266, startAt: "2026-01-01T08:00:00+00:00", endAt: "2026-12-31T23:59:00+00:00" }),
      ev({ id: 32601, slug: "2026-fide-world-blitz-championships", name: "2026 FIDE World Blitz Championships", playerCount: undefined, startAt: "2026-12-29T11:02:00+00:00", endAt: "2026-12-30T18:15:00+00:00" }),
    ];
    const current = [
      ev({ id: 21085, slug: "2026-3-0-thursday", name: "Duplicate Thursday", playerCount: 21266, startAt: "2026-01-01T08:00:00+00:00", endAt: "2026-12-31T23:59:00+00:00" }),
      ev({ id: 33001, slug: "2026-hastings-international-chess-congress", name: "Hastings International Chess Congress 2026", playerCount: 251 }),
      ev({ id: 33002, slug: "10-minute-rapid", name: "10 minute rapid", playerCount: 0, startAt: "2025-01-01T08:00:00+00:00", endAt: "2125-01-02T07:59:00+00:00" }),
    ];
    const merged = mergeChesscomLiveResults(home, current);
    expect(merged.map((x) => [x.event.slug, x.event.name])).toEqual([
      ["2026-3-0-thursday", "3 0 Thursday 2026"],
      ["2026-fide-world-blitz-championships", "2026 FIDE World Blitz Championships"],
      ["2026-hastings-international-chess-congress", "Hastings International Chess Congress 2026"],
    ]);
    const art="https://images.chesscomfiles.com/uploads/v1/event_index/fixture.320x180o.png";
    const exactIdentity=mergeChesscomLiveResults([home[0]],[
      {event:{...current[0].event,mainV2ImageUrl:art}}]);
    expect(exactIdentity[0].event.name).toBe(home[0].event.name);
    expect(exactIdentity[0].event.mainV2ImageUrl).toBe(art);
    const conflicting=mergeChesscomLiveResults([home[0]],[{event:{...current[0].event,id:999,mainV2ImageUrl:art}}]);
    expect(conflicting[0].event).not.toHaveProperty("mainV2ImageUrl");
  });

  it("requests current + home for live and sortBy endDate for past", async () => {
    const bodies: Record<string, any>[] = [];
    const fetchMock = jest.spyOn(globalThis, "fetch").mockImplementation(async (_url, options) => {
      const body = JSON.parse(String(options?.body));
      bodies.push(body);
      if (body.home) {
        return jsonResponse({
          results: [
            ev({ id: 32601, slug: "2026-fide-world-blitz-championships", name: "2026 FIDE World Blitz Championships", startAt: "2026-12-29T11:02:00+00:00", endAt: "2026-12-30T18:15:00+00:00" }),
          ],
        });
      }
      if (body.timeFilter === "current") {
        return jsonResponse({
          results: [
            ev({ id: 33001, slug: "2026-hastings-international-chess-congress", name: "Hastings International Chess Congress 2026", playerCount: 251 }),
            ev({ id: 33002, slug: "kietdeptrai777", name: "Kietdeptrai777", playerCount: 0, startAt: "2025-12-30T08:00:00+00:00", endAt: "2042-12-07T14:02:00+00:00" }),
          ],
        });
      }
      return jsonResponse({
        results: [
          ev({ id: 35032, slug: "36th-annual-north-american-open", name: "36th Annual North American Open 2026", startAt: "2026-12-26T16:00:00+00:00", endAt: "2026-12-31T00:00:00+00:00" }),
        ],
      });
    });
    try {
      const live = await fetchChesscomRawEvents("live");
      expect(live.map((x) => x.event.slug)).toEqual([
        "2026-fide-world-blitz-championships",
        "2026-hastings-international-chess-congress",
      ]);
      const past = await fetchChesscomRawEvents("past");
      expect(past.map((x) => x.event.slug)).toEqual(["36th-annual-north-american-open"]);
      expect(bodies).toEqual([
        { home: true },
        { timeFilter: "current", size: 50 },
        { timeFilter: "past", sortBy: "endDate", size: 20 },
      ]);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("bounds index expansions per bucket and keeps partial coverage when home fails", async () => {
    const now = Date.parse("2026-12-31T12:22:00Z");
    const clock = jest.spyOn(Date, "now").mockReturnValue(now);
    let indexCalls = 0;
    const manyIndexes = Array.from({ length: 15 }, (_, i) =>
      ev({
        id: 500 + i,
        slug: `idx-${i}`,
        name: `Index ${i}`,
        playerCount: 50 + i,
        roomIds: `${1000 + i * 2}|${1001 + i * 2}`,
      })
    );
    const fetchMock = jest.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      if (String(url).includes("/index/")) {
        indexCalls++;
        const slug = String(url).split("/index/")[1];
        const idx = Number(slug.replace("idx-", ""));
        return jsonResponse({
          index: { id:500+idx,slug,name: `Index ${idx}` },
          rooms: [
            { id: 1000 + idx * 2, slug: `${slug}-open`, name: "Open", startAt: "2026-12-28T14:15:00+00:00", endAt: "2027-01-05T20:00:00+00:00" },
            { id: 1001 + idx * 2, slug: `${slug}-women`, name: "Women", startAt: "2026-12-28T14:15:00+00:00", endAt: "2027-01-05T20:00:00+00:00" },
          ],
        });
      }
      const body = JSON.parse(String(options?.body));
      if (body.home) return new Response("", { status: 429 });
      if (body.timeFilter === "current") return jsonResponse({ results: manyIndexes });
      return jsonResponse({ results: [] });
    });
    try {
      const cat = await fetchChesscomCatalogue("live", true);
      expect(indexCalls).toBe(12);
      expect(cat.coverage).toBe("partial");
      expect(cat.ingestionComplete).toBe(false);
      // 12 expanded indexes (24 rooms) + 3 unexpanded fallback parents = 27 items
      expect(cat.items.length).toBe(27);
      expect(cat.items.some((x) => x.tour.id === "chesscom:idx-0-open" && x.status === "live")).toBe(true);
      expect(cat.items.some((x) => x.tour.id === "chesscom:idx-14" && x.status === "live")).toBe(true);
    } finally {
      fetchMock.mockRestore();
      clock.mockRestore();
    }
  });

  it("admits a Hastings-shaped index, preserving genuine zero-count upcoming rooms and verified parent art",async()=>{
    const now=Date.parse("2026-12-31T12:45:00Z");
    const clock=jest.spyOn(Date,"now").mockReturnValue(now);
    const art="https://images.chesscomfiles.com/uploads/v1/event_index/fixture.320x180o.png";
    const fixture=ev({id:400,slug:"hastings-shaped-fixture",name:"Synthetic Congress",playerCount:251,roomIds:"401|402",mainV2ImageUrl:art});
    const fetchMock=jest.spyOn(globalThis,"fetch").mockImplementation(async(url,options)=>{
      if(String(url).includes("/index/"))return jsonResponse({index:{id:400,slug:"hastings-shaped-fixture",name:"Synthetic Congress"},rooms:[
        {id:401,slug:"hastings-shaped-masters",name:"Masters",playerCount:"144",startAt:"2026-12-28T14:15:00Z",endAt:"2027-01-05T15:30:00Z",eventType:"swiss"},
        {id:402,slug:"hastings-shaped-upcoming",name:"Weekend Open",playerCount:0,startAt:"2027-01-01T14:15:00Z",endAt:"2027-01-03T15:30:00Z"},
      ]});
      const body=JSON.parse(String(options?.body));
      return jsonResponse({results:body.timeFilter==="current"?[fixture]:[]});
    });
    try{
      const cat=await fetchChesscomCatalogue("live",true);
      expect(cat.coverage).toBe("fresh");
      expect(cat.ingestionComplete).toBe(true);
      const masters=cat.items.find(x=>x.tour.id==="chesscom:hastings-shaped-masters");
      const upcoming=cat.items.find(x=>x.tour.id==="chesscom:hastings-shaped-upcoming");
      expect(masters).toMatchObject({status:"live",tour:{image:art,info:{playerCount:144,format:"Swiss"}}});
      expect(upcoming).toMatchObject({status:"upcoming",tour:{image:art}});
      expect(upcoming?.tour.info?.playerCount).toBeUndefined();
      expect(cat.observations.map(x=>x.identity.numericId)).toEqual([401,402]);
    }finally{fetchMock.mockRestore();clock.mockRestore();}
  });

  it("retains valid sparse-current events but marks malformed/conflicting source observations partial",async()=>{
    const clock=jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-31T12:45:00Z"));
    const fetchMock=jest.spyOn(globalThis,"fetch").mockImplementation(async(_url,options)=>{
      const body=JSON.parse(String(options?.body));
      if(body.home)return jsonResponse({results:[ev({id:700,slug:"conflicting-source",name:"Featured event"})]});
      return jsonResponse({results:[
        ev({id:701,slug:"conflicting-source",name:"Conflicting current event"}),
        ev({id:702,slug:"sparse-valid-current",name:"Sparse valid event",playerCount:undefined}),
        ev({id:703,slug:"malformed-current",name:"Malformed",startAt:"not a date"}),
        ev({id:704,slug:"explicit-empty-current",playerCount:0}),
      ]});
    });
    try{
      const cat=await fetchChesscomCatalogue("live",true);
      expect(cat.coverage).toBe("partial");
      expect(cat.ingestionComplete).toBe(false);
      expect(cat.coverageByStatus).toEqual({live:"partial",upcoming:"partial",finished:"partial"});
      expect(cat.items.find(x=>x.tour.id==="chesscom:conflicting-source")?.tour.name).toBe("Featured event");
      expect(cat.items.some(x=>x.tour.id==="chesscom:sparse-valid-current")).toBe(true);
      expect(cat.items.some(x=>x.tour.id==="chesscom:malformed-current"||x.tour.id==="chesscom:explicit-empty-current")).toBe(false);
      expect(cat.observations.map(x=>x.identity.numericId)).toEqual([702]);
    }finally{fetchMock.mockRestore();clock.mockRestore();}
  });

  it("honors the shared deadline and never durably promotes unexpanded parent fallback",async()=>{
    let now=Date.parse("2026-12-31T12:45:00Z");
    const clock=jest.spyOn(Date,"now").mockImplementation(()=>now);
    let indexCalls=0;
    const fetchMock=jest.spyOn(globalThis,"fetch").mockImplementation(async(url,options)=>{
      if(String(url).includes("/index/")){indexCalls++;return jsonResponse({rooms:[]});}
      const body=JSON.parse(String(options?.body));
      if(body.home)return jsonResponse({results:[]});
      now+=15001;
      return jsonResponse({results:[ev({id:800,slug:"deadline-index",roomIds:"801|802"})]});
    });
    try{
      const cat=await fetchChesscomCatalogue("live",true);
      expect(indexCalls).toBe(0);
      expect(cat.coverage).toBe("partial");
      expect(cat.ingestionComplete).toBe(false);
      expect(cat.items.some(x=>x.tour.id==="chesscom:deadline-index")).toBe(true);
      expect(cat.observations.some(x=>x.item.tour.id==="chesscom:deadline-index")).toBe(false);
    }finally{fetchMock.mockRestore();clock.mockRestore();}
  });

  it("does not send an unrelated second live search for an already observed no-schedule room",async()=>{
    const clock=jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-31T12:45:00Z"));
    const room={id:900,slug:"observed-no-schedules",name:"Known room",startAt:"2026-12-28T14:15:00Z",endAt:"2027-01-05T20:00:00Z"};
    let searches=0,rooms=0;
    const fetchMock=jest.spyOn(globalThis,"fetch").mockImplementation(async(url,options)=>{
      if(String(url).includes("/room/")){rooms++;return jsonResponse({room,rounds:[],games:[]});}
      searches++;
      const body=JSON.parse(String(options?.body));
      return jsonResponse({results:body.timeFilter==="current"?[ev(room)]:[]});
    });
    try{
      await fetchChesscomCatalogue("live",true);
      expect(await fetchChesscomTournament(room.slug)).toMatchObject({tour:{id:"chesscom:"+room.slug}});
      expect(searches).toBe(2);
      expect(rooms).toBe(1);
      // An earlier negative room observation cannot mask later parent detail.
      schedulesCache.set("schedule-parent",[{name:"Round 1",localTimezoneStartAt:"2026-12-31T17:00:00Z"}]);
      schedulesCache.set("schedule-child",[]);
      const mapped=mapRoomToStoredBroadcast({...room,indexSlug:"schedule-parent",slug:"schedule-child"},[{id:5,slug:"1",name:"Round 1"}]);
      expect(mapped.rounds[0].startsAt).toBe(Date.parse("2026-12-31T17:00:00Z"));
    }finally{fetchMock.mockRestore();clock.mockRestore();schedulesCache.delete("schedule-parent");schedulesCache.delete("schedule-child");}
  });


  it("keeps curated home when current fails, then returns only stale observations if both slices fail",async()=>{
    const clock=jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-31T12:45:00Z"));
    let bothFail=false;
    const fetchMock=jest.spyOn(globalThis,"fetch").mockImplementation(async(_url,options)=>{
      const body=JSON.parse(String(options?.body));
      if(bothFail||!body.home)return new Response("",{status:503});
      return jsonResponse({results:[ev({id:990,slug:"home-survives-current-failure",name:"Featured survivor"})]});
    });
    try{
      const cat=await fetchChesscomCatalogue("live",true);
      expect(cat.coverage).toBe("partial");
      expect(cat.ingestionComplete).toBe(false);
      expect(cat.items.some(x=>x.tour.id==="chesscom:home-survives-current-failure")).toBe(true);
      expect(cat.observations.map(x=>x.identity.numericId)).toEqual([990]);
      bothFail=true;
      const stale=await fetchChesscomCatalogue("live",true);
      expect(stale.coverage).toBe("stale");
      expect(stale.ingestionComplete).toBe(false);
      expect(stale.observations).toEqual([]);
      expect(stale.items).toEqual(cat.items);
    }finally{fetchMock.mockRestore();clock.mockRestore();}
  });


  it("avoids duplicate parent fallbacks across reordered capped observations with verified children",async()=>{
    const clock=jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-31T12:45:00Z"));
    let reverse=false;
    const parents=Array.from({length:14},(_,i)=>ev({id:1200+i,slug:"reordered-index-"+i,roomIds:`${1300+i*2}|${1301+i*2}`}));
    const fetchMock=jest.spyOn(globalThis,"fetch").mockImplementation(async(url,options)=>{
      if(String(url).includes("/index/")){
        const slug=String(url).split("/index/")[1],i=Number(slug.replace("reordered-index-",""));
        const endAt=i===1?"2026-12-30T20:00:00Z":"2027-01-05T20:00:00Z";
        return jsonResponse({index:{id:1200+i,slug,name:"Synthetic index "+i},rooms:[
          {id:1300+i*2,slug:slug+"-open",name:"Open",startAt:"2026-12-28T14:15:00Z",endAt},
          {id:1301+i*2,slug:slug+"-women",name:"Women",startAt:"2026-12-28T14:15:00Z",endAt},
        ]});
      }
      const body=JSON.parse(String(options?.body));
      return jsonResponse({results:body.timeFilter==="current"?(reverse?[...parents].reverse():parents):[]});
    });
    try{
      const first=await fetchChesscomCatalogue("live",true);
      expect(first.coverage).toBe("partial");
      expect(first.items.some(x=>x.tour.id==="chesscom:reordered-index-12")).toBe(true);
      expect(first.items.some(x=>x.tour.id==="chesscom:reordered-index-0-open")).toBe(true);
      reverse=true;
      const second=await fetchChesscomCatalogue("live",true);
      expect(second.coverage).toBe("partial");
      const ids=second.items.map(x=>x.tour.id);
      expect(ids).not.toContain("chesscom:reordered-index-0");
      expect(ids).not.toContain("chesscom:reordered-index-12");
      expect(ids).not.toContain("chesscom:reordered-index-13");
      expect(ids).toContain("chesscom:reordered-index-1"); // prior children are finished, not a duplicate live listing
      expect(ids).toEqual(expect.arrayContaining(["chesscom:reordered-index-0-open","chesscom:reordered-index-0-women","chesscom:reordered-index-12-open","chesscom:reordered-index-12-women"]));
      expect(second.observations.some(x=>x.item.tour.id==="chesscom:reordered-index-0-open")).toBe(false);
      expect(second.observations.some(x=>x.item.tour.id==="chesscom:reordered-index-12-open")).toBe(true);
    }finally{fetchMock.mockRestore();clock.mockRestore();}
  });

});
