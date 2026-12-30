import { expect, describe, it } from "@jest/globals";
import {
  normalizeTitle,
  extractSection,
  extractYear,
  titleSimilarity,
  areDatesClose,
  areBroadcastsDuplicate,
  deduplicateBroadcasts,
} from "../deduplicateBroadcasts";
import { StoredBroadcast } from "../broadcasts";

describe("deduplicateBroadcasts", () => {
  describe("extractSection", () => {
    it("identifies Women section correctly", () => {
      expect(extractSection("U.S. Women's Chess Championship 2026")).toBe("women");
      expect(extractSection("FIDE Women's World Championship")).toBe("women");
      expect(extractSection("Campeonato Femenino 2024")).toBe("women");
    });

    it("identifies Open section correctly", () => {
      expect(extractSection("45th Chess Olympiad Budapest 2024 - Open")).toBe("open");
      expect(extractSection("U.S. Chess Championships 2026 - Open")).toBe("open");
    });

    it("identifies Masters and Challengers sections", () => {
      expect(extractSection("Tata Steel Masters 2026")).toBe("masters");
      expect(extractSection("Tata Steel Challengers 2026")).toBe("challengers");
      expect(extractSection("Prague Chess Festival 2025 - Challengers")).toBe("challengers");
    });

    it("identifies Blitz and Rapid sections", () => {
      expect(extractSection("Saint Louis Rapid & Blitz 2026 - Rapid")).toBe("rapid");
      expect(extractSection("Saint Louis Rapid & Blitz 2026 - Blitz")).toBe("blitz");
    });

    it("returns default when no section is present", () => {
      expect(extractSection("Sinquefield Cup 2026")).toBe("default");
    });
  });

  describe("extractYear", () => {
    it("extracts 4-digit year from title", () => {
      expect(extractYear("Tata Steel Masters 2026")).toBe(2026);
      expect(extractYear("2024 FIDE Candidates Tournament")).toBe(2024);
    });

    it("falls back to timestamp if year is not in string", () => {
      const oct2026 = new Date("2026-10-11T00:00:00Z").getTime();
      expect(extractYear("U.S. Championship", oct2026)).toBe(2026);
    });
  });

  describe("normalizeTitle", () => {
    it("strips Roman numerals and ordinals", () => {
      expect(normalizeTitle("88th Tata Steel Chess 2026 - Masters")).toBe("tata steel");
      expect(normalizeTitle("45th FIDE Chess Olympiad Budapest 2024")).toBe("olympiad budapest");
      expect(normalizeTitle("VII Campeonato Sudamericano")).toBe("sudamericano");
    });

    it("normalizes abbreviations", () => {
      expect(normalizeTitle("U.S. Chess Championship 2026")).toBe("us");
      expect(normalizeTitle("US Chess Championship 2026")).toBe("us");
    });
  });

  describe("titleSimilarity", () => {
    it("matches identical and near-identical titles", () => {
      const score = titleSimilarity(
        "88th Tata Steel Chess 2026",
        "Tata Steel 2026"
      );
      expect(score).toBeGreaterThanOrEqual(0.75);
    });

    it("scores completely different tournaments low", () => {
      const score = titleSimilarity(
        "Sinquefield Cup 2026",
        "Tata Steel Masters 2026"
      );
      expect(score).toBeLessThan(0.3);
    });
  });

  describe("areDatesClose", () => {
    it("returns true for start dates within 48h", () => {
      const t1 = new Date("2026-10-10T12:00:00Z").getTime();
      const t2 = new Date("2026-10-11T08:00:00Z").getTime();
      expect(areDatesClose(t1, t2, 48)).toBe(true);
    });

    it("returns false for start dates separated by weeks", () => {
      const t1 = new Date("2026-08-10T12:00:00Z").getTime();
      const t2 = new Date("2026-10-11T08:00:00Z").getTime();
      expect(areDatesClose(t1, t2, 48)).toBe(false);
    });
  });

  describe("areBroadcastsDuplicate", () => {
    it("recognizes duplicates across Lichess and Chess.com titles", () => {
      const lichessTour: StoredBroadcast = {
        tour: { id: "tour1", name: "88th Tata Steel Chess 2026 - Masters" },
        rounds: [],
        status: "live",
        startsAt: new Date("2026-01-15T12:00:00Z").getTime(),
      };

      const chesscomTour: StoredBroadcast = {
        tour: { id: "chesscom:tata-steel-2026-masters", name: "Tata Steel Masters 2026" },
        rounds: [],
        status: "live",
        startsAt: new Date("2026-01-15T13:00:00Z").getTime(),
      };

      expect(areBroadcastsDuplicate(lichessTour, chesscomTour)).toBe(true);
    });

    it("does NOT duplicate Open vs Women sections", () => {
      const openTour: StoredBroadcast = {
        tour: { id: "tour1", name: "U.S. Chess Championships 2026 - Open" },
        rounds: [],
        status: "live",
        startsAt: new Date("2026-10-09T14:00:00Z").getTime(),
      };

      const womenTour: StoredBroadcast = {
        tour: { id: "chesscom:us-womens-2026", name: "U.S. Women's Chess Championship 2026" },
        rounds: [],
        status: "live",
        startsAt: new Date("2026-10-09T14:00:00Z").getTime(),
      };

      expect(areBroadcastsDuplicate(openTour, womenTour)).toBe(false);
    });

    it("does NOT duplicate Masters vs Challengers sections", () => {
      const masters: StoredBroadcast = {
        tour: { id: "m1", name: "Tata Steel Masters 2026" },
        rounds: [],
        status: "live",
        startsAt: new Date("2026-01-15T12:00:00Z").getTime(),
      };

      const challengers: StoredBroadcast = {
        tour: { id: "c1", name: "Tata Steel Challengers 2026" },
        rounds: [],
        status: "live",
        startsAt: new Date("2026-01-15T12:00:00Z").getTime(),
      };

      expect(areBroadcastsDuplicate(masters, challengers)).toBe(false);
    });

    it("does NOT duplicate tournaments from different years", () => {
      const tour2025: StoredBroadcast = {
        tour: { id: "t2025", name: "Sinquefield Cup 2025" },
        rounds: [],
        status: "finished",
        startsAt: new Date("2025-08-15T12:00:00Z").getTime(),
      };

      const tour2026: StoredBroadcast = {
        tour: { id: "t2026", name: "Sinquefield Cup 2026" },
        rounds: [],
        status: "upcoming",
        startsAt: new Date("2026-08-15T12:00:00Z").getTime(),
      };

      expect(areBroadcastsDuplicate(tour2025, tour2026)).toBe(false);
    });
  });

  describe("deduplicateBroadcasts integration", () => {
    it("retains distinct provider identities even when titles and dates suggest duplicates", () => {
      const lichessFeed: StoredBroadcast[] = [
        {
          tour: { id: "lich:tata", name: "Tata Steel Masters 2026" },
          rounds: [],
          status: "live",
          startsAt: new Date("2026-01-15T12:00:00Z").getTime(),
        },
      ];

      const chesscomFeed: StoredBroadcast[] = [
        // Duplicate of Lichess event
        {
          tour: { id: "chesscom:tata-masters-2026", name: "88th Tata Steel Chess 2026: Masters" },
          rounds: [],
          status: "live",
          startsAt: new Date("2026-01-15T12:00:00Z").getTime(),
        },
        // Exclusive to Chess.com (not on Lichess!)
        {
          tour: { id: "chesscom:us-championship-2026", name: "U.S. Chess Championships 2026 - Open" },
          rounds: [],
          status: "live",
          startsAt: new Date("2026-10-09T14:00:00Z").getTime(),
        },
      ];

      const merged = deduplicateBroadcasts(lichessFeed, chesscomFeed);

      // Similarity does not authorize discarding a distinct source.
      expect(merged.length).toBe(3);
      expect(merged[0].tour.id).toBe("lich:tata");
      expect(merged[1].tour.id).toBe("chesscom:tata-masters-2026");
      expect(merged[2].tour.id).toBe("chesscom:us-championship-2026");
    });

    it("does not false-positive match Magnus League against US Championship", () => {
      const magnus: StoredBroadcast = {
        tour: { id: "mVvWnt5H", name: "12th Magnus League Session 2" },
        rounds: [],
        status: "live",
        startsAt: Date.now(),
      };
      const usOpen: StoredBroadcast = {
        tour: { id: "chesscom:2026-us-chess-championships-open", name: "U.S. Chess Championships 2026 - Open" },
        rounds: [],
        status: "live",
        startsAt: Date.now(),
      };
      expect(areBroadcastsDuplicate(magnus, usOpen)).toBe(false);
    });
  });
});
