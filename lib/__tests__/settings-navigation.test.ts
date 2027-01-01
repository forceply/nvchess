import {describe,it,expect,jest} from "@jest/globals";
import {safeSettingsReturn,settingsHref,settingsReturnLabel,retainGameForSettings,takeGameSettingsSnapshot,discardSettingsSnapshotOutside} from "../broadcast/settings-navigation";
import type {Workspace} from "../viewer/workspace";
describe("safe Settings route and same-tab game handoff",()=>{
 it("keeps exact internal tournament/game query and never redirects to external or recursive routes",()=>{
   const path="/live/chesscom%3Aevent/chesscom%3Aevent%3A1/game-abc";
   const query="from=archive&match=2";
   const href=settingsHref(path,query);
   expect(new URL(href,"https://nvchess.invalid").searchParams.get("returnTo")).toBe(path+"?"+query);
   expect(safeSettingsReturn(path+"?"+query)).toBe(path+"?"+query);
   expect(settingsReturnLabel(path)).toBe("Back to game");
   expect(safeSettingsReturn("/live/t/r/match/3?from=live")).toBe("/live/t/r/match/3?from=live");
   for(const v of [null,"https://evil.invalid","//evil.invalid","/\\evil.invalid","/%2fevil.invalid","/live/t/%2fetc","/live/t/../settings","/live/t/%2e%2e/settings","/settings","/api/private","/about#frag","/bogus","/live/t/r/match/invalid","/live/t/evil%00"]){
     expect(safeSettingsReturn(v)).toBe("/");
   }
   expect(settingsHref("/settings","returnTo=%2Farchive")).toBe("/settings?returnTo=%2Farchive");
 });
 it("only restores exact game/private same-tab state once and discards unrelated routes",()=>{
   const workspace={gameKey:"game-key",current:"p:2"} as Workspace,origin="/live/t/r/g?from=archive";
   const snap={origin,gameKey:"game-key",workspace,orientation:"black" as const,pane:"analysis" as const};
   retainGameForSettings(snap);
   discardSettingsSnapshotOutside("/settings","/settings?returnTo=x");
   expect(takeGameSettingsSnapshot(origin,"wrong")).toBeUndefined();
   expect(takeGameSettingsSnapshot("/live/t/r/other","game-key")).toBeUndefined();
   expect(takeGameSettingsSnapshot(origin,"game-key")).toMatchObject(snap);
   expect(takeGameSettingsSnapshot(origin,"game-key")).toBeUndefined();
   retainGameForSettings(snap);discardSettingsSnapshotOutside("/archive","/archive");
   expect(takeGameSettingsSnapshot(origin,"game-key")).toBeUndefined();
   const clock=jest.spyOn(Date,"now").mockReturnValue(1000);
   try{retainGameForSettings(snap);clock.mockReturnValue(1000+16*60*1000);
    expect(takeGameSettingsSnapshot(origin,"game-key")).toBeUndefined();
   }finally{clock.mockRestore();}
 });
});
