import type {RoundSnapshot,BroadcastGame} from './round-contract';
import {groupRoundByMatch} from '../../utils/broadcastTeams';
import {withBrowseOrigin,validOrigin} from './navigation';
import type {Workspace} from '../viewer/workspace';

/** Identity wins over legacy numeric positional links. */
export function gameIndexForId(ids:readonly string[],id:string|undefined):number{
 if(!id)return -1;const index=ids.indexOf(id);if(index>=0)return index;
 const n=/^\d+$/.test(id)?Number(id):-1;return Number.isSafeInteger(n)&&n>=0&&n<ids.length?n:-1;
}
/** Provider corrections can change content/order; keep first-observed order for
 * common IDs and append newly admitted games, dropping unavailable IDs. */
export function stableRoundSnapshot(prior:RoundSnapshot|null,next:RoundSnapshot):RoundSnapshot{
 if(prior?.roundId!==next.roundId)return next;
 if(Date.parse(prior.observedAt)>Date.parse(next.observedAt))return prior;
 // Server revision commits to exact admitted PGN bytes and clock evidence.
 if(prior.provider===next.provider&&prior.source===next.source&&prior.revision===next.revision)return {...next,games:prior.games};
 const records=new Map(next.games.map(g=>[g.id,g])),games:BroadcastGame[]=[];
 for(const old of prior.games){const fresh=records.get(old.id);if(fresh){games.push(fresh);records.delete(old.id)}}
 games.push(...records.values());return {...next,games};
}
/** Only the exact current matching team scope is allowed; a mismatched legacy
 * match query must not accidentally navigate the user to unrelated boards. */
export function gameNavigationScope(snapshot:RoundSnapshot,gameId:string,match:string|null){
 const index=gameIndexForId(snapshot.games.map(g=>g.id),gameId);if(index<0)return;
 let indexes=snapshot.games.map((_,i)=>i);
 if(match!==null){if(!/^\d+$/.test(match))return;const grouped=groupRoundByMatch(snapshot.games.map(g=>g.pgn)),n=Number(match);indexes=grouped.matches[n]?.boardIndexes??(n===grouped.matches.length?grouped.ungroupedIndexes:[]);if(!indexes.includes(index))return;}
 const position=indexes.indexOf(index);return {position,entries:indexes.map(i=>({game:snapshot.games[i],roundIndex:i})),match};
}
export function adjacentGameHref(path:string,id:string,origin:string|null,match:string|null):string{
 const parts=path.split('/').filter(Boolean);return withBrowseOrigin('/'+parts.slice(0,3).join('/')+'/'+encodeURIComponent(id),validOrigin(origin),match);
}
export const GAME_NAV_RETAIN_EVENT='nv-retain-game-navigation';
export function beginAdjacentGame(event:{button:number;altKey:boolean;ctrlKey:boolean;metaKey:boolean;shiftKey:boolean}):boolean{
 return event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||window.dispatchEvent(new Event(GAME_NAV_RETAIN_EVENT,{cancelable:true}));
}
type Retained={gameKey:string;workspace:Workspace;orientation:'white'|'black';pane:'moves'|'analysis';weight:number;personal:boolean;createdAt:number};
const retained=new Map<string,Retained>(),MAX_ENTRIES=12,MAX_WEIGHT=12*1024*1024;
const weight=(s:Workspace)=>s.officialPgn.length*2+Object.values(s.nodes).reduce((n,x)=>n+256+2*(x.id.length+x.fen.length+x.data.comments.join('').length),0);
/** Same-tab bounded RAM; never silently evict personal branches to make room. */
export function retainGameNavigation(value:Omit<Retained,'weight'|'personal'|'createdAt'>):boolean{
 if(value.workspace.gameKey!==value.gameKey)return false;
 const personal=Object.values(value.workspace.nodes).some(n=>n.kind==='personal'),size=weight(value.workspace);
 if(size>MAX_WEIGHT)return !personal;
 const old=retained.get(value.gameKey);retained.delete(value.gameKey);
 const used=()=>[...retained.values()].reduce((n,x)=>n+x.weight,0);
 while(retained.size>=MAX_ENTRIES||used()+size>MAX_WEIGHT){const removable=[...retained.values()].find(x=>!x.personal);if(!removable){if(old)retained.set(old.gameKey,old);return !personal;}retained.delete(removable.gameKey);}
 retained.set(value.gameKey,{...value,weight:size,personal,createdAt:Date.now()});return true;
}
export function takeGameNavigation(gameKey:string):Retained|undefined{const value=retained.get(gameKey);retained.delete(gameKey);return value;}
