import { describe, expect, it } from "@jest/globals";
import { deriveBroadcastStatus, deriveClientStatus, getBroadcastWindow } from "../../utils/broadcastStatus";

const utc = (date: string) => new Date(date).getTime();

describe("broadcast status for multi-day events", () => {
  const today = utc("2026-11-05T18:00:00Z");
  const seniors = {
    tour: {
      startsAt: utc("2026-11-03T13:00:00Z"),
      endsAt: utc("2026-11-14T18:00:00Z"),
    },
    rounds: [
      { startsAt: utc("2026-11-03T13:00:00Z"), endsAt: utc("2026-11-03T19:00:00Z"), finished: true },
      { startsAt: utc("2026-11-04T13:00:00Z"), endsAt: utc("2026-11-04T19:00:00Z"), finished: true },
    ],
  };

  it("keeps the World Senior Championship live between finished rounds", () => {
    expect(deriveClientStatus(seniors, today)).toBe("live");
    expect(getBroadcastWindow(seniors).endsAt).toBe(seniors.tour.endsAt);
  });

  it("overrides a stale database status while the event's dates are active", () => {
    expect(deriveClientStatus({ ...seniors, status: "finished" as const }, today)).toBe("live");
  });

  it("uses future round schedules when the overall end date is absent", () => {
    const payload = {
      tour: { startsAt: utc("2026-11-03T13:00:00Z") },
      rounds: [
        { startsAt: utc("2026-11-04T13:00:00Z"), endsAt: utc("2026-11-04T18:00:00Z"), finished: true },
        { startsAt: utc("2026-11-06T13:00:00Z") },
      ],
    };
    expect(deriveClientStatus(payload, today)).toBe("live");
  });

  it("supports future date schedules even with incomplete rounds", () => {
    const payload = {
      tour: { startsAt: utc("2026-11-03T13:00:00Z"), dates: [utc("2026-11-04T13:00:00Z"), utc("2026-11-06T13:00:00Z")] },
      rounds: [{ startsAt: utc("2026-11-04T13:00:00Z"), finished: true }],
    };
    expect(deriveClientStatus(payload, today)).toBe("live");
  });

  it("keeps future events upcoming and completed events finished", () => {
    expect(deriveClientStatus(seniors, utc("2026-11-02T12:00:00Z"))).toBe("upcoming");
    expect(deriveClientStatus(seniors, utc("2026-11-15T12:00:00Z"))).toBe("finished");
  });

  it("respects active round windows even without an event end date", () => {
    const payload = {
      tour: { startsAt: utc("2026-11-05T13:00:00Z") },
      rounds: [{ startsAt: utc("2026-11-05T13:00:00Z"), endsAt: utc("2026-11-05T20:00:00Z") }],
    };
    expect(deriveClientStatus(payload, today)).toBe("live");
  });
  it("reads Lichess tour.dates (not only tour.endsAt) to keep seniors live", () => {
    const payload = {
      tour: { dates: [utc("2026-11-03T13:00:00Z"), utc("2026-11-14T19:00:00Z")] },
      rounds: [{ startsAt: utc("2026-11-03T13:00:00Z"), finishedAt: utc("2026-11-03T20:00:00Z"), finished: true }],
    };
    expect(deriveClientStatus(payload, today)).toBe("live");
    expect(getBroadcastWindow(payload).endsAt).toBe(payload.tour.dates[1]);
    expect(deriveClientStatus(payload, utc("2026-11-15T13:00:00Z"))).toBe("finished");
  });

  it("does not keep an event live when every known round is completed", () => {
    const payload = {
      tour: { startsAt: utc("2026-10-02T13:00:00Z") },
      rounds: [{ startsAt: utc("2026-10-02T13:00:00Z"), finishedAt: utc("2026-10-02T20:00:00Z"), finished: true }],
    };
    expect(deriveClientStatus(payload, today)).toBe("finished");
  });

  it("expires stale ongoing flags when the final scheduled round has passed", () => {
    const startsAt = utc("2026-11-03T13:00:00Z");
    const lastRound = utc("2026-11-04T13:00:00Z");
    const payload = {
      tour: { dates: [startsAt, lastRound] },
      rounds: [{ startsAt: lastRound, ongoing: true }],
      status: "live" as const,
    };
    expect(deriveBroadcastStatus(payload, today)).toEqual({
      status: "finished", startsAt, endsAt: lastRound,
    });
    expect(deriveClientStatus(payload, lastRound + 3_600_000)).toBe("live");
  });

  it("uses the reported finish time despite an old ongoing flag", () => {
    const startsAt = today - 10_000;
    const finishedAt = today - 1_000;
    expect(deriveBroadcastStatus({
      tour: { dates: [startsAt] },
      rounds: [{ startsAt, finishedAt, ongoing: true }],
    }, today)).toEqual({ status: "finished", startsAt, endsAt: finishedAt });
  });

});
