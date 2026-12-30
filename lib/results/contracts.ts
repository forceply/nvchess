import type { TournamentSnapshot } from "plyresults";
export const resultViews = ["standings", "starting_list", "pairings", "schedule"] as const;
export type ResultView = typeof resultViews[number];
export type ResultResponse =
 | { status: "available"; source: string; observedAt: string; stale: boolean; snapshot: TournamentSnapshot }
 | { status: "not_linked" | "not_published" | "shape_changed" | "fetch_failed" | "unsupported"; source: string | null; message: string };
export function factValue<T>(fact?: {state:string;value?:T}):T|null { return fact?.state === "value" ? fact.value ?? null : null; }
