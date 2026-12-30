"use client";
import { useEffect, useRef, useContext } from "react";
import Link from "next/link";
import Card from "./shared/Card";
import { useParams } from "next/navigation";
import TournamentsContext from "../context/TournamentsContext";

function GameItem({
  game_id,
  title,
  focus,
  tour_id: tourIdProp,
  round_id: roundIdProp,
}: {
  game_id: number;
  title: string;
  focus?: boolean;
  tour_id?: string;
  round_id?: string;
}) {
  const params = useParams();
  const rawTourId = params?.tour_id;
  const rawRoundId = params?.round_id;
  const tourIdFromParam = Array.isArray(rawTourId) ? rawTourId[0] : rawTourId;
  const roundIdFromParam = Array.isArray(rawRoundId) ? rawRoundId[0] : rawRoundId;

  const { gameIndex, gameIds, curTournament, curRound, tournaments } = useContext(TournamentsContext);

  let resolvedRoundId = roundIdProp || roundIdFromParam || curRound;
  const parentTour = (tournaments || []).find((t: any) =>
    t?.rounds?.some((r: any) => r?.id === resolvedRoundId)
  );
  let resolvedTourId = tourIdProp || tourIdFromParam || curTournament || parentTour?.tour?.id;

  if (typeof window !== "undefined") {
    const parts = window.location.pathname.split("/").filter(Boolean);
    if (parts[0] === "live") {
      if (!resolvedTourId && parts[1]) {
        resolvedTourId = parts[1];
      }
      if (!resolvedRoundId && parts[2]) {
        resolvedRoundId = parts[2];
      }
    }
  }

  const game_link = useRef<HTMLAnchorElement>(null);
  const isCurrent = gameIndex == game_id;

  const linkText = `${game_id + 1}. ${title}`;

  useEffect(() => {
    if (focus && game_link.current) {
      game_link.current.focus();
      const timer = setTimeout(() => {
        game_link.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [focus]);

  const gameHref = resolvedTourId && resolvedRoundId ? `/live/${encodeURIComponent(decodeURIComponent(resolvedTourId))}/${encodeURIComponent(decodeURIComponent(resolvedRoundId))}/${encodeURIComponent(gameIds?.[game_id]??String(game_id))}` : "#";

  return (
    <Link
      ref={game_link}
      href={gameHref}
      className="text-display"
      aria-current={isCurrent ? "true" : undefined}
    >
      <Card className="card">
        <p>{linkText}</p>
      </Card>
    </Link>
  );
}

export default GameItem;
