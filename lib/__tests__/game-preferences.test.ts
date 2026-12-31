import {describe,it,expect} from "@jest/globals";
import {DEFAULT_GAME_PREFERENCES,validatePreferences} from "../viewer/preferences";
import {boardSquareSpeech,preferredMoveAnnouncement,sanSpeech,preferenceBoardDescription,numberedSpeech,pvSpeech} from "../viewer/preferenceSpeech";
import {availableBoardThemes} from "../viewer/boardThemes";
const phonetic={...DEFAULT_GAME_PREFERENCES,fileSpeech:"phonetic" as const,pieceSpeech:"letters" as const};
describe("persisted accessible presentation contracts",()=>{
 it("sanitizes unknown preferences without changing valid independent values",()=>{
  expect(validatePreferences({boardTheme:"external",pieceSpeech:"bad",comments:1,sound:false,fileSpeech:"phonetic"})).toEqual({...DEFAULT_GAME_PREFERENCES,sound:false,fileSpeech:"phonetic"});
  expect(validatePreferences(null)).toEqual(DEFAULT_GAME_PREFERENCES);
 });
 it("uses BlindBase phonetic names and independently configured pieces on occupied and empty squares",()=>{
  expect(boardSquareSpeech("d2",{color:"white",type:"p"},DEFAULT_GAME_PREFERENCES)).toBe("D2 white pawn");
  expect(boardSquareSpeech("h8",{color:"black",type:"r"},phonetic)).toBe("Hector 8 black R");
  expect(boardSquareSpeech("b1",{color:"white",type:"n"},phonetic)).toBe("Bella 1 white N");
  expect(boardSquareSpeech("e4",null,phonetic)).toBe("Eva 4");
  expect(preferenceBoardDescription("4k3/8/8/8/8/8/8/R3K3 w - - 0 1",phonetic).white).toEqual(["K at Eva 1","R at Anna 1"]);
 });
 it("preserves independently selected move speech and comments, including capture, promotion and castling",()=>{
  expect(sanSpeech("Nbd2",phonetic)).toBe("N Bella David 2");
  expect(sanSpeech("axb8=Q+",phonetic)).toBe("Anna captures Bella 8 promotes to Q check");
  expect(sanSpeech("O-O-O",phonetic)).toBe("Castles long");
  expect(numberedSpeech("Bb5",5,"black",DEFAULT_GAME_PREFERENCES)).toBe("3. Bishop b5");
  expect(pvSpeech("3... Bb5 4. Nf3",phonetic)).toBe("3... B Bella 5 4. N Felix 3");
  const args={ply:3,color:"w" as const,san:"Nf3",uci:"g1f3",comments:["Development"]};
  expect(preferredMoveAnnouncement(args,phonetic)).toBe("2. White N from Gustav 1 to Felix 3 Development");
  expect(preferredMoveAnnouncement(args,{...phonetic,moveSpeech:"compact",comments:false})).toBe("2. N Felix 3");
 });
 it("ships only offline CSS themes with expected colors",()=>{
  expect(availableBoardThemes.blue["--gb-sq-dark"]).toBe("#8ca2ad");
  expect(availableBoardThemes.highContrast["--gb-sq-dark"]).toBe("#000000");
  expect(Object.values(availableBoardThemes).every(t=>Object.values(t).every(v=>!v.includes("https://")))).toBe(true)
 });
});
