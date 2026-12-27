import { describe, expect, it } from "@jest/globals";
import { parseOfficialBroadcasts, mergeLichessTop } from "../directBroadcasts";

const start = Date.now() - 60_000;
const end = Date.now() + 86_400_000;
const tour = { id: "senior-50", name: "FIDE World Senior Chess Championships 2026 - Open 50+", dates: [start, end] };

describe("direct Lichess feeds", () => {
  it("parses NDJSON without any Neon dependency", () => {
    const items = parseOfficialBroadcasts(JSON.stringify({
      tour, rounds: [{ id: "round-1", startsAt: start, finished: true }],
    }) + "\n");
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("live");
  });

  it("adds top active tournaments and preserves all earlier rounds", () => {
    const official = parseOfficialBroadcasts(JSON.stringify({
      tour, rounds: [{ id: "round-1", startsAt: start }],
    }));
    const extra = { tour: { id: "women-65", name: "World Senior Women 65+", dates: [start, end] }, round: { id: "round-3" } };
    const merged = mergeLichessTop(official, {
      active: [{ tour, round: { id: "round-3" } }, extra],
    });
    expect(merged).toHaveLength(2);
    expect(merged[0].rounds.map((r) => r.id)).toEqual(["round-1", "round-3"]);
    expect(merged[1].status).toBe("live");
  });

  it("accepts one payload per ID when a broadcast appears in both parts of the feed", () => {
    const tournament = { id: "same-id", name: "Same Tournament", dates: [start] };
    const upcoming = { tour: tournament, rounds: [{ id: "round-1", startsAt: start, ongoing: true }] };
    const finished = { tour: tournament, rounds: [{ id: "round-1", startsAt: start, finished: true }] };
    const items = parseOfficialBroadcasts([upcoming, finished].map((item) => JSON.stringify(item)).join("\n"));
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("finished");
  });
});
