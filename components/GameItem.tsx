"use client";
import { useEffect, useRef, useContext } from "react";
import Link from "next/link";
import {validOrigin,withBrowseOrigin} from "../lib/broadcast/navigation";
import PlayerIdentity from "./PlayerIdentity";
import {formatPlayerAriaLabel} from "../lib/viewer/nvAnnouncer";
import {type gameListIdentity} from "../lib/viewer/playerIdentity";
import { useParams,useSearchParams } from "next/navigation";
import TournamentsContext from "../context/TournamentsContext";

function GameItem({
  game_id,
  identity,
  result,
  focus,
  showColors=false,
  tour_id: tourIdProp,
  round_id: roundIdProp,
}: {
  game_id: number;
  identity: ReturnType<typeof gameListIdentity>;
  result?: string;
  focus?: boolean;
  showColors?: boolean;
  tour_id?: string;
  round_id?: string;
}) {
  const params = useParams();
  const origin=validOrigin(useSearchParams().get("from"));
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

  const resultText=result==="*"?"Unfinished":result;
  const linkText=[`Game ${game_id+1}`,formatPlayerAriaLabel("white",identity.white),formatPlayerAriaLabel("black",identity.black),identity.eco&&`ECO: ${identity.eco}`,resultText&&`Result: ${resultText}`].filter(Boolean).join(". ");

  useEffect(() => {
    if (focus && game_link.current) {
      game_link.current.focus();

    }
  }, [focus]);

  const gameHref = resolvedTourId && resolvedRoundId ? `/live/${encodeURIComponent(decodeURIComponent(resolvedTourId))}/${encodeURIComponent(decodeURIComponent(resolvedRoundId))}/${encodeURIComponent(gameIds?.[game_id]??String(game_id))}` : "#";

  return (
    <Link prefetch={false}
      ref={game_link}
      href={withBrowseOrigin(gameHref,origin,Array.isArray(params?.match_id)?params.match_id[0]:params?.match_id)}
      className="text-display nv-game-list-link"
      aria-label={linkText}
      aria-current={isCurrent ? "true" : undefined}
    >
      <div className="nv-card nv-game-list-row">
        <span className="nv-card-index">{game_id+1}</span>
        <span className="nv-game-list-white"><PlayerIdentity color="white" player={identity.white} announce={false} showColor={showColors}/></span>
        <span className="nv-game-list-black"><PlayerIdentity color="black" player={identity.black} announce={false} showColor={showColors}/></span>
        <span className="nv-game-list-facts">
          {identity.eco&&<span className="nv-game-list-eco" title={`ECO ${identity.eco}`}>{identity.eco}</span>}
          {resultText&&<span className="nv-game-list-result" data-unfinished={result==="*"}>{resultText}</span>}
        </span>
      </div>
    </Link>
  );
}

export default GameItem;
