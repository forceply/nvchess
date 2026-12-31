"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {DEFAULT_GAME_PREFERENCES,GAME_PREFERENCES_KEY,validatePreferences,type GamePreferences} from "../../lib/viewer/preferences";
const eventName="nv-game-preferences";
function read():GamePreferences{try{return validatePreferences(JSON.parse(localStorage.getItem(GAME_PREFERENCES_KEY)||"null"))}catch{return DEFAULT_GAME_PREFERENCES}}
export function useGamePreferences(){
 const [prefs,setPrefs]=useState(DEFAULT_GAME_PREFERENCES);const current=useRef(prefs);
 useEffect(()=>{const update=()=>{const next=read();current.current=next;setPrefs(next)};update();window.addEventListener(eventName,update);window.addEventListener("storage",update);return()=>{window.removeEventListener(eventName,update);window.removeEventListener("storage",update)}},[]);
 const patch=useCallback((change:Partial<GamePreferences>)=>{const next=validatePreferences({...current.current,...change});current.current=next;setPrefs(next);try{localStorage.setItem(GAME_PREFERENCES_KEY,JSON.stringify(next));window.dispatchEvent(new Event(eventName))}catch{/* preferences remain active in this view even if storage is denied */}},[]);
 return {prefs,patch,reset:()=>patch(DEFAULT_GAME_PREFERENCES)};
}
