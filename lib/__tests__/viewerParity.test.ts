import { describe, expect, test, jest } from "@jest/globals";
import { Chess } from "gigachess/chessjs";
import {
  parseViewerGame,
  parseViewerComments,
  getParentPath,
  getPathAtMainlinePly,
  getNextPath,
  canStepTo,
} from "../viewer/pgnParser";
import {
  buildBoardDescription,
  buildNavSquares,
  formatClock,
  formatMoveAnnouncement,
  formatPlayerAriaLabel,
} from "../viewer/nvAnnouncer";
import { createStepwiseScroll, startEventRepeater } from "../viewer/gestures";

describe("GigaChess PGN parser parity", () => {
  test("single move pgn", () => {
    const game = parseViewerGame("e4");
    const first = game.mainline[0].data;
    expect(first.ply).toBe(1);
    expect(first.uci).toBe("e2e4");
    expect(first.san).toBe("e4");
    expect(first.from).toBe("e2");
    expect(first.to).toBe("e4");
  });

  test("stops cleanly on illegal move", () => {
    const game = parseViewerGame("e4 Nh1");
    expect(game.mainline.length).toBe(1);
  });

  test("couple moves pgn", () => {
    const game = parseViewerGame("e4 Nf6");
    const second = game.mainline[1].data;
    expect(second.ply).toBe(2);
    expect(second.uci).toBe("g8f6");
    expect(second.san).toBe("Nf6");
    expect(second.from).toBe("g8");
  });

  test("longer mainline with castling and promotion", () => {
    const game = parseViewerGame(
      "1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5 6. Ndb5 d6 7. Bg5 a6 8. Na3 b5 9. Nd5 Be7 10. Bxf6 Bxf6 11. c3 O-O 12. Nc2 Bg5 13. a4 bxa4 14. b3 axb3 15. Nd4 b2 16. Nxc6 bxa1=Q"
    );
    const last = game.mainline[game.mainline.length - 1].data;
    expect(last.ply).toBe(32);
    expect(last.uci).toBe("b2a1q");
    expect(last.san).toBe("bxa1=Q");
    expect(last.promotion).toBe("q");
  });

  test("initial position fullmove number from standard and custom FEN", () => {
    expect(parseViewerGame("").initial.fullmoves).toBe(1);
    expect(parseViewerGame("1. e4 c5 2. Nf3").initial.fullmoves).toBe(1);
    expect(
      parseViewerGame(
        '[FEN "rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq - 1 2"]'
      ).initial.fullmoves
    ).toBe(2);
  });

  test("normalizes Chess.com [%clk MM:SS] without leaking clock text into comments", () => {
    const parsed = parseViewerComments(["[%clk 54:50] Strong move!"]);
    expect(parsed.clock).toBe(54 * 60 + 50);
    expect(parsed.texts).toEqual(["Strong move!"]);

    const parsedH = parseViewerComments(["[%clk 1:30:58]"]);
    expect(parsedH.clock).toBe(3600 + 30 * 60 + 58);
    expect(parsedH.texts).toEqual([]);
  });

  test("step navigation helpers (first, prev, next, last)", () => {
    const game = parseViewerGame("1. e4 e5 2. Nf3 Nc6");
    expect(canStepTo(game, "", "prev")).toBe(false);
    expect(canStepTo(game, "", "next")).toBe(true);

    const p1 = getNextPath(game, "");
    const p2 = getNextPath(game, p1);
    const last = getPathAtMainlinePly(game, "last");
    expect(game.nodeByPath.get(p1)?.data.san).toBe("e4");
    expect(game.nodeByPath.get(p2)?.data.san).toBe("e5");
    expect(game.nodeByPath.get(last)?.data.san).toBe("Nc6");
    expect(getParentPath(p2)).toBe(p1);
    expect(getParentPath(p1)).toBe("");
    expect(canStepTo(game, last, "next")).toBe(false);
    expect(canStepTo(game, last, "prev")).toBe(true);
  });
});

