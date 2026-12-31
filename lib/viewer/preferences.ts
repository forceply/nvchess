export const boardThemes=["brown","blue","green","highContrast","newspaper"] as const;
export type BoardTheme=typeof boardThemes[number];
export type GamePreferences={pieceSpeech:"full"|"letters";fileSpeech:"short"|"phonetic";moveSpeech:"descriptive"|"compact";comments:boolean;sound:boolean;boardTheme:BoardTheme};
export const DEFAULT_GAME_PREFERENCES:GamePreferences={pieceSpeech:"full",fileSpeech:"short",moveSpeech:"descriptive",comments:true,sound:true,boardTheme:"brown"};
export const GAME_PREFERENCES_KEY="nv-game-preferences-v1";
export function validatePreferences(value:unknown):GamePreferences{
 const obj=value&&typeof value==="object"?value as Record<string,unknown>:{};
 return {pieceSpeech:obj.pieceSpeech==="letters"?"letters":"full",fileSpeech:obj.fileSpeech==="phonetic"?"phonetic":"short",moveSpeech:obj.moveSpeech==="compact"?"compact":"descriptive",comments:typeof obj.comments==="boolean"?obj.comments:true,sound:typeof obj.sound==="boolean"?obj.sound:true,boardTheme:boardThemes.includes(obj.boardTheme as BoardTheme)?obj.boardTheme as BoardTheme:"brown"};
}
