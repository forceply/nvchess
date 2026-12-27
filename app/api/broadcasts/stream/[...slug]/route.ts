import {
  fetchChesscomRoom,
  fetchGameMovesViaSocket,
  gameToPgn,
  ChesscomGame,
  ChesscomMove,
} from "@/lib/chesscom";

export const runtime = "nodejs";

const CHESSBOMB_WSS_BASE =
  "wss://nxt.chessbomb.com/pubsub/public/?EIO=4&transport=websocket";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params;
  if (!slug || slug.length === 0) {
    return new Response("Round slug is required", { status: 400 });
  }

  const rawPath = slug.join("/");
  let roomSlug = "";
  let roundSlug = "";

  const clean = decodeURIComponent(rawPath).replace(/\.pgn$/, "");

  if (clean.includes(":")) {
    const parts = clean.split(":").filter(Boolean);
    if (parts[0] === "chesscom") {
      roomSlug = parts[1];
      roundSlug = parts[2];
    } else {
      roomSlug = parts[0];
      roundSlug = parts[1];
    }
  } else if (clean.includes("/")) {
    const parts = clean.split("/").filter(Boolean);
    if (parts[0] === "chesscom") {
      roomSlug = parts[1];
      roundSlug = parts[2];
    } else {
      roomSlug = parts[0];
      roundSlug = parts[1];
    }
  }

  if (!roomSlug || !roundSlug) {
    return new Response("Invalid round slug format", { status: 400 });
  }

  const encoder = new TextEncoder();
  let ws: WebSocket | null = null;
  let fallbackInterval: any = null;
  let httpKeepaliveInterval: any = null;
  let isClosed = false;
  let reconnectTimeout: any = null;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const cleanRoom = roomSlug.replace(/^chesscom:/, "");
        const cleanRound = roundSlug.replace(/^chesscom:/, "");

        const roomData = await fetchChesscomRoom(cleanRoom);
        if (!roomData?.room || !Array.isArray(roomData?.games)) {
          controller.close();
          return;
        }

        const targetRound = (roomData.rounds || []).find(
          (r: any) => String(r.slug) === cleanRound || String(r.id) === cleanRound
        );

        const roundId = targetRound?.id;
        const roundGames: ChesscomGame[] = roomData.games.filter((g: any) =>
          roundId ? g.roundId === roundId : String(g.roundSlug || "") === cleanRound
        );

        if (roundGames.length === 0) {
          controller.close();
          return;
        }

        // Deterministic sort by board / table
        roundGames.sort((a, b) => {
          const boardA = Number(a.board ?? a.table ?? 0);
          const boardB = Number(b.board ?? b.table ?? 0);
          if (boardA !== boardB) return boardA - boardB;
          return String(a.slug || "").localeCompare(String(b.slug || ""));
        });

        const eventName = roomData.room.indexName
          ? `${roomData.room.indexName} - ${roomData.room.name}`
          : roomData.room.name;
        const roundName = targetRound?.name || `Round ${cleanRound}`;

        // In-memory state tracking per game
        const gameMap = new Map<number, { game: ChesscomGame; moves: ChesscomMove[] }>();

        // 1. Initial moves fetch in parallel across games
        await Promise.all(
          roundGames.map(async (game) => {
            let moves: ChesscomMove[] = [];
            try {
              moves = await fetchGameMovesViaSocket(cleanRoom, cleanRound, game.slug, 3500);
            } catch {}
            gameMap.set(game.id, { game, moves });
          })
        );

        // Send full initial multi-game PGN chunk
        const initialBlocks = roundGames.map((g) => {
          const entry = gameMap.get(g.id);
          return gameToPgn(entry?.game || g, entry?.moves || [], eventName, roundName);
        });
        controller.enqueue(encoder.encode(initialBlocks.join("\n\n\n") + "\n\n\n"));

        // 2. Open persistent WebSocket with Engine.IO v4 Pong Keepalive & Auto-Reconnect
        const connectWs = () => {
          if (isClosed || request.signal.aborted) return;
          if (ws) {
            try {
              ws.close();
            } catch {}
          }

          const guestId = "guest-" + Math.random().toString(36).slice(2, 10);
          const wssUrl = `${CHESSBOMB_WSS_BASE}&userId=${guestId}`;
          const socket = new WebSocket(wssUrl);
          ws = socket;

          socket.onopen = () => {};

          socket.onmessage = async (event) => {
            const text = typeof event.data === "string" ? event.data : "";
            if (!text) return;

            // Engine.IO v4 Heartbeat: Server sends "2" (ping), Client MUST respond with "3" (pong)
            if (text === "2") {
              try {
                socket.send("3");
                console.log(`[stream WS] Heartbeat ping "2" -> sent pong "3" [${new Date().toLocaleTimeString()}]`);
              } catch {}
              return;
            }

            if (text.startsWith("0")) {
              // Engine.IO greeting -> join /public namespace
              try {
                socket.send("40/public,");
              } catch {}
            } else if (text.startsWith("40/public,")) {
              // Namespace connected -> subscribe to room and all game channels
              try {
                socket.send(
                  "42/public," +
                    JSON.stringify([
                      "message",
                      ["subscribe", { channel: `/cb/room/${roomData.room.id}` }],
                    ])
                );

                roundGames.forEach((g) => {
                  socket.send(
                    "42/public," +
                      JSON.stringify([
                        "message",
                        ["subscribe", { channel: `/cb/game/${g.id}` }],
                      ])
                  );
                });
                console.log(`[stream WS] Subscribed to room ${roomData.room.id} and ${roundGames.length} games`);
              } catch (err) {
                console.error("[stream] Error subscribing to channels:", err);
              }
            } else if (text.startsWith("42/public,")) {
              try {
                const raw = text.slice("42/public,".length);
                const parsed = JSON.parse(raw);
                const envelope = parsed?.[1];
                const channel = envelope?.channel;
                const msg = envelope?.message;

                if (channel && channel.startsWith("/cb/game/")) {
                  const gameId = Number(channel.replace("/cb/game/", ""));
                  const entry = gameMap.get(gameId);

                  if (entry) {
                    let hasChanges = false;

                    if (msg?.type === "set-moves" && Array.isArray(msg?.moves)) {
                      msg.moves.forEach((newMove: ChesscomMove) => {
                        const existingIndex = entry.moves.findIndex(
                          (m) => m.ply === newMove.ply
                        );
                        if (existingIndex >= 0) {
                          entry.moves[existingIndex] = {
                            ...entry.moves[existingIndex],
                            ...newMove,
                          };
                        } else {
                          entry.moves.push(newMove);
                        }
                      });
                      entry.moves.sort((a, b) => a.ply - b.ply);
                      hasChanges = true;
                    } else if (msg?.type === "set-game" && msg?.game) {
                      entry.game = { ...entry.game, ...msg.game };
                      hasChanges = true;
                    }

                    if (hasChanges && !request.signal.aborted && !isClosed) {
                      const gamePgn = gameToPgn(
                        entry.game,
                        entry.moves,
                        eventName,
                        roundName
                      );
                      const lastMove = entry.moves[entry.moves.length - 1];
                      console.log(`[stream WS] Streamed move update for game ${gameId} (ply ${lastMove?.ply}, cbn: ${lastMove?.cbn})`);
                      controller.enqueue(encoder.encode(gamePgn + "\n\n\n"));
                    }
                  }
                } else if (channel && channel.startsWith("/cb/room/")) {
                  if (msg?.type === "set-games" && Array.isArray(msg?.games)) {
                    msg.games.forEach((updatedGame: any) => {
                      const entry = gameMap.get(updatedGame.id);
                      if (entry) {
                        entry.game = { ...entry.game, ...updatedGame };
                      }
                    });
                  }
                }
              } catch (parseErr) {
                console.error("[stream] WS message parse error:", parseErr);
              }
            }
          };

          socket.onerror = (e) => {
            console.error("[stream] WS error:", e);
          };

          socket.onclose = () => {
            console.log(`[stream WS] Socket closed [${new Date().toLocaleTimeString()}], isClosed=${isClosed}`);
            if (!isClosed && !request.signal.aborted) {
              clearTimeout(reconnectTimeout);
              reconnectTimeout = setTimeout(connectWs, 1500);
            }
          };
        };

        connectWs();

        // 3. Fallback poll every 15s to guarantee fast backstop
        fallbackInterval = setInterval(async () => {
          if (request.signal.aborted || isClosed) {
            clearInterval(fallbackInterval);
            return;
          }
          try {
            await Promise.all(
              roundGames.map(async (g) => {
                const freshMoves = await fetchGameMovesViaSocket(
                  cleanRoom,
                  cleanRound,
                  g.slug,
                  2500
                );
                const entry = gameMap.get(g.id);
                if (entry && freshMoves.length > 0) {
                  const lastOld = entry.moves[entry.moves.length - 1];
                  const lastFresh = freshMoves[freshMoves.length - 1];
                  const hasNewMoves =
                    freshMoves.length !== entry.moves.length ||
                    lastOld?.ply !== lastFresh?.ply ||
                    lastOld?.clock !== lastFresh?.clock;

                  if (hasNewMoves && !request.signal.aborted && !isClosed) {
                    entry.moves = freshMoves;
                    const gamePgn = gameToPgn(
                      entry.game,
                      entry.moves,
                      eventName,
                      roundName
                    );
                    const lastMove = freshMoves[freshMoves.length - 1];
                    console.log(`[stream Poll] Fallback poll streamed move update for game ${g.id} (ply ${lastMove?.ply}, cbn: ${lastMove?.cbn})`);
                    controller.enqueue(encoder.encode(gamePgn + "\n\n\n"));
                  }
                }
              })
            );
          } catch {}
        }, 15000);

        // 4. Send HTTP newline keepalives every 15s to keep client stream and TCP buffers alive
        httpKeepaliveInterval = setInterval(() => {
          if (request.signal.aborted || isClosed) {
            clearInterval(httpKeepaliveInterval);
            return;
          }
          try {
            controller.enqueue(encoder.encode("\n\n"));
          } catch {}
        }, 15000);
      } catch (err) {
        console.error(`[stream] Start error for ${roomSlug}/${roundSlug}:`, err);
      }
    },
    cancel() {
      isClosed = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (fallbackInterval) clearInterval(fallbackInterval);
      if (httpKeepaliveInterval) clearInterval(httpKeepaliveInterval);
      if (ws) {
        try {
          ws.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