describe("NVChess screen-reader announcement & DOM parity", () => {
  test("short mode move announcements (white, black, castling, result, initial)", () => {
    expect(
      formatMoveAnnouncement({ ply: 0, color: "w", san: "", uci: "" })
    ).toBe("Initial position");

    expect(
      formatMoveAnnouncement({ ply: 1, color: "w", san: "e4", uci: "e2e4" })
    ).toBe("1. e4");

    expect(
      formatMoveAnnouncement({ ply: 2, color: "b", san: "e5", uci: "e7e5" })
    ).toBe("e5");

    expect(
      formatMoveAnnouncement({ ply: 9, color: "w", san: "O-O", uci: "e1g1" })
    ).toBe("5. 0-0");

    expect(
      formatMoveAnnouncement({
        ply: 10,
        color: "b",
        san: "O-O-O",
        uci: "e8c8",
        lastMove: true,
        gameResult: "1/2-1/2",
      })
    ).toBe("0-0-0 1/2-1/2");
  });

  test("verbose/analyze mode move announcements with phonetic files and comments", () => {
    const text = formatMoveAnnouncement({
      ply: 3,
      color: "w",
      san: "Nf3",
      uci: "g1f3",
      comments: ["Developing knight"],
      config: { comments: true },
    });
    expect(text).toBe("2. White Knight from Gustav 1 to Felix 3  Developing knight");
  });

  test("board description orders pieces k, q, r, b, n, p", () => {
    const desc = buildBoardDescription(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    );
    expect(desc.white[0]).toBe("King at e1");
    expect(desc.white[1]).toBe("Queen at d1");
    expect(desc.white[2]).toBe("Rook at a1");
    expect(desc.white[3]).toBe("Rook at h1");
    expect(desc.black[0]).toBe("King at e8");
    expect(desc.black[1]).toBe("Queen at d8");
  });

  test("nav squares respect white and black board orientations", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const whiteNav = buildNavSquares(fen, "white");
    expect(whiteNav).toHaveLength(64);
    expect(whiteNav[0]).toEqual({ id: "a8", text: "Black Rook at a8" });
    expect(whiteNav[63]).toEqual({ id: "h1", text: "White Rook at h1" });

    const blackNav = buildNavSquares(fen, "black");
    expect(blackNav).toHaveLength(64);
    expect(blackNav[0]).toEqual({ id: "h1", text: "White Rook at h1" });
    expect(blackNav[63]).toEqual({ id: "a8", text: "Black Rook at a8" });
  });

  test("player aria-label and clock formatting match legacy contract", () => {
    expect(
      formatPlayerAriaLabel("white", {
        title: "GM",
        name: "Caruana, Fabiano",
        rating: 2784,
        team: "USA",
      })
    ).toBe("white player: GM, Caruana, Fabiano, 2784, USA");

    expect(formatPlayerAriaLabel("black", { name: "Aronian, Levon" })).toBe(
      "black player: Aronian, Levon"
    );

    expect(formatClock(5458)).toBe("1:30:58");
    expect(formatClock(3290)).toBe("54:50");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(undefined)).toBe("-");
  });
});

describe("Gestures & Stockfish GigaChess PV-to-SAN parity", () => {
  test("stepwiseScroll triggers once cumulative delta reaches threshold", () => {
    const triggers: boolean[] = [];
    const handler = createStepwiseScroll((_e, shouldScroll) => {
      triggers.push(shouldScroll);
    });
    handler({ deltaY: 2, deltaMode: 0 } as WheelEvent);
    handler({ deltaY: 2, deltaMode: 0 } as WheelEvent);
    handler({ deltaY: 1, deltaMode: 0 } as WheelEvent);
    expect(triggers).toEqual([false, true, false]);
  });

  test("eventRepeater invokes immediately and repeats until stopped", () => {
    jest.useFakeTimers();
    const fn = jest.fn();
    const stop = startEventRepeater(fn, "touchstart");
    expect(fn).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(2);
    stop();
    jest.advanceTimersByTime(2000);
    expect(fn).toHaveBeenCalledTimes(2);
    jest.useRealTimers();
  });

  test("GigaChess Chess converts Stockfish UCI PV to numbered SAN identically", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    const chess = new Chess(fen);
    expect(chess.turn()).toBe("b");
    const pv = ["c7c5", "g1f3", "d7d6"];
    const sanParts: string[] = [];
    for (const move of pv) {
      const from = move.substring(0, 2);
      const to = move.substring(2, 4);
      const promotion = move.length > 4 ? move.substring(4, 5) : undefined;
      const turnBefore = chess.turn();
      const moveNumber = chess.moveNumber();
      const moveObj = chess.move({ from, to, promotion });
      if (moveObj) {
        if (turnBefore === "w") {
          sanParts.push(`${moveNumber}. ${moveObj.san}`);
        } else if (sanParts.length === 0) {
          sanParts.push(`${moveNumber}... ${moveObj.san}`);
        } else {
          sanParts.push(moveObj.san);
        }
      }
    }
    expect(sanParts.join(" ")).toBe("1... c5 2. Nf3 d6");
  });
});
