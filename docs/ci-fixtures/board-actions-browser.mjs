import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),base=process.env.NVCHESS_TEST_BASE||"http://127.0.0.1:3839";
const wait=async locator=>locator.waitFor({state:"visible",timeout:40000});
const out="test-results/nvchess-board-actions";await mkdir(out,{recursive:true});
const results=[];
for(const [name,width,height,mobile] of [["desktop",1440,900,false],["mobile",390,844,true],["compact",1024,768,false],["narrow",320,800,true]]){
 const browser=await chromium.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});
 try{
 const context=await browser.newContext({userAgent:mobile?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36",viewport:{width,height},isMobile:mobile,hasTouch:mobile,acceptDownloads:true,permissions:["clipboard-read","clipboard-write"]});
 await context.addInitScript(()=>{
  window.__nvMediaPlays=0;window.__nvAnimations=[];
  const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...args){window.__nvMediaPlays++;return play.apply(this,args)};
  const animate=Element.prototype.animate;Element.prototype.animate=function(frames,options){if(this.closest(".nv-board-surface"))window.__nvAnimations.push({duration:typeof options==="number"?options:options?.duration,at:performance.now()});return animate.call(this,frames,options)};
 });
 const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/live/fixture1/test1234?from=archive");
 const finished=page.getByRole("link").filter({hasText:/Taylor Example/});
 await wait(finished);const href=await finished.getAttribute("href");await finished.click();
 await wait(page.getByRole("article",{name:"Broadcast game"}));
 const scope=page.getByRole("region",{name:"Game board"}),trigger=page.getByRole("button",{name:"Game downloads",exact:true}),menu=page.getByRole("menu",{name:"Game downloads"});
 const open=async()=>{await trigger.click();await wait(menu)};
 const sound=()=>page.getByRole("button",{name:"Mute board sounds",exact:true});
 const silent=()=>page.getByRole("button",{name:"Enable board sounds",exact:true});
 const square=(s)=>page.getByRole("gridcell",{name:s});
 assert.equal(await scope.locator(".nv-replay button").count(),5);
 assert.equal(await scope.getByRole("button",{name:"Enter move",exact:true}).count(),0);
 assert.equal(await page.getByRole("dialog",{name:"Enter personal move"}).count(),0);
 await wait(trigger);await wait(sound());
 const triggerBox=await trigger.boundingBox();assert(triggerBox.width>=44&&triggerBox.height>=44);
 if(mobile)await page.getByRole("button",{name:"Analysis",exact:true}).click();
 const source=page.getByRole("link",{name:"Open original broadcast on Lichess"});await wait(source);assert.equal(await source.locator("svg").count(),2);
 assert.equal(await source.getAttribute("href"),"https://lichess.org/broadcast/fixture/round/test1234/game0002");if(mobile)await page.getByRole("button",{name:"Moves",exact:true}).click();
 const white=scope.locator('[data-clock-color="white"]'),black=scope.locator('[data-clock-color="black"]');
 assert.equal(await white.innerText(),"—");assert.equal(await black.innerText(),"—");assert.match(await white.getAttribute("aria-label"),/not reported/);assert.match(await black.getAttribute("aria-label"),/not reported/);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"no horizontal overflow");
 await page.screenshot({path:out+"/"+name+"-board.png",fullPage:true});
 await open();assert.equal(await trigger.getAttribute("aria-expanded"),"true");const popup=await menu.boundingBox();
 assert(popup.x>=0&&popup.y>=0&&popup.x+popup.width<=width+1&&popup.y+popup.height<=height+1,"menu fits viewport");
 assert(popup.width<=330&&popup.x<=triggerBox.x+1&&popup.x+popup.width>=triggerBox.x+triggerBox.width/2&&Math.abs(popup.y-(triggerBox.y+triggerBox.height+5))<2,"compact menu anchored or clamped to viewport");
 assert.equal(await menu.getByRole("menuitem").count(),4);
 await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.textContent),"Download FEN");
 await page.keyboard.press("Escape");assert.equal(await menu.isVisible(),false);assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("aria-label")),"Game downloads");
 await open();await page.screenshot({path:out+"/"+name+"-actions.png",fullPage:true});
 await page.mouse.click(12,height-12);assert.equal(await menu.isVisible(),false,"outside click dismisses menu");await open();
 await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
 const axe=await page.evaluate(async()=>{const r=await axe.run("#nv-board-actions",{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}));});assert.deepEqual(axe,[]);
 await menu.getByRole("menuitem",{name:"Copy FEN"}).click();await wait(page.getByText("FEN copied",{exact:true}));
 const copied=await page.evaluate(()=>navigator.clipboard.readText());assert(copied.includes(" w ")&&copied.includes("/"));
 for(const [label,filename] of [["Download FEN","position.fen"],["Official PGN","official.pgn"],["Official + personal PGN","broadcast-and-personal.pgn"]]){
  await open();const [d]=await Promise.all([page.waitForEvent("download"),menu.getByRole("menuitem",{name:label,exact:true}).click()]);
  assert.equal(d.suggestedFilename(),filename);const content=await readFile(await d.path(),"utf8");
  if(filename.endsWith(".fen"))assert.equal(content,copied+"\n");else assert(content.includes("[Result "));
 }
 await sound().click();await wait(silent());assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("nv-game-preferences-v1")).sound),false);
 await page.keyboard.press("Escape");await page.keyboard.press("ArrowUp");await page.waitForTimeout(150);
 // Cmd+B and Ctrl+B focus grid and give arrows to squares, not replay.
 for(const modifier of ["Meta","Control"]){
  await page.keyboard.press(modifier+"+b");assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("role")),"gridcell");
  const before=await page.evaluate(()=>document.activeElement?.getAttribute("aria-label"));await page.keyboard.press("ArrowRight");
  const after=await page.evaluate(()=>document.activeElement?.getAttribute("aria-label"));assert.notEqual(after,before);
  await wait(square(/E2.*white pawn/i));await page.keyboard.press(modifier==="Meta"?"Escape":"Backspace");assert.notEqual(await page.evaluate(()=>document.activeElement?.getAttribute("role")),"gridcell");
 }
 const playedBefore=await page.evaluate(()=>window.__nvMediaPlays);
 await page.keyboard.type("e2e4");await wait(square(/E4.*white pawn/i));await wait(page.getByRole("button",{name:"Promote variation"}));assert.equal(await page.evaluate(()=>window.__nvMediaPlays),playedBefore);
 if(mobile){await page.getByRole("button",{name:"Open navigation"}).click();await page.getByRole("dialog",{name:"Navigation"}).getByRole("link",{name:"Settings"}).click()}else await page.getByRole("link",{name:"Settings",exact:true}).click();
 await wait(page.getByRole("heading",{name:"Settings",exact:true}));
 const back=page.getByRole("link",{name:"Back to game"});assert.equal(await back.getAttribute("href"),href);
 const setting=page.getByRole("button",{name:"Board sounds"});assert.equal(await setting.getAttribute("aria-pressed"),"false");await setting.click();
 await page.screenshot({path:out+"/"+name+"-settings.png",fullPage:true});await back.click();await wait(square(/E4.*white pawn/i));await wait(page.getByRole("button",{name:"Promote variation"}));assert.equal(new URL(page.url()).pathname+new URL(page.url()).search,href);
 await wait(sound());await sound().click();await page.reload();await wait(silent());
 await page.keyboard.press("Escape");await page.keyboard.press("ArrowUp");await page.waitForTimeout(200);
 await page.evaluate(()=>{window.__nvAnimations=[]});await page.keyboard.press("ArrowRight");await wait(square(/D4.*white pawn/i));await page.waitForTimeout(200);
 const glides=await page.evaluate(()=>window.__nvAnimations);assert(glides.some(a=>a.duration===150),"ordinary adjacent 150ms glide");
 await page.keyboard.press("ArrowUp");await page.waitForTimeout(150);await page.emulateMedia({reducedMotion:"reduce"});await page.evaluate(()=>{window.__nvAnimations=[]});await page.keyboard.press("ArrowRight");await wait(square(/D4.*white pawn/i));await page.waitForTimeout(180);assert.equal((await page.evaluate(()=>window.__nvAnimations)).length,0,"system reduced motion");
 await page.emulateMedia({reducedMotion:"no-preference"});await page.keyboard.press("ArrowUp");await page.waitForTimeout(150);
 await page.evaluate(()=>{window.__nvAnimations=[];for(let i=0;i<3;i++)document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true,cancelable:true}))});await wait(square(/C4.*white pawn/i));await page.waitForTimeout(180);assert((await page.evaluate(()=>window.__nvAnimations)).length<=1,"rapid replay has no animation queue");
 await page.goto(base+"/settings?returnTo="+encodeURIComponent("https://example.invalid/"));await wait(page.getByRole("link",{name:"Back to broadcasts"}));
 await page.goto(base+"/live/fixture1/test1234?from=archive");const live=page.getByRole("link").filter({hasText:/Zoë Example/});await wait(live);await live.click();await wait(silent());await wait(white);
 await page.waitForFunction(()=>document.querySelector('[data-clock-color="white"] .nv-clock-time')?.textContent==="04:52"&&document.querySelector('[data-clock-color="black"] .nv-clock-time')?.textContent==="04:55");
 assert.equal(await white.innerText(),"04:52");assert.equal(await black.innerText(),"04:55");assert.match(await white.getAttribute("aria-label"),/latest provider report|stale provider report/);assert.match(await black.getAttribute("aria-label"),/last earlier move report|stale provider report/);assert.equal(await scope.locator(".nv-clock-caption").count(),0);
 const boxes=[await white.boundingBox(),await black.boundingBox()];assert(Math.abs(boxes[0].x+boxes[0].width-boxes[1].x-boxes[1].width)<2,"aligned clock right edges");
 await page.screenshot({path:out+"/"+name+"-live.png",fullPage:true});
 await page.getByRole("button",{name:"Flip board"}).click();assert((await white.boundingBox()).y<(await black.boundingBox()).y,"clock order follows orientation");await page.getByRole("button",{name:"Flip board"}).click();
 await page.keyboard.press("Escape");await page.keyboard.press("[");await wait(page.locator("#nv-clock-announcement").filter({hasText:/White clock/}));
 await page.keyboard.press("]");await wait(page.locator("#nv-clock-announcement").filter({hasText:/Black clock/}));
 await page.keyboard.press("\\");await wait(page.locator("#nv-clock-announcement").filter({hasText:/White clock.*Black clock/}));
 await page.waitForTimeout(1000);assert.equal(await white.locator(".nv-clock-time").innerText(),"04:52");
 await page.keyboard.press("ArrowUp");assert.equal(await white.innerText(),"—");assert.equal(await black.innerText(),"—");assert.match(await white.getAttribute("aria-label"),/not reported/);assert.match(await black.getAttribute("aria-label"),/not reported/);
 await page.keyboard.press("ArrowRight");assert.equal(await white.innerText(),"04:58");assert.equal(await black.innerText(),"—");assert.match(await white.getAttribute("aria-label"),/recorded at viewed position/);assert.match(await black.getAttribute("aria-label"),/not reported/);const rec=await white.boundingBox();assert.equal(rec.width,boxes[0].width);assert.equal(rec.height,boxes[0].height);await wait(page.getByRole("button",{name:"Return to Live"}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"no horizontal overflow while behind");await page.screenshot({path:out+"/"+name+"-behind.png",fullPage:true});await page.getByRole("button",{name:"Return to Live"}).click();await page.waitForFunction(()=>document.querySelector('[data-clock-color="white"] .nv-clock-time')?.textContent==="04:52");
 // Simulate a stale copy of the authored localhost provider fixture: only
 // non-text outline changes; observed value and accessible status remain.
 await page.route("**/api/broadcasts/round-data/test1234",async route=>{
  const response=await route.fetch();const data=await response.json();await route.fulfill({response,json:{...data,stale:true}});
 });
 await page.reload();await page.waitForFunction(()=>document.querySelector('[data-clock-color="white"]')?.getAttribute("data-clock-status")==="stale");
 assert.equal(await white.innerText(),"04:52");assert.equal(await black.innerText(),"04:55");assert.match(await white.getAttribute("aria-label"),/stale provider report/);
 assert.equal(await white.evaluate(el=>getComputedStyle(el).borderTopStyle),"dashed");assert.equal(await black.evaluate(el=>getComputedStyle(el).borderTopStyle),"dashed");
 const stale=await white.boundingBox();assert.equal(stale.width,boxes[0].width);assert.equal(stale.height,boxes[0].height);
 await page.screenshot({path:out+"/"+name+"-stale.png",fullPage:true});
 assert.deepEqual(errors,[],"uncaught page errors");
 results.push({name,popup,triggerBox,axe,glides,clockBoxes:boxes,returnTo:href});console.log(name+" PASS");
 }finally{await browser.close()}
}
await writeFile(out+"/receipt.json",JSON.stringify(results,null,2)+"\n");
