"use client";
import Link from "next/link";
import {Suspense} from "react";
import {useSearchParams} from "next/navigation";
import {FaChevronLeft} from "react-icons/fa";
import {safeSettingsReturn,settingsReturnLabel} from "../../lib/broadcast/settings-navigation";
import {useGamePreferences} from "../../components/hooks/useGamePreferences";
import {boardSquareSpeech,preferredMoveAnnouncement} from "../../lib/viewer/preferenceSpeech";
import {boardThemes} from "../../lib/viewer/preferences";
import {availableBoardThemes,boardThemeNames} from "../../lib/viewer/boardThemes";

function Choices<T extends string>({label,choices,value,onChange}:{label:string;choices:[T,string][];value:T;onChange:(value:T)=>void}){return <fieldset className="nv-setting-row"><legend>{label}</legend><div className="nv-setting-options">{choices.map(([id,name])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{name}</button>)}</div></fieldset>}
function SettingsPageContent(){const {prefs,patch,reset}=useGamePreferences();const query=useSearchParams();const back=safeSettingsReturn(query.get("returnTo"));const label=settingsReturnLabel(back);return <section className="nv-settings nv-event-hub"><div className="nv-settings-heading"><Link prefetch={false} href={back} className="nv-settings-back" aria-label={label} title={label}><FaChevronLeft aria-hidden="true"/></Link><h1 className="nv-page-title">Settings</h1></div>
 <section className="nv-settings-group" aria-labelledby="speech-settings"><h2 id="speech-settings">Pronunciation</h2>
 <Choices label="Piece names" choices={[["letters","P, N, R"],["full","Pawn, Knight, Rook"]]} value={prefs.pieceSpeech} onChange={pieceSpeech=>patch({pieceSpeech})}/>
 <Choices label="Board files" choices={[["short","A, B, C"],["phonetic","Anna, Bella, Cesar"]]} value={prefs.fileSpeech} onChange={fileSpeech=>patch({fileSpeech})}/>
 <Choices label="Move announcements" choices={[["compact","Concise"],["descriptive","Detailed"]]} value={prefs.moveSpeech} onChange={moveSpeech=>patch({moveSpeech})}/>
 <div className="nv-setting-row"><span id="comments-setting">Read move comments</span><button className="nv-setting-toggle" type="button" aria-labelledby="comments-setting" aria-pressed={prefs.comments} onClick={()=>patch({comments:!prefs.comments})}>{prefs.comments?"On":"Off"}</button></div>
 <div className="nv-speech-example"><strong>Example</strong><p aria-live="polite">{boardSquareSpeech("b1",{color:"white",type:"n"},prefs)}. {preferredMoveAnnouncement({ply:1,color:"w",san:"Nc3",uci:"b1c3"},prefs)}</p></div></section>
 <section className="nv-settings-group" aria-labelledby="board-settings"><h2 id="board-settings">Chessboard</h2><fieldset className="nv-setting-row"><legend>Board theme</legend><div className="nv-theme-picker">{boardThemes.map(id=><button key={id} type="button" aria-pressed={prefs.boardTheme===id} onClick={()=>patch({boardTheme:id})}><span className="nv-theme-sample" aria-hidden="true" style={{background:`conic-gradient(${availableBoardThemes[id]["--gb-sq-light"]} 25%,${availableBoardThemes[id]["--gb-sq-dark"]} 0 50%,${availableBoardThemes[id]["--gb-sq-light"]} 0 75%,${availableBoardThemes[id]["--gb-sq-dark"]} 0)`}}/><span>{boardThemeNames[id]}</span></button>)}</div></fieldset>
 <div className="nv-setting-row"><span>Pieces</span><span>GigaDiagram · offline</span></div><div className="nv-setting-row"><span id="sounds-setting">Board sounds</span><button className="nv-setting-toggle" type="button" aria-labelledby="sounds-setting" aria-pressed={prefs.sound} onClick={()=>patch({sound:!prefs.sound})}>{prefs.sound?"On":"Off"}</button></div></section>
 <button type="button" className="nv-action" onClick={reset}>Reset game settings</button></section>}

export default function SettingsPage(){return <Suspense fallback={<section className="nv-settings nv-event-hub"><h1 className="nv-page-title">Settings</h1></section>}><SettingsPageContent/></Suspense>}
