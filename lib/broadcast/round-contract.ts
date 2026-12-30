export interface BroadcastGame {id:string;pgn:string;result:string|null;}
export interface RoundSnapshot {roundId:string;provider:"lichess"|"chess.com";source:string;revision:string;observedAt:string;stale:boolean;games:BroadcastGame[];}
