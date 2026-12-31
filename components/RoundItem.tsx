"use client";
import { useContext, useEffect, useRef } from "react";
import { format } from "date-fns";
import Link from "next/link";
import {validOrigin,withBrowseOrigin} from "../lib/broadcast/navigation";
import Card from "./shared/Card";
import { useParams,useSearchParams } from "next/navigation";
import TournamentsContext from "@/context/TournamentsContext";
import { isBroadcastRoundFinished, isBroadcastRoundLive } from "@/utils/broadcastStatus";

function RoundItem({ item, focus, tour_id: tourIdProp }: { item: any; focus?: boolean; tour_id?: string }) {
  const params = useParams();
  const origin=validOrigin(useSearchParams().get("from"));
  const rawTourId = params?.tour_id;
  const tourIdFromParam = Array.isArray(rawTourId) ? rawTourId[0] : rawTourId;

  const { curRound, curTournament, tournaments } = useContext(TournamentsContext);

  const parentTour = (tournaments || []).find((t: any) =>
    t?.rounds?.some((r: any) => r?.id === item?.id)
  );
  let resolvedTourId = tourIdProp || tourIdFromParam || curTournament || parentTour?.tour?.id;
  if (!resolvedTourId && typeof window !== "undefined") {
    const parts = window.location.pathname.split("/").filter(Boolean);
    if (parts[0] === "live" && parts[1]) {
      resolvedTourId = parts[1];
    }
  }

  const round_link = useRef<HTMLAnchorElement>(null);
  const isCurrent = curRound == item.id;

  useEffect(() => {
    if (focus && round_link.current) {
      round_link.current.focus();

    }
  }, [focus]);

  function safeFormatDate(val: any, formatStr: string): string {
    try {
      const d = typeof val === "number" ? new Date(val) : new Date(val);
      if (isNaN(d.getTime())) return "";
      return format(d, formatStr);
    } catch {
      return "";
    }
  }

  function renderRoundStatus(round: any) {
    const now = Date.now();
    if (isBroadcastRoundLive(round, now)) {
      return (
        <span className="nv-live-badge">

          <span>LIVE · Round in progress</span>
        </span>
      );
    }
    if (isBroadcastRoundFinished(round, now)) {
      const dateText = round.startsAt
        ? safeFormatDate(round.startsAt, "MMMM dd, yyyy, HH:mm")
        : "";
      return (
        <span className="nv-card-meta">
          Finished{dateText ? ` · ${dateText}` : ""}
        </span>
      );
    }
    if (round.startsAt) {
      const prefix = round.startsAt <= now ? "Started on" : "Starts on";
      const dateText = safeFormatDate(round.startsAt, "MMMM dd, yyyy, HH:mm");
      return <span className="nv-card-meta">{prefix} {dateText}</span>;
    }
    return <span className="nv-card-meta">No starting time yet</span>;
  }

  const roundHref = resolvedTourId && item?.id ? `/live/${encodeURIComponent(decodeURIComponent(resolvedTourId))}/${encodeURIComponent(item.id)}` : "#";

  return (
    <Link prefetch={false}
      ref={round_link}
      href={withBrowseOrigin(roundHref,origin)}
      className="text-display"
      aria-current={isCurrent ? "true" : undefined}
    >
      <Card className="card nv-round-card">
        <span className="nv-card-title">{item.name}</span>
        <div className="nv-card-meta">
          {renderRoundStatus(item)}
        </div>
      </Card>
    </Link>
  );
}

export default RoundItem;
