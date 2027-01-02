import type {ChesscomMove} from "../chesscom";
import type {HistoryRequest} from "./chesscom-history-scheduler";
/** One existing provider socket owns one full-history request. Explicit
 * mismatched identities, incomplete ply ranges, and empty responses without
 * an actual bound game identity are never admitted as complete history. */
export function admitChesscomHistory(data:unknown,request:Pick<HistoryRequest,"room"|"round"|"game"|"gameId">):ChesscomMove[]|undefined{
 const d=data as any;if(!d||!Array.isArray(d.moves)||d.moves.length>4096)return;
 for(const [value,expected] of [[d.roomSlug,request.room],[d.roundSlug,request.round],[d.gameSlug,request.game]])if(value!=null&&String(value)!==expected)return;
 const expectedId=request.gameId;const explicit=d.gameId??d.game?.id;
 if(explicit!=null&&expectedId&&String(explicit)!==expectedId)return;
 const seen=new Set<number>();for(const m of d.moves){if(!m||!Number.isSafeInteger(m.ply)||m.ply<0||typeof m.cbn!=="string"||!m.cbn||seen.has(m.ply))return;if(expectedId&&m.gameId!=null&&String(m.gameId)!==expectedId)return;seen.add(m.ply);}
 for(let i=0;i<d.moves.length;i++)if(!seen.has(i))return;
 const bound=d.gameSlug===request.game||expectedId!=null&&explicit!=null&&String(explicit)===expectedId||expectedId!=null&&d.moves.length>0&&d.moves.every(m=>String(m.gameId)===expectedId);
 if(!bound)return;return d.moves;
}
