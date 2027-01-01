import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const base=process.env.NVCHESS_TEST_BASE||"http://127.0.0.1:3839",out="test-results/nvchess-brand-status-empty";
const agents={desktop:"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36",mobile:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1"};
const wait=async locator=>locator.waitFor({state:"visible",timeout:30000});await mkdir(out,{recursive:true});const receipts=[];let firstReceipt;
const launch=()=>chromium.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});
for(const [name,width,height,mobile] of [["wide",1920,999,false],["desktop",1440,900,false],["compact",1024,768,false],["mobile",390,844,true],["narrow",320,800,true]]){
 const browser=await launch();try{
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?agents.mobile:agents.desktop});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"document overflow");
 const responses=await Promise.all([page.request.get(base+"/api/broadcasts?scope=current"),page.request.get(base+"/api/broadcasts?scope=current&refresh=1"),page.request.get(base+"/api/broadcasts?status=live")]);
 assert(responses.every(r=>r.status()===200));const observed=[...new Set(responses.map(r=>r.headers()["x-nvchess-observed-at"]))].sort();assert(observed.length<=2);if(observed.length===2)assert(Date.parse(observed[1])-Date.parse(observed[0])>=60_000);
 for(const r of responses){const h=r.headers();assert.equal(h["x-nvchess-last-successful-at"],h["x-nvchess-observed-at"]);assert(Date.parse(h["x-nvchess-refresh-after"])-Date.parse(h["x-nvchess-observed-at"])>=60_000)}
 const actualResponse=page.waitForResponse(r=>r.url().includes("/api/broadcasts?scope=current")&&r.status()===200);
 await page.goto(base+"/");await wait(page.getByText("Synthetic accessibility fixture",{exact:true}));const footer=page.locator(".nv-footer"),timestamp=footer.locator("time"),refresh=footer.locator(".nv-footer-refresh");await wait(timestamp);
 const h=await (await actualResponse).allHeaders(),successful=h["x-nvchess-last-successful-at"],after=h["x-nvchess-refresh-after"];assert.equal(successful,h["x-nvchess-observed-at"]);assert(Date.parse(after)-Date.parse(successful)>=60_000);firstReceipt??={successful,after};
 await page.waitForFunction(t=>document.querySelector(".nv-footer time")?.getAttribute("datetime")===t,successful);assert(!await page.getByText("Catalogue checked.",{exact:true}).count());if(Date.now()+500<Date.parse(after))assert(await refresh.isDisabled());
 const footerGeometry=await footer.evaluate(e=>{const rect=x=>{const r=x.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,width:r.width,height:r.height}};return {footer:rect(e),left:rect(e.querySelector(".nv-footer-leading")),center:rect(e.querySelector(".nv-footer-catalogue")),right:rect(e.querySelector(".nv-footer-brand"))}});
 assert(footerGeometry.left.right<=footerGeometry.center.x+1&&footerGeometry.center.right<=footerGeometry.right.x+1,"footer nonoverlap");await noOverflow();
 const visibleLogo=()=>page.locator(".nv-footer-nvchess img").evaluateAll(imgs=>imgs.filter(i=>i.getClientRects().length).map(i=>({src:i.getAttribute("src"),loaded:i.complete&&i.naturalWidth>0})));
 const light=await visibleLogo();assert.equal(light.length,1);assert(light[0].loaded&&light[0].src.includes(mobile?"mark-light":"lockup-light"));
 const mainLogo=await page.locator(".nv-header .nv-brand img").evaluateAll(imgs=>imgs.filter(i=>i.getClientRects().length).map(i=>i.getAttribute("src")));if(width>360){assert.equal(mainLogo.length,1);assert(mainLogo[0].includes(mobile?"mark-light":"lockup-light"))}
 await page.screenshot({path:out+"/"+name+"-light.png",fullPage:true});await page.emulateMedia({colorScheme:"dark"});const dark=await visibleLogo();assert.equal(dark.length,1);assert(dark[0].src.includes(mobile?"mark-dark":"lockup-dark"));await page.screenshot({path:out+"/"+name+"-dark.png",fullPage:true});await page.emulateMedia({colorScheme:"light"});
 for(const [path,title] of [["/","Synthetic accessibility fixture"],["/future","Synthetic upcoming championship"]]){
  await page.goto(base+path);await wait(page.getByText(title,{exact:true}));await page.getByRole("button",{name:"Open search",exact:true}).click();await page.getByRole("searchbox").fill("nonexistent tournament 123");await wait(page.locator(".nv-empty-state").getByText("No matching broadcasts",{exact:true}));assert.equal(await page.locator(".nv-empty-state svg").count(),1);if(path==="/")await page.screenshot({path:out+"/"+name+"-empty-live.png",fullPage:true});await page.getByRole("searchbox").press("Escape");
 }
 await page.route("**/api/broadcasts/archive?*",async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,1200));await route.fulfill({response})});
 await page.goto(base+"/archive");const loading=page.locator('.nv-loading:has(.sr-only:text-is("Loading archive"))');await wait(loading);assert.equal(await loading.locator(".nv-spinner-ring").count(),1);assert.equal(await loading.locator(".sr-only").innerText(),"Loading archive");assert.equal(await loading.evaluate(e=>[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).length),0);
 await page.emulateMedia({reducedMotion:"reduce"});assert.equal(await loading.locator(".nv-spinner-ring").evaluate(e=>getComputedStyle(e).animationName),"none");await page.screenshot({path:out+"/"+name+"-loading.png",fullPage:true});await page.emulateMedia({reducedMotion:"no-preference"});await wait(page.getByText("Synthetic archived championship",{exact:true}));assert.equal(await page.locator(".nv-footer-refresh").count(),0);
 await page.getByRole("button",{name:"Open search",exact:true}).click();await page.getByRole("searchbox").fill("nonexistent tournament 123");await page.getByRole("searchbox").press("Enter");await wait(page.locator(".nv-empty-state").getByText("No matching broadcasts",{exact:true}));await noOverflow();await page.unroute("**/api/broadcasts/archive?*");
 await page.route("**/api/broadcasts/round-data/test1234",async route=>{const response=await route.fetch(),body=await response.json();await route.fulfill({response,json:{...body,games:[]}})});
 await page.goto(base+"/live/fixture1/test1234?from=live");const empty=page.locator(".nv-empty-state");await wait(empty.getByText("No games yet",{exact:true}));assert.equal(await page.getByRole("button",{name:"Go Back"}).count(),0);await wait(page.locator(".nv-header").getByRole("link",{name:"Back to tournament"}));
 const center=await empty.locator('[role=status]').evaluate(el=>{const r=el.getBoundingClientRect(),m=document.querySelector(".nv-main").getBoundingClientRect();return {actual:(r.top+r.bottom)/2,expected:(m.top+m.bottom)/2,height:m.height}});assert(Math.abs(center.actual-center.expected)<=30,"dedicated empty round centered in available content");
 await page.screenshot({path:out+"/"+name+"-empty-round.png",fullPage:true});await noOverflow();await page.unroute("**/api/broadcasts/round-data/test1234");
 await page.goto(base+"/live/fixture1?from=live&view=standings");const participant=page.getByRole("searchbox",{name:/Find team|Find player/});await wait(participant);await participant.fill("nonexistent player 123");await wait(page.locator(".nv-empty-state").getByText("No matching entries",{exact:true}));assert.equal(await page.locator(".nv-standings-table:visible").count(),0);await page.screenshot({path:out+"/"+name+"-empty-player-search.png",fullPage:true});
 await page.route("**/api/broadcasts/fixture1/results?view=*",async route=>{const response=await route.fetch(),body=await response.json();if(body.snapshot?.view){const view=body.snapshot.view;if(view.kind==="standings"||view.kind==="starting_list")view.rows=[];if(view.kind==="pairings"||view.kind==="schedule")view.rounds=[];}await route.fulfill({response,json:body})});
 for(const [view,label] of [["standings","No published entries"],["starting_list","No published entries"],["pairings","No published pairings"],["schedule","No published schedule"]]){await page.goto(base+"/live/fixture1?from=live&view="+view);await wait(page.locator(".nv-empty-state").getByText(label,{exact:true}));await noOverflow()}
 await page.unroute("**/api/broadcasts/fixture1/results?view=*");
 if(name==="wide"){
  await page.clock.install({time:new Date()});
  const currentReceipt=page.waitForResponse(r=>r.url().includes("/api/broadcasts?scope=current")&&r.status()===200);
  await page.goto(base+"/");await wait(page.getByText("Synthetic accessibility fixture",{exact:true}));
  const currentHeaders=await (await currentReceipt).allHeaders(),before=currentHeaders["x-nvchess-last-successful-at"];
  await page.waitForFunction(t=>document.querySelector(".nv-footer time")?.getAttribute("datetime")===t,before);
  await page.route("**/api/broadcasts?scope=current&refresh=1",async route=>{await new Promise(r=>setTimeout(r,700));await route.fulfill({status:502,json:{error:"fixture failure"}})});
  const uiNow=await page.evaluate(()=>Date.now());await page.clock.fastForward(Math.max(0,Date.parse(currentHeaders["x-nvchess-refresh-after"])-uiNow+150));
  await page.waitForFunction(()=>!document.querySelector(".nv-footer-refresh")?.disabled);await refresh.click();await page.waitForFunction(()=>document.querySelector(".nv-footer-refresh")?.getAttribute("data-busy")==="true");assert.equal(await refresh.locator("svg").evaluate(e=>getComputedStyle(e).animationName),"nv-rotate");
  await page.waitForFunction(()=>document.querySelector(".nv-footer-refresh")?.getAttribute("data-busy")==="false");assert.equal(await timestamp.getAttribute("datetime"),before);await wait(footer.getByRole("img",{name:"Catalogue unavailable"}));assert.equal(await page.getByText("Catalogue checked.",{exact:true}).count(),0)
 }
 assert.deepEqual(errors,[]);receipts.push({name,width,successful,footerGeometry,light,dark,center});console.log(name+" PASS");
 }finally{await browser.close()}
}
const browser=await launch();try{
 const page=await browser.newPage({userAgent:agents.desktop});const delay=Date.parse(firstReceipt.after)-Date.now()+500;if(delay>0)await new Promise(r=>setTimeout(r,delay));
 let fresh;for(const pause of [0,900,1800,3000]){if(pause)await new Promise(r=>setTimeout(r,pause));const r=await page.request.get(base+"/api/broadcasts?scope=current&refresh=1");assert.equal(r.status(),200);const t=r.headers()["x-nvchess-last-successful-at"];if(t&&t>firstReceipt.successful){fresh=t;break}}
 assert(fresh&&Date.parse(fresh)-Date.parse(firstReceipt.successful)>=60_000,"actual fresh shared observation after cooldown");receipts.push({serverCooldown:firstReceipt,observedAfter:fresh});
}finally{await browser.close()}
await writeFile(out+"/receipt.json",JSON.stringify(receipts,null,2)+"\n");
