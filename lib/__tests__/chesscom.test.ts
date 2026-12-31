import { expect, describe, it, jest } from "@jest/globals";
import {
  formatPgnClock,
  movesToPgnMovetext,
  gameToPgn,
  deriveChesscomStatus,
  mapRoomToStoredBroadcast,
  ChesscomMove,
  ChesscomGame,
} from "../chesscom";

describe("chesscom integration", () => {
  describe("formatPgnClock", () => {
    it("formats milliseconds to HH:MM:SS", () => {
      expect(formatPgnClock(5458000)).toBe("1:30:58");
      expect(formatPgnClock(3600000)).toBe("1:00:00");
    });

    it("formats under an hour to H:MM:SS", () => {
      expect(formatPgnClock(1800000)).toBe("0:30:00");
      expect(formatPgnClock(45000)).toBe("0:00:45");
    });

    it("handles zero and invalid inputs gracefully", () => {
      expect(formatPgnClock(0)).toBe("0:00:00");
      expect(formatPgnClock(null)).toBe("");
      expect(formatPgnClock(undefined)).toBe("");
    });
  });

  describe("movesToPgnMovetext", () => {
    it("formats SAN notation with move numbers and clock comments", () => {
      const moves: ChesscomMove[] = [
        { ply: 0, cbn: "c2c4_c4", clock: 5458000 },
        { ply: 1, cbn: "e7e6_e6", clock: 5456000 },
        { ply: 2, cbn: "b1c3_Nc3", clock: 5460000 },
        { ply: 3, cbn: "d7d5_d5", clock: 5455000 },
      ];

      const text = movesToPgnMovetext(moves);
      expect(text).toBe(
        "1. c4 {[%clk 1:30:58]} e6 {[%clk 1:30:56]} 2. Nc3 {[%clk 1:31:00]} d5 {[%clk 1:30:55]}"
      );
    });

    it("handles out-of-order plies by sorting", () => {
      const moves: ChesscomMove[] = [
        { ply: 1, cbn: "e7e5_e5" },
        { ply: 0, cbn: "e2e4_e4" },
      ];
      expect(movesToPgnMovetext(moves)).toBe("1. e4 e5");
    });
  });

  describe("gameToPgn", () => {
    it("formats a complete PGN with headers and movetext", () => {
      const game: ChesscomGame = {
        id: 12345,
        slug: "Aronian_Levon-Caruana_Fabiano",
        white: { name: "Aronian, Levon", title: "GM" },
        black: { name: "Caruana, Fabiano", title: "GM" },
        whiteElo: 2738,
        blackElo: 2798,
        result: "1/2-1/2",
        board: 1,
        startAt: "2026-10-09T17:00:00.000Z",
      };

      const moves: ChesscomMove[] = [
        { ply: 0, cbn: "c2c4_c4", clock: 5400000 },
        { ply: 1, cbn: "e7e6_e6", clock: 5390000 },
      ];

      const pgn = gameToPgn(game, moves, "2026 U.S. Chess Championship", "1");

      expect(pgn).toContain('[Event "2026 U.S. Chess Championship"]');
      expect(pgn).toContain('[White "Aronian, Levon"]');
      expect(pgn).toContain('[Black "Caruana, Fabiano"]');
      expect(pgn).toContain('[Result "1/2-1/2"]');
      expect(pgn).toContain('[WhiteElo "2738"]');
      expect(pgn).toContain('[BlackElo "2798"]');
      expect(pgn).toContain('[WhiteTitle "GM"]');
      expect(pgn).toContain('[BlackTitle "GM"]');
      expect(pgn).toContain('[Board "1"]');
      expect(pgn).toContain("1. c4 {[%clk 1:30:00]} e6 {[%clk 1:29:50]} 1/2-1/2");
    });

    it("handles games with no moves yet (upcoming rounds)", () => {
      const game: ChesscomGame = {
        id: 999,
        slug: "So_Wesley-Robson_Ray",
        white: { name: "So, Wesley" },
        black: { name: "Robson, Ray" },
        result: "*",
      };

      const pgn = gameToPgn(game, [], "Upcoming Event", "4");
      expect(pgn).toContain('[White "So, Wesley"]');
      expect(pgn).toContain('[Result "*"]');
      expect(pgn.endsWith("*")).toBe(true);
    });
  });

  describe("deriveChesscomStatus", () => {
    it("identifies upcoming tournaments", () => {
      const futureStart = new Date(Date.now() + 10000000).toISOString();
      expect(deriveChesscomStatus(futureStart, null)).toBe("upcoming");
    });

    it("identifies finished tournaments", () => {
      const pastStart = new Date(Date.now() - 20000000).toISOString();
      const pastEnd = new Date(Date.now() - 10000000).toISOString();
      expect(deriveChesscomStatus(pastStart, pastEnd)).toBe("finished");
    });

    it("identifies ongoing/live tournaments", () => {
      const pastStart = new Date(Date.now() - 5000000).toISOString();
      const futureEnd = new Date(Date.now() + 5000000).toISOString();
      expect(deriveChesscomStatus(pastStart, futureEnd)).toBe("live");
    });
  });

  describe("completed room detail with unused knockout schedule",()=>{
    it("does not reopen a concluded event for an unplayed placeholder round",()=>{
      const now=Date.parse("2026-12-31T00:48:00Z");
      const clock=jest.spyOn(Date,"now").mockReturnValue(now);
      try{
        const room={id:1,slug:"synthetic-ended",name:"Synthetic ended knockout",startAt:"2026-12-30T00:00:00Z",endAt:"2026-12-30T23:55:00Z"};
        const rounds=[{id:1,slug:"01",name:"Played",startAt:"2026-12-30T15:00:00Z",finished:true,ongoing:false},{id:2,slug:"02",name:"Unused",startAt:"2026-12-30T16:00:00Z",finished:false,ongoing:false}];
        const played=[{id:1,slug:"played",roundId:1,result:"1-0",startAt:"2026-12-30T15:00:00Z"}];
        const ended=mapRoomToStoredBroadcast(room,rounds,undefined,played);
        expect(ended.status).toBe("finished");
        expect(ended.rounds[1].finished).toBe(false);
        expect(ended.rounds[1].ongoing).toBe(false);
        // Before the explicit event end, completed and remaining rounds
        // still keep a multi-round tournament live.
        const active=mapRoomToStoredBroadcast({...room,endAt:"2026-12-31T12:00:00Z"},rounds,undefined,played);
        expect(active.status).toBe("live");
        const noGameData=mapRoomToStoredBroadcast(room,rounds);
        expect(noGameData.status).toBe("finished");
        expect(noGameData.rounds.every(r=>!r.ongoing)).toBe(true);
        // A genuinely started unresolved game is distinct from an unused
        // placeholder and is not marked finished merely by the clock.
        const started=[...played,{id:2,slug:"started",roundId:2,result:"*",startAt:"2026-12-30T16:00:00Z"}];
        const unresolved=mapRoomToStoredBroadcast(room,rounds,undefined,started);
        expect(unresolved.status).toBe("live");expect(unresolved.rounds[1].finished).toBe(false);
      }finally{clock.mockRestore();}
    });
  });
  describe("mapRoomToStoredBroadcast", () => {
    it("maps room data to StoredBroadcast structure", () => {
      const room = {
        id: 30670,
        slug: "2026-us-chess-championships-open",
        name: "Open",
        startAt: "2026-10-07T14:00:00.000Z",
        endAt: "2026-10-23T23:00:00.000Z",
      };

      const rounds = [
        { id: 101, slug: "01", name: "Round 1", startAt: "2026-10-09T17:00:00Z" },
        { id: 102, slug: "02", name: "Round 2", startAt: "2026-10-10T17:00:00Z" },
      ];

      const clock=jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-10-15T12:00:00Z"));
      const mapped = mapRoomToStoredBroadcast(room, rounds, "U.S. Chess Championships 2026");
      clock.mockRestore();

      expect(mapped.tour.id).toBe("chesscom:2026-us-chess-championships-open");
      expect(mapped.tour.name).toBe("U.S. Chess Championships 2026 - Open");
      expect(mapped.rounds.length).toBe(2);
      expect(mapped.rounds[0].id).toBe("chesscom:2026-us-chess-championships-open:01");
      expect(mapped.rounds[0].name).toBe("Round 1");
      expect(mapped.status).toBe("live");
    });

    it("marks completed rounds as finished and ongoing=false", () => {
      const room = {
        id: 1,
        slug: "test-event",
        name: "Test Event",
        startAt: "2026-10-01T12:00:00Z",
      };
      const rounds = [
        { id: 10, slug: "01", name: "Round 1", startAt: "2026-10-01T14:00:00Z" },
      ];
      const games: ChesscomGame[] = [
        {
          id: 100,
          roundId: 10,
          slug: "game-1",
          result: "1-0",
          startAt: "2026-10-01T14:05:00Z",
        },
        {
          id: 101,
          roundId: 10,
          slug: "game-2",
          result: "1/2-1/2",
          startAt: "2026-10-01T14:06:00Z",
        },
      ];

      const mapped = mapRoomToStoredBroadcast(room, rounds, undefined, games);
      expect(mapped.rounds[0].finished).toBe(true);
      expect(mapped.rounds[0].ongoing).toBe(false);
      // startsAt should use actual game start time
      expect(mapped.rounds[0].startsAt).toBe(new Date("2026-10-01T14:05:00Z").getTime());
    });

    it("does NOT mark round as LIVE when only pairings appeared (no moves or game startAt)", () => {
      const room = {
        id: 1,
        slug: "test-event",
        name: "Test Event",
        startAt: "2026-10-01T12:00:00Z",
      };
      const rounds = [
        // Round 1 finished
        { id: 10, slug: "01", name: "Round 1", startAt: "2026-10-01T14:00:00Z" },
        // Round 2 pairings appeared, but not started
        { id: 20, slug: "02", name: "Round 2", startAt: "2026-10-02T14:00:00Z" },
      ];
      const games: ChesscomGame[] = [
        { id: 100, roundId: 10, slug: "g1", result: "1-0", startAt: "2026-10-01T14:05:00Z" },
        // Pairings for round 2 exist with result '*', but no startAt and no FEN moves
        { id: 200, roundId: 20, slug: "g2", result: "*" },
        { id: 201, roundId: 20, slug: "g3", result: "*" },
      ];

      const mapped = mapRoomToStoredBroadcast(room, rounds, undefined, games);
      expect(mapped.rounds[0].finished).toBe(true);
      expect(mapped.rounds[0].ongoing).toBe(false);

      // Round 2 must NOT be marked live!
      expect(mapped.rounds[1].ongoing).toBe(false);
      expect(mapped.rounds[1].finished).toBe(false);
    });

    it("marks round as LIVE only when games actually started and current time > start time", () => {
      const pastTime = new Date(Date.now() - 30 * 60 * 1000).toISOString(); // 30m ago
      const room = {
        id: 1,
        slug: "test-event",
        name: "Test Event",
        startAt: pastTime,
      };
      const rounds = [
        { id: 10, slug: "01", name: "Round 1", startAt: pastTime },
      ];
      const games: ChesscomGame[] = [
        {
          id: 100,
          roundId: 10,
          slug: "g1",
          result: "*",
          startAt: pastTime,
          currentFEN: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2",
        },
      ];

      const mapped = mapRoomToStoredBroadcast(room, rounds, undefined, games);
      expect(mapped.rounds[0].ongoing).toBe(true);
      expect(mapped.rounds[0].finished).toBe(false);
    });

    it("corrects dummy row-creation timestamp to tournament typical round start time", () => {
      const room = {
        id: 1,
        slug: "test-championship",
        name: "Championship",
        startAt: "2026-10-07T14:00:00Z",
      };
      const rounds = [
        // Round 1 started at 17:10 UTC
        { id: 10, slug: "01", name: "Round 1", startAt: "2026-10-09T01:07:04.237Z" },
        // Round 2 dummy time was 02:41:02.681Z
        { id: 20, slug: "02", name: "Round 2", startAt: "2026-10-10T02:41:02.681Z" },
      ];
      const games: ChesscomGame[] = [
        { id: 100, roundId: 10, slug: "g1", result: "1-0", startAt: "2026-10-09T17:10:13.000Z" },
        { id: 200, roundId: 20, slug: "g2", result: "*" }, // pairings only
      ];

      const mapped = mapRoomToStoredBroadcast(room, rounds, undefined, games);
      expect(mapped.rounds[0].startsAt).toBe(new Date("2026-10-09T17:10:13.000Z").getTime());

      // Round 2 should have its time corrected to 17:00 UTC on 2026-10-10, NOT 02:41 UTC
      const r2Start = new Date(mapped.rounds[1].startsAt!);
      expect(r2Start.getUTCFullYear()).toBe(2026);
      expect(r2Start.getUTCMonth()).toBe(9); // Oct (0-based)
      expect(r2Start.getUTCDate()).toBe(10);
      expect(r2Start.getUTCHours()).toBe(17);
      expect(r2Start.getUTCMinutes()).toBe(0);
      expect(r2Start.getUTCSeconds()).toBe(0);
    });

    it("uses event schedules when provided", () => {
      const room = {
        id: 1,
        slug: "bundesliga",
        name: "Bundesliga",
      };
      const rounds = [
        { id: 10, slug: "01", name: "Round 1" },
        { id: 20, slug: "02", name: "Round 2" },
      ];
      const schedules = [
        { name: "Round 1", localTimezoneStartAt: "2026-10-09T16:00:00+02:00" },
        { name: "Round 2", localTimezoneStartAt: "2026-10-10T14:00:00+02:00" },
      ];

      const mapped = mapRoomToStoredBroadcast(room, rounds, undefined, [], schedules);
      expect(mapped.rounds[0].startsAt).toBe(new Date("2026-10-09T16:00:00+02:00").getTime());
      expect(mapped.rounds[1].startsAt).toBe(new Date("2026-10-10T14:00:00+02:00").getTime());
    });
  });
});
