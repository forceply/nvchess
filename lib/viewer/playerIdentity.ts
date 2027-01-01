import type {PlayerInfo} from './nvAnnouncer';

export function knownPlayerText(value?:string):string|undefined {
  const text=value?.trim();
  return text&&text!=='?'&&text!=='-'?text:undefined;
}

export function displayPlayer(player:PlayerInfo):PlayerInfo&{name:string} {
  return {
    name:knownPlayerText(player.name)??'Unknown player',
    title:knownPlayerText(player.title),
    team:knownPlayerText(player.team),
    rating:typeof player.rating==='number'&&Number.isFinite(player.rating)&&player.rating>0?player.rating:undefined,
  };
}

/** Read only the initial PGN tag section, never tag-like strings in movetext
 * comments or variations. No move parsing/replay is needed to render a list. */
export function gameListIdentity(pgn:string) {
  const headers=new Map<string,string>();
  const tag=/\s*\[\s*([A-Za-z0-9_]+)\s+"((?:[^"\\\r\n]|\\.)*)"\s*\]/y;
  for(const source=pgn.replace(/^\uFEFF/,'');;){
    const match=tag.exec(source);
    if(!match)break;
    headers.set(match[1].toLowerCase(),match[2].replace(/\\(["\\])/g,'$1'));
  }
  const player=(color:'white'|'black')=>{
    const raw=headers.get(color+'elo')?.trim();
    return displayPlayer({name:headers.get(color),title:headers.get(color+'title'),team:headers.get(color+'team'),rating:raw&&/^\d+$/.test(raw)?Number(raw):undefined});
  };
  const rawEco=headers.get('eco')?.trim().toUpperCase();
  // ECO suffixes are used by some providers. Preserve a valid reported code,
  // rather than inferring an opening or rendering an unknown placeholder.
  const eco=rawEco&&/^[A-E]\d{2}[A-Z0-9]?$/.test(rawEco)?rawEco:undefined;
  return {white:player('white'),black:player('black'),eco};
}

/** Active-list only identity memo: unchanged rows never reparse headers, even
 * when another game's moves or clock update. Never cache without stable ID. */
export class GameIdentityMemo {
 private rows=new Map<string,{pgn:string;identity:ReturnType<typeof gameListIdentity>}>();
 constructor(private readonly parse=gameListIdentity){}
 read(id:string|undefined,pgn:string){if(!id)return this.parse(pgn);const old=this.rows.get(id);if(old?.pgn===pgn)return old.identity;const identity=this.parse(pgn);this.rows.set(id,{pgn,identity});return identity;}
 keep(ids:readonly string[]){const active=new Set(ids);for(const id of this.rows.keys())if(!active.has(id))this.rows.delete(id);}
}
