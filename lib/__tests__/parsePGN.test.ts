import { describe, it, expect } from "@jest/globals";
import { splitPGN, updatePGN, getGameIdentifier, getResult } from "../../utils/parsePGN";

describe("parsePGN multi-game streaming and updates", () => {
  const roundPgn = `[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Mishra, Abhimanyu"]
[Black "Caruana, Fabiano"]
[Result "*"]
[Board "1"]

1. d4 {[%clk 1:30:59]} d5 {[%clk 1:30:55]} 2. c4 *

[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Liang, Awonder"]
[Black "So, Wesley"]
[Result "*"]
[Board "2"]

1. e4 {[%clk 1:30:00]} e5 {[%clk 1:30:00]} *`;

  it("splits multi-game PGN cleanly into individual games", () => {
    const games = splitPGN(roundPgn);
    expect(games.length).toBe(2);
    expect(getGameIdentifier(games[0])).toBe("b1:mishra, abhimanyu_vs_caruana, fabiano");
    expect(getGameIdentifier(games[1])).toBe("b2:liang, awonder_vs_so, wesley");
    expect(getResult(games[0])).toBe("*");
  });

  it("updates games in-place without disturbing board ordering or dropping other boards", () => {
    const initialGames = splitPGN(roundPgn);

    // Patch for Board 2 arrives
    const patchBoard2 = `[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Liang, Awonder"]
[Black "So, Wesley"]
[Result "*"]
[Board "2"]

1. e4 {[%clk 1:30:00]} e5 {[%clk 1:30:00]} 2. Nf3 {[%clk 1:29:40]} *`;

    const afterBoard2 = updatePGN(initialGames, patchBoard2);
    expect(afterBoard2.length).toBe(2);
    // Board 0 is untouched
    expect(afterBoard2[0]).toBe(initialGames[0]);
    // Board 1 (Board "2") is updated in-place at index 1
    expect(afterBoard2[1]).toContain("2. Nf3");
    expect(getGameIdentifier(afterBoard2[1])).toBe("b2:liang, awonder_vs_so, wesley");

    // Patch for Board 1 arrives
    const patchBoard1 = `[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Mishra, Abhimanyu"]
[Black "Caruana, Fabiano"]
[Result "*"]
[Board "1"]

1. d4 {[%clk 1:30:59]} d5 {[%clk 1:30:55]} 2. c4 e6 3. Nc3 *`;

    const afterBoard1 = updatePGN(afterBoard2, patchBoard1);
    expect(afterBoard1.length).toBe(2);
    // Board 0 is updated in-place at index 0
    expect(afterBoard1[0]).toContain("3. Nc3");
    // Board 1 remains preserved at index 1
    expect(afterBoard1[1]).toContain("2. Nf3");
  });

  it("refuses to downgrade ongoing games when truncated or stale stream patches arrive", () => {
    const fullGame = `[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Robson, Ray"]
[Black "Woodward, Andy"]
[Result "*"]
[Board "4"]

1. e4 c5 2. Nf3 d6 35. Bf2 Kg7 36. h4 {[%clk 0:00:32]} Qg4+ {[%clk 0:13:21]} 37. Kh2 {[%clk 0:00:59]} Nxd4 38. Qg2 Qh5 41. Bxb6 Ng3+ 42. Kg1 Nxf1 *`;

    const truncatedPatch = `[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Robson, Ray"]
[Black "Woodward, Andy"]
[Result "*"]
[Board "4"]

1. e4 c5 2. Nf3 d6 35. Bf2 Kg7 36. h4 {[%clk 0:00:32]} Qg4+`;

    const initial = [fullGame];
    const afterTruncated = updatePGN(initial, truncatedPatch);

    // The game must NOT be truncated back to move 36
    expect(afterTruncated.length).toBe(1);
    expect(afterTruncated[0]).toContain("42. Kg1");
    expect(afterTruncated[0]).toContain("Nxf1");

    // When a valid move forward arrives (e.g. 43. Kxf1), it updates normally
    const advancedPatch = `[Event "U.S. Chess Championships 2026 - Open"]
[Round "Round 03"]
[White "Robson, Ray"]
[Black "Woodward, Andy"]
[Result "*"]
[Board "4"]

1. e4 c5 2. Nf3 d6 35. Bf2 Kg7 36. h4 {[%clk 0:00:32]} Qg4+ {[%clk 0:13:21]} 37. Kh2 {[%clk 0:00:59]} Nxd4 38. Qg2 Qh5 41. Bxb6 Ng3+ 42. Kg1 Nxf1 43. Kxf1 *`;

    const afterAdvance = updatePGN(afterTruncated, advancedPatch);
    expect(afterAdvance[0]).toContain("43. Kxf1");
  });
});
