
async function verifyLiveMoves() {
  const url = "http://localhost:3000/api/broadcasts/stream/chesscom%3A2026-us-chess-championships-open%3A03";
  console.log(`[VERIFY] Connecting to live stream at ${url}...`);

  const startTime = Date.now();
  const elapsed = () => ((Date.now() - startTime) / 1000).toFixed(1) + "s";

  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
  });

  if (!res.ok || !res.body) {
    throw new Error(`Failed to connect to stream: ${res.status} ${res.statusText}`);
  }

  console.log(`[VERIFY] [${elapsed()}] Connected successfully (HTTP 200). Reading initial data...`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();

  // Track state of each board: Map<boardNumber, { white, black, moves: string[], lastPgn: string }>
  const boards = new Map();
  let liveMovesObserved = 0;
  const targetMoves = 4;
  const minDurationSeconds = 60;

  function parseChunk(text) {
    const rawGames = text.split(/(?:\r?\n){3,}/).map(s => s.trim()).filter(Boolean);
    const updates = [];

    for (const g of rawGames) {
      if (!g.startsWith("[")) continue;
      const boardMatch = g.match(/\[Board\s+"([^"]+)"\]/i);
      const whiteMatch = g.match(/\[White\s+"([^"]+)"\]/i);
      const blackMatch = g.match(/\[Black\s+"([^"]+)"\]/i);

      const boardNum = boardMatch ? boardMatch[1] : "unknown";
      const white = whiteMatch ? whiteMatch[1] : "White";
      const black = blackMatch ? blackMatch[1] : "Black";

      // Extract moves from body
      const parts = g.split(/\r?\n\r?\n/);
      const movetext = parts.length > 1 ? parts.slice(1).join(" ") : "";

      updates.push({ boardNum, white, black, movetext, fullPgn: g });
    }
    return updates;
  }

  // Read loop
  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      console.log(`[VERIFY] [${elapsed()}] Stream closed by server.`);
      break;
    }

    const chunkText = decoder.decode(value, { stream: true });
    if (!chunkText.trim()) continue;

    const gameUpdates = parseChunk(chunkText);

    for (const update of gameUpdates) {
      const prev = boards.get(update.boardNum);

      if (!prev) {
        // Initial setup for this board
        boards.set(update.boardNum, {
          white: update.white,
          black: update.black,
          movetext: update.movetext,
        });
        console.log(`[VERIFY] [${elapsed()}] Board ${update.boardNum}: ${update.white} vs ${update.black} loaded (moves text length: ${update.movetext.length})`);
      } else {
        // Check if movetext changed
        if (prev.movetext !== update.movetext) {
          liveMovesObserved++;
          console.log(`\n======================================================`);
          console.log(`🎯 [VERIFY] LIVE MOVE #${liveMovesObserved} ARRIVED at ${elapsed()}!`);
          console.log(`   Board: ${update.boardNum} (${update.white} vs ${update.black})`);
          console.log(`   Previous tail: ${prev.movetext.slice(-80)}`);
          console.log(`   New tail:      ${update.movetext.slice(-120)}`);
          console.log(`======================================================\n`);

          boards.set(update.boardNum, {
            white: update.white,
            black: update.black,
            movetext: update.movetext,
          });

          const elapsedSec = (Date.now() - startTime) / 1000;
          if (liveMovesObserved >= targetMoves && elapsedSec >= minDurationSeconds) {
            console.log(`\n🎉 [VERIFY] SUCCESS! Observed ${liveMovesObserved} live moves in real time!`);
            console.log(`   Stream duration: ${elapsed()}`);
            console.log(`   Socket remained active across multiple 25s heartbeat intervals without dropping.`);
            reader.cancel();
            process.exit(0);
          } else if (liveMovesObserved >= targetMoves) {
            console.log(`   [Target moves reached (${liveMovesObserved}/${targetMoves}), continuing to listen until ${minDurationSeconds}s to verify prolonged heartbeat stability...]`);
          }
        }
      }
    }
  }

  if (liveMovesObserved < targetMoves) {
    console.error(`[VERIFY] Stream ended early: only saw ${liveMovesObserved}/${targetMoves} live moves.`);
    process.exit(1);
  }
}

verifyLiveMoves().catch((err) => {
  console.error("[VERIFY] Error:", err);
  process.exit(1);
});
