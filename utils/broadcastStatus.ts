type BroadcastRound = {
  startsAt?: number;
  endsAt?: number;
  finishedAt?: number;
  ongoing?: boolean;
  finished?: boolean;
};

type BroadcastPayload = {
  tour: { id?: string; dates?: number[]; startsAt?: number; endsAt?: number };
  rounds?: BroadcastRound[];
  status?: BroadcastStatus;
};

export type BroadcastStatus = "live" | "upcoming" | "finished";

const MAX_ONGOING_ROUND_MS = 24 * 60 * 60 * 1000;

const isTimestamp = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

export function isBroadcastRoundFinished(round: BroadcastRound, nowMs = Date.now()): boolean {
  return round.finished === true ||
    (isTimestamp(round.finishedAt) && round.finishedAt <= nowMs) ||
    (isTimestamp(round.endsAt) && round.endsAt <= nowMs);
}

export function isBroadcastRoundLive(round: BroadcastRound, nowMs = Date.now()): boolean {
  return !isBroadcastRoundFinished(round, nowMs) &&
    isTimestamp(round.startsAt) && round.startsAt <= nowMs &&
    ((round.ongoing === true && nowMs - round.startsAt < MAX_ONGOING_ROUND_MS) ||
      (isTimestamp(round.endsAt) && round.endsAt > nowMs));
}

export function getBroadcastWindow(payload: BroadcastPayload) {
  const rounds = Array.isArray(payload.rounds) ? payload.rounds : [];
  const dates = (Array.isArray(payload.tour.dates) ? payload.tour.dates : []).filter(isTimestamp);
  const starts = rounds.map((round) => round.startsAt).filter(isTimestamp);
  const ends = rounds.map((round) => round.finishedAt ?? round.endsAt).filter(isTimestamp);
  return {
    startsAt: isTimestamp(payload.tour.startsAt) ? payload.tour.startsAt
      : dates[0] ?? (starts.length ? Math.min(...starts) : null),
    endsAt: isTimestamp(payload.tour.endsAt) ? payload.tour.endsAt
      : dates[1] ?? (ends.length ? Math.max(...ends) : null),
  };
}

export function deriveBroadcastStatus(
  payload: BroadcastPayload,
  nowMs: number
): { status: BroadcastStatus; startsAt: number | null; endsAt: number | null } {
  const rounds = Array.isArray(payload.rounds) ? payload.rounds : [];
  const tourDates = Array.isArray(payload.tour.dates) ? payload.tour.dates.filter(isTimestamp) : [];
  const roundStarts = rounds.map((round) => round.startsAt).filter(isTimestamp);
  const { startsAt, endsAt } = getBroadcastWindow(payload);
  const tourEnd = isTimestamp(payload.tour.endsAt) ? payload.tour.endsAt : null;
  const roundEnds = rounds.flatMap((round) =>
    [round.finishedAt, round.endsAt].filter(isTimestamp)
  );
  const endTimes = [tourEnd, ...roundEnds].filter(isTimestamp);

  const futureRound = rounds.some(
    (round) => isTimestamp(round.startsAt) && round.startsAt > nowMs &&
      !isBroadcastRoundFinished(round, nowMs)
  );
  const activeRound = rounds.some((round) => isBroadcastRoundLive(round, nowMs));

  if (startsAt !== null && startsAt > nowMs) {
    return { status: "upcoming", startsAt, endsAt };
  }

  // Lichess can supply the last scheduled round start in dates[1]. It keeps a
  // tournament active between rounds, and the final round can run past it.
  const scheduledThrough = tourEnd ?? tourDates[1];
  const withinTourWindow = startsAt !== null && scheduledThrough > nowMs;
  if ((tourEnd === null || tourEnd > nowMs) && (activeRound || futureRound || withinTourWindow)) {
    return { status: "live", startsAt, endsAt };
  }

  // With no completion timestamp, use the last scheduled round for archive ordering.
  const archiveDates = [...endTimes, ...roundStarts, ...tourDates, startsAt]
    .filter(isTimestamp)
    .filter((date) => date <= nowMs);

  return {
    status: "finished",
    startsAt,
    endsAt: archiveDates.length ? Math.max(...archiveDates) : null,
  };
}

export function deriveClientStatus(payload: BroadcastPayload, nowMs = Date.now()): BroadcastStatus {
  if (payload.tour.id?.startsWith("chesscom:") && payload.status) {
    if(payload.status==="finished")return "finished";
    const end=payload.tour.endsAt;
    if(isTimestamp(end)&&end<=nowMs&&!payload.rounds?.some(r=>isBroadcastRoundLive(r,nowMs)))return "finished";
    return payload.status;
  }
  return deriveBroadcastStatus(payload, nowMs).status;
}
