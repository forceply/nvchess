import {canonicalClockFen,validClockSeconds,type ProviderClockSnapshot} from "../broadcast/provider-clocks";
import type {ClockSamples} from "./pgnParser";
import type {BoardColor} from "./nvAnnouncer";
export type ClockDisplay={seconds?:number;status:"reported"|"recorded"|"last-report"|"stale"|"unavailable"|"analysis"};
type Input={fen:string;ply:number;samples?:ClockSamples;kind:"official"|"personal"|"detached";preview:boolean;live:boolean;following:boolean;latest:boolean;
 providerClock?:ProviderClockSnapshot;snapshotObservedAt?:string;snapshotStale:boolean;provider:"lichess"|"chess.com"|undefined;now:number};
export const CLOCK_SHORTCUTS:Record<string,BoardColor|"both">={"[":"white","]":"black","\\":"both"};
const maxAge=(provider:Input["provider"])=>provider==="chess.com"?90_000:30_000;
export function clockSnapshotStale(observedAt:string|undefined,provider:Input["provider"],now:number):boolean{
 const t=observedAt?Date.parse(observedAt):NaN;
 return !Number.isFinite(t)||t>now+5000||now-t>maxAge(provider);
}
export function displayedClock(input:Input,color:BoardColor):ClockDisplay{
 if(input.preview||input.kind==="personal")return {status:"analysis"};
 const atCurrentOfficial=input.kind==="official"&&input.latest&&(!input.live||input.following);
 const stale=input.live&&input.following&&input.latest&&(input.snapshotStale||clockSnapshotStale(input.snapshotObservedAt,input.provider,input.now));
 const sidecar=input.providerClock;
 if(atCurrentOfficial&&sidecar?.provider==="chess.com"&&input.provider==="chess.com"&&
    canonicalClockFen(input.fen)===sidecar.fen&&validClockSeconds(sidecar[color])){
   // Room values are observed snapshots, never proof a clock is running.
   return {seconds:sidecar[color],status:stale||sidecar.cached||clockSnapshotStale(sidecar.observedAt,"chess.com",input.now)&&input.live?"stale":input.live?"reported":"recorded"};
 }
 const sample=input.samples?.[color];
 if(!sample||!validClockSeconds(sample.seconds)||!Number.isSafeInteger(sample.reportedAtPly)||sample.reportedAtPly>input.ply)return {status:"unavailable"};
 return {seconds:sample.seconds,status:stale?"stale":input.ply-sample.reportedAtPly>1?"last-report":input.live&&input.following&&input.latest?"reported":"recorded"};
}
export function clockText(value:ClockDisplay):string{
 if(value.seconds===undefined)return "—";
 const sec=Math.floor(value.seconds),h=Math.floor(sec/3600),m=Math.floor(sec/60)%60,s=sec%60;
 return h? h+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0"):String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
}
export function clockAnnouncement(color:BoardColor,value:ClockDisplay):string{
 const who=color==="white"?"White":"Black";
 if(value.seconds===undefined)return who+" clock "+(value.status==="analysis"?"not applicable in personal analysis":"not reported");
 const whole=Math.floor(value.seconds),h=Math.floor(whole/3600),m=Math.floor(whole/60)%60,s=whole%60;
 const parts=[h? h+(h===1?" hour":" hours"):"",m?m+(m===1?" minute":" minutes"):"",s+(s===1?" second":" seconds")].filter(Boolean).join(", ");
 const suffix={reported:"latest provider report",recorded:"recorded at viewed position","last-report":"last earlier move report",stale:"stale provider report",analysis:"analysis",unavailable:"not reported"}[value.status];
 return who+" clock "+parts+", "+suffix;
}
