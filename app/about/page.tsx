"use client";
import Link from "next/link";
import Card from "../../components/shared/Card";
import { use, useContext, useEffect } from "react";
import TournamentsContext from "@/context/TournamentsContext";

function AboutPage() {
  const { setPageTitle } = useContext(TournamentsContext);

  useEffect(() => {
    setPageTitle("About NV Chess");
  }, [setPageTitle]);

  return (
    <Card>
      <p className="mb-4 text-2xl font-light">
        Our mission is to make chess fully accessible for blind and visually
        impaired. We believe that everyone should be able to follow live chess
        events, enjoy the play of the greatest masters of our time and improve
        his own chess.
      </p>
      <p className="mb-4 text-2xl font-light">
        Following live tournaments across multiple platforms with a screen
        reader still requires jumping between different sites, broadcast
        layouts, and clock displays. NVChess brings live and archived
        tournaments from{" "}
        <a href="https://lichess.org/" className="underline">
          Lichess
        </a>{" "}
        and{" "}
        <a href="https://www.chess.com/events" className="underline">
          Chess.com
        </a>{" "}
        — including team matches, clocks, and local PGN analysis with in-browser
        Stockfish — into one lightweight, zero-account, keyboard- and
        screen-reader-first web application.
      </p>
      <p className="mb-4 text-2xl font-light">
        NVChess is free and open source under the{" "}
        <a
          href="https://github.com/forceply/nvchess"
          className="underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          GNU GPL v3.0
        </a>{" "}
        as part of the ForcePly chess ecosystem. Enjoy chess live!
      </p>
      <p className="text-right italic text-lg text-gray-400  mb-3">
        Version <span className="text-white">0.4.0</span>
      </p>
    </Card>
  );
}

export default AboutPage;
