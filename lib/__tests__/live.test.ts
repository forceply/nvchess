import { expect, describe, it } from "@jest/globals";
import {
  fetchChesscomRawEvents,
  fetchChesscomTournament,
  fetchChesscomBroadcasts,
  fetchChesscomRoundPgn,
} from "../chesscom";

describe("live chesscom api", () => {
  it("fetches live events from searchv2", async () => {
    const events = await fetchChesscomRawEvents("live");
    expect(Array.isArray(events)).toBe(true);
    console.log("Live events count:", events.length);
    if (events.length > 0) {
      console.log("Sample event slug:", events[0].event?.slug);
      console.log("Sample event name:", events[0].event?.name);
    }
  }, 10000);

  it("fetches broadcast list", async () => {
    const broadcasts = await fetchChesscomBroadcasts("live");
    expect(Array.isArray(broadcasts)).toBe(true);
    console.log("Mapped live broadcasts count:", broadcasts.length);
    if (broadcasts.length > 0) {
      console.log("Sample broadcast:", broadcasts[0].tour.name, broadcasts[0].tour.id);
    }
  }, 10000);

  it("hydrates tournament room and its rounds", async () => {
    const tour = await fetchChesscomTournament("chesscom:2026-us-chess-championships-open");
    expect(tour).not.toBeNull();
    expect(tour?.tour.name).toContain("Open");
    expect(tour?.rounds.length).toBeGreaterThan(0);
    console.log("Hydrated rounds count:", tour?.rounds.length);
    for (const r of tour?.rounds || []) {
      const dStr = r.startsAt ? new Date(r.startsAt).toISOString() : "none";
      console.log(`[LIVE TEST] Round ${r.slug}: startsAt=${dStr}, ongoing=${r.ongoing}, finished=${r.finished}`);
    }
  }, 10000);

  it("fetches round games PGN", async () => {
    const pgn = await fetchChesscomRoundPgn("2026-us-chess-championships-open", "01");
    expect(pgn.length).toBeGreaterThan(0);
    expect(pgn).toContain("[Event");
    expect(pgn).toContain("[White");
    expect(pgn).toContain("[Black");
    console.log("Round 1 PGN length:", pgn.length);
    const firstGame = pgn.split("\n\n\n")[0] || pgn.split("\n\n")[0];
    console.log("First game snippet:", firstGame.slice(0, 300));
  }, 15000);

  it("fetches finished/past tournaments", async () => {
    const pastEvents = await fetchChesscomRawEvents("past");
    expect(Array.isArray(pastEvents)).toBe(true);
    expect(pastEvents.length).toBeGreaterThan(0);
    console.log("Past tournaments count:", pastEvents.length);
    console.log("Sample past tournament:", pastEvents[0].event?.name, pastEvents[0].event?.slug);
  }, 10000);
});
