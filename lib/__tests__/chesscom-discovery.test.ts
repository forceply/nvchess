import { describe, expect, it, jest } from "@jest/globals";
import {
  isQualifyingCurrentChesscomEvent,
  mergeChesscomLiveResults,
  fetchChesscomRawEvents,
  fetchChesscomCatalogue,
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

    // Spam / empty / bogus-duration entries are excluded
    for (const bad of [
      { slug: "10-minute-rapid", playerCount: 0, startAt: "2025-01-01T08:00:00+00:00", endAt: "2125-01-02T07:59:00+00:00" },
      { slug: "kietdeptrai777", playerCount: 0, startAt: "2025-12-30T08:00:00+00:00", endAt: "2042-12-07T14:02:00+00:00" },
      { slug: "no-player-count", playerCount: undefined },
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
          index: { name: `Index ${idx}` },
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
});
