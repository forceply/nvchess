import type {Fact,TimeControl} from "plyresults";
import {validClockSeconds} from "../broadcast/provider-clocks";

export type InitialClock={seconds:number;source:"game"|"tournament"};
type PgnTimeControl={initial:number;increment:number};
export type GameClockControl={state:"missing"|"unsupported"}|{state:"known";value:PgnTimeControl};

/** PGN TimeControl is a seconds-based grammar, not a free-text tournament
 * label. Validate every stage before admitting its opening allocation. */
export function gameClockControl(raw:string|undefined):GameClockControl {
 const value=raw?.trim();
 if(!value||value==="?")return {state:"missing"};
 const stages=value.split(":");
 if(stages.length>16)return {state:"unsupported"};
 const parsed=stages.map((stage,index)=>{
  const m=/^(?:(\d+)\/)?(\d+)(?:\+(\d+))?$/.exec(stage);
  if(!m)return;
  const moves=m[1]===undefined?undefined:Number(m[1]),initial=Number(m[2]),increment=m[3]===undefined?0:Number(m[3]);
  if(index<stages.length-1&&moves===undefined||moves!==undefined&&(!Number.isSafeInteger(moves)||moves<1)||!Number.isSafeInteger(initial)||!validClockSeconds(initial)||initial<=0||!Number.isSafeInteger(increment)||!validClockSeconds(increment))return;
  return {initial,increment};
 });
 if(parsed.some(x=>x===undefined))return {state:"unsupported"};
 return {state:"known",value:parsed[0]!};
}

/** Use only structured admitted provider data; never reverse-parse its compact
 * human label, which can be ambiguous outside its source contract. */
export function tournamentInitialClock(value:unknown):number|undefined {
 const fact=value as Fact<TimeControl>|undefined;
 if(fact?.state!=="value"||!Array.isArray(fact.value?.stages)||!fact.value.stages.length)return;
 const first=fact.value.stages[0];
 if(!first||!Number.isSafeInteger(first.initial_seconds)||!validClockSeconds(first.initial_seconds)||first.initial_seconds<=0)return;
 return first.initial_seconds;
}

export function initialClockControl(game:GameClockControl,tournament:unknown):InitialClock|undefined {
 if(game.state==="known")return {seconds:game.value.initial,source:"game"};
 if(game.state==="unsupported")return;
 const seconds=tournamentInitialClock(tournament);
 return seconds===undefined?undefined:{seconds,source:"tournament"};
}
