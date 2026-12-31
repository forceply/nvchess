import type { TournamentSnapshot, Game, Side } from "plyresults";
export const resultViews = ["standings", "starting_list", "pairings", "schedule"] as const;
export type ResultView = typeof resultViews[number];
export type ResultResponse =
 | { status: "available"; source: string; observedAt: string; stale: boolean; snapshot: TournamentSnapshot }
 | { status: "not_linked" | "not_published" | "shape_changed" | "fetch_failed" | "unsupported"; source: string | null; message: string };
export function factValue<T>(fact?: {state:string;value?:T}):T|null { return fact?.state === "value" ? fact.value ?? null : null; }

/** Human-readable fact authority, not the implementation's parser support tier. */
export function resultSourceLabel(source:TournamentSnapshot["source"]):string {
 if(source.authority==="official_published")return "Official published results";
 if(source.authority==="derived_provisional")return "Provisional results";
 return "Source-reported results";
}
export function resultSourceNote(source:TournamentSnapshot["source"]):string|undefined {
 if(source.input_contract==="unofficial_provider_envelope")return "Unofficial source integration; not official standings.";
 if(source.support==="experimental")return "Experimental source integration.";
}

export function displayPairingSide(side:Side,gameStatus:Game["status"]):string{
 return factValue(side.raw_label)??factValue(factValue(side.participant)?.name)??
  (gameStatus==="bye"?"Bye":gameStatus==="unpaired"?"Not paired":"Unknown participant");
}
export function displayPairingResult(game:Game):string{
 // Retain source lexemes in the API but do not represent non-games as scores.
 if(game.status==="unpaired")return "Not paired";
 if(game.status==="unknown")return "Unknown";
 const raw=factValue(game.result);
 if(game.status==="awarded"||game.status==="forfeit"||game.status==="bye")
  return raw&&raw!=="*"?`${raw} (${game.status})`:game.status[0].toUpperCase()+game.status.slice(1);
 if(game.status!=="played")return game.status.replaceAll("_"," ");
 return raw??"Played";
}
export function publishedPairings(games:Game[]):Game[]{
 return games.filter(g=>g.status!=="unpaired");
}
