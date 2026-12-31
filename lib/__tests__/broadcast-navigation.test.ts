import {broadcastParent,originFromPath,validOrigin,withBrowseOrigin} from "../broadcast/navigation";
describe("contextual broadcast parent",()=>{
 test("category origin takes precedence over an event changing status",()=>{
   expect(broadcastParent("/live/event","live","finished")).toEqual({href:"/",label:"Back to broadcasts"});
   expect(broadcastParent("/live/event","archive","live")?.href).toBe("/archive");
 });
 test("direct deep link uses known category and safe live fallback",()=>{
   expect(broadcastParent("/live/event",undefined,"finished")?.href).toBe("/archive");
   expect(broadcastParent("/live/event",undefined,"upcoming")?.href).toBe("/future");
   expect(broadcastParent("/live/event")?.href).toBe("/");
   expect(broadcastParent("/about")).toBeUndefined();
 });
 test("round, match and game preserve origin and explicit match parent",()=>{
   expect(broadcastParent("/live/chesscom%3Ae/r","archive")).toEqual({href:"/live/chesscom%3Ae?from=archive",label:"Back to tournament"});
   expect(broadcastParent("/live/e/r/match/2","archive")?.href).toBe("/live/e/r?from=archive");
   expect(broadcastParent("/live/e/r/g","archive",undefined,"2")?.href).toBe("/live/e/r/match/2?from=archive");
   expect(broadcastParent("/live/e/r/g","archive",undefined,"../../")?.href).toBe("/live/e/r?from=archive");
   expect(withBrowseOrigin("/live/e/r/g","archive","2")).toBe("/live/e/r/g?from=archive&match=2");
   expect(validOrigin("https://evil.test")).toBeUndefined();
   expect(originFromPath("/future")).toBe("upcoming");
 });
});
