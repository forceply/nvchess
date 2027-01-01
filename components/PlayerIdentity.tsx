import {formatPlayerAriaLabel,type BoardColor,type PlayerInfo} from '../lib/viewer/nvAnnouncer';
import {displayPlayer} from '../lib/viewer/playerIdentity';

/** Shared identity hierarchy for board chrome and navigable game lists.
 * Lists provide a complete link label; strips expose their own spoken text. */
export default function PlayerIdentity({color,player,announce=true,showColor=true}:{color:BoardColor;player:PlayerInfo;announce?:boolean;showColor?:boolean}){
  const {name,title,team,rating}=displayPlayer(player);
  return <span className="nv-player-identity">
    {showColor&&<span className="nv-color-dot" data-color={color} aria-hidden="true"/>}
    {announce&&<span className="sr-only">{formatPlayerAriaLabel(color,{name,title,team,rating})}</span>}
    <span className="nv-player-label" aria-hidden="true">
      <span className="nv-player-primary">
        {title&&<span className="nv-player-title" title={title}>{title}</span>}
        <span className="nv-player-name" title={name}>{name}</span>
      </span>
      {(rating!==undefined||team)&&<span className="nv-player-meta">
        {rating!==undefined&&<span className="nv-player-rating">{rating}</span>}
        {team&&<span className="nv-player-team" title={team}>{team}</span>}
      </span>}
    </span>
  </span>;
}
