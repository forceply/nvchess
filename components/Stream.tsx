import { useRef, useState, useContext, useEffect } from "react";
import TournamentsContext from "../context/TournamentsContext";
import useStream from "./hooks/useStream";

function Stream({ round }) {
  const { updateGamesPGN, RENDER_DEBUG } = useContext(TournamentsContext);

  const url = round?.startsWith("chesscom:")
    ? `/api/broadcasts/stream/${encodeURIComponent(round)}`
    : `https://lichess.org/api/stream/broadcast/round/${round}.pgn`;
  const { data, error, abort } = useStream(url);

  const dataRef = useRef(data);
  const bufferRef = useRef("");
  const prevRoundRef = useRef(round);

  useEffect(() => {
    if (prevRoundRef.current !== round) {
      prevRoundRef.current = round;
      bufferRef.current = "";
    }
  }, [round]);

  useEffect(() => {
    if (dataRef.current !== data) {
      dataRef.current = data;
      if (!data) return;
      const textChunk = new TextDecoder().decode(data);
      if (!textChunk) return;

      bufferRef.current += textChunk;

      // Pure keepalive whitespace check: if the entire buffer is only whitespace/newlines, clear it
      if (!bufferRef.current.trim()) {
        bufferRef.current = "";
        return;
      }

      // Check for complete game boundaries (delimited by \n\n\n or \r\n\r\n\r\n)
      const lastTripleNewline = Math.max(
        bufferRef.current.lastIndexOf("\n\n\n"),
        bufferRef.current.lastIndexOf("\r\n\r\n\r\n")
      );

      if (lastTripleNewline !== -1) {
        const isCrlf =
          bufferRef.current.slice(lastTripleNewline, lastTripleNewline + 6) ===
          "\r\n\r\n\r\n";
        const delimLen = isCrlf ? 6 : 3;

        const completeChunk = bufferRef.current.slice(
          0,
          lastTripleNewline + delimLen
        );
        bufferRef.current = bufferRef.current.slice(
          lastTripleNewline + delimLen
        );

        if (completeChunk.trim()) {
          if (RENDER_DEBUG)
            console.log("updating gamesPGN from stream (complete chunk)");
          updateGamesPGN(completeChunk);
        }
      }
    }
  }, [data, updateGamesPGN, RENDER_DEBUG]);

  return <></>;
}

export default Stream;
