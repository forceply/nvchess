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
        Unfortunately, most popular chess sites are not eager to make themselves
        accessible.
        <a href="https://lichess.org/"> Lichess.org</a> at least allowed blind
        users to play online and adapted some functionality for them, while
        others probably don&apos;t aware of bare existence of blind and visually
        impaired players. Neither chess platform currently allows blind users to
        follow chess tournaments live.
      </p>
      <p className="mb-4 text-2xl font-light">
        NV Chess is here to help. Here you can find all live chess tournaments
        ongoing right now, follow games live with accessible board using screen
        reader on your desktop or mobile device. Enjoy chess live!
      </p>
      <p className="text-right italic text-lg text-gray-400  mb-3">
        Version <span className="text-white">0.4.0</span>
      </p>
    </Card>
  );
}

export default AboutPage;
