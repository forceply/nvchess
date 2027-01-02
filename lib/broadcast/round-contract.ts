import type {ProviderClockSnapshot} from "./provider-clocks";
export type GameHistoryStatus="verified-full"|"pairing-only"|"result-only"|"unavailable"|"retained-stale";
export interface BroadcastGame {id:string;pgn:string;result:string|null;clock?:ProviderClockSnapshot;history?:GameHistoryStatus;}
export interface RoundSnapshot {roundId:string;provider:"lichess"|"chess.com";source:string;revision:string;observedAt:string;stale:boolean;games:BroadcastGame[];}
