import type {ChessboardProps} from "gigaboard";
export const NV_BOARD_ANIMATION_MS=150;
export const NV_RAPID_REPLAY_MS=100;
export type ReplayPosition={gameKey:string;id:string;parent:string|null;uci:string;fen:string;orientation:"white"|"black";preview:boolean};
const validUci=(s:string)=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s);
/** Only advertise a proven adjacent tree edge, never infer a move from two
 * arbitrary FENs. GigaBoard handles legal rendering, WAAPI and reduced motion.
 */
export function adjacentPositionTransition(previous:ReplayPosition|null,next:ReplayPosition|null,skip=false):ChessboardProps["positionTransition"]{
 if(skip||!previous||!next||previous.gameKey!==next.gameKey||previous.orientation!==next.orientation||
    previous.preview||next.preview||previous.id===next.id||previous.fen===next.fen)return null;
 if(next.parent===previous.id&&validUci(next.uci))return {uci:next.uci,direction:"forward",key:previous.id+">"+next.id};
 if(previous.parent===next.id&&validUci(previous.uci))return {uci:previous.uci,direction:"backward",key:previous.id+">"+next.id};
 return null;
}
