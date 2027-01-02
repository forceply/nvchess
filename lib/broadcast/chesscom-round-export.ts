import type {RoundSnapshot} from './round-contract';
/** Legacy whole-round PGN must never turn a partial roster or last-known
 * stale game into a purported complete official export. */
export function completeChesscomRoundPgn(snapshot:RoundSnapshot):string|undefined{
 if(snapshot.provider!=='chess.com'||snapshot.stale||snapshot.games.some(g=>g.history!=='verified-full'))return;
 return snapshot.games.map(g=>g.pgn).join('\n\n');
}
export function legacyChesscomRoundId(raw:string):string|undefined{
 const parts=raw.replace(/\.pgn$/,'').split(/[:/]/).filter(Boolean);const ids=parts[0]==='chesscom'?parts.slice(1):parts;if(ids.length!==2||!/^[a-zA-Z0-9_-]{1,128}$/.test(ids[0])||!/^[a-zA-Z0-9_-]{1,64}$/.test(ids[1]))return;
 return 'chesscom:'+ids[0]+':'+ids[1];
}
