import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const base=process.env.NVCHESS_TEST_BASE||"http://127.0.0.1:3839",out="test-results/nvchess-clock-archive-settings";
const wait=async locator=>locator.waitFor({state:"visible",timeout:30000});
await mkdir(out,{recursive:true});const receipts=[];
for(const [name,width,height,mobile] of [["wide",1920,999,false],["desktop",1440,900,false],["compact",1024,768,false],["mobile",390,844,true],["narrow",320,800,true]]){
 const browser=await chromium.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});
 try{
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"no document overflow");
 await page.goto(base+"/live/fixture1/test1234?from=live");
 const game=page.getByRole("link",{name:/Game 1.*Zoë Example/});await wait(game);const gameHref=await game.getAttribute("href");await game.click();
 const white=page.locator('[data-clock-color=white]'),black=page.locator('[data-clock-color=black]');
 const expectClocks=async(w,b)=>{await page.waitForFunction(([w,b])=>document.querySelector('[data-clock-color=white]')?.innerText===w&&document.querySelector('[data-clock-color=black]')?.innerText===b,[w,b],{timeout:20000});await noOverflow()};
 await expectClocks("04:52","04:55");
 assert.equal(await white.getAttribute("data-clock-emphasis"),"live-turn");assert.equal(await black.getAttribute("data-clock-emphasis"),"neutral");
 const appearance=()=>page.evaluate(()=>{
  const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
  const lum=s=>rgb(s).map(c=>{const x=c/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((v,c,i)=>v+[.2126,.7152,.0722][i]*c,0);
  return [...document.querySelectorAll(".nv-player-strip .nv-clock")].map(e=>{const style=getComputedStyle(e),bg=lum(style.backgroundColor),fg=lum(style.color),rect=e.getBoundingClientRect();return {color:e.getAttribute("data-clock-color"),bg,fg,contrast:(Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05),width:rect.width,height:rect.height,transition:style.transitionDuration,emphasis:e.getAttribute("data-clock-emphasis"),text:e.innerText};});
 });
 const verifyColors=async()=>{const a=await appearance(),w=a.find(x=>x.color==="white"),b=a.find(x=>x.color==="black");assert(w.bg>b.bg&&w.fg<b.fg&&a.every(x=>x.contrast>=4.5));assert.equal(w.width,b.width);assert.equal(w.height,b.height);return a};
 const live=await verifyColors();await page.screenshot({path:out+"/"+name+"-live-clocks.png",fullPage:true});
 await page.getByRole("button",{name:"Flip board"}).click();assert.equal((await appearance())[0].color,"white");assert.equal(await white.getAttribute("data-clock-emphasis"),"live-turn");await page.getByRole("button",{name:"Flip board"}).click();
 await page.emulateMedia({colorScheme:"dark"});await page.waitForTimeout(180);const dark=await verifyColors();await page.screenshot({path:out+"/"+name+"-dark-clocks.png",fullPage:true});
 await page.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});assert((await appearance()).every(x=>x.transition==="0s"));
 await page.getByRole("button",{name:"First position",exact:true}).click();await expectClocks("—","—");assert.equal(await white.getAttribute("data-clock-emphasis"),"neutral");assert.equal(await black.getAttribute("data-clock-emphasis"),"neutral");
 // Settings uses the same header, with real origin and preserved game state.
 if(mobile){await page.getByRole("button",{name:"Open navigation"}).click();await page.getByRole("dialog",{name:"Navigation"}).getByRole("link",{name:"Settings",exact:true}).click()}
 else await page.getByRole("link",{name:"Settings",exact:true}).click();
 const settingsBack=page.locator(".nv-header").getByRole("link",{name:"Back to game"});await wait(settingsBack);assert.equal(await settingsBack.getAttribute("href"),gameHref);
 assert.equal(await page.locator(".nv-header .nv-context-title").innerText(),"Settings");
 assert.equal(await page.locator(".nv-settings-heading,.nv-settings h1.nv-page-title").count(),0);
 await noOverflow();await page.screenshot({path:out+"/"+name+"-settings.png",fullPage:true});
 await settingsBack.press("Enter");await expectClocks("—","—");
 // Change only the synthetic game payload, never provider or official corpus.
 let scenario="unknown";
 await page.route("**/api/broadcasts/round-data/test1234",async route=>{
  const response=await route.fetch(),body=await response.json();
  body.games=body.games.map((g,i)=>{
   if(i!==0)return g;
   const tags=g.pgn.split(/\r?\n\r?\n/)[0];
   const time=scenario==="explicit"||scenario==="started"?'\n[TimeControl "900+10"]':scenario==="corrupt"?'\n[TimeControl "900x"]':"";
   return {...g,pgn:tags+time+"\n\n"+(scenario==="started"?"1. e4 {[%clk 0:14:58]} *":"*"),result:"*"};
  });await route.fulfill({response,json:body});
 });
 // Actual server fixture tournament is explicit 90 min + 30 sec / move.
 scenario="tournament";await page.reload();await expectClocks("1:30:00","1:30:00");
 assert.match(await white.getAttribute("aria-label"),/initial tournament time control, not a running clock/);
 assert.equal(await white.getAttribute("data-clock-emphasis"),"neutral");
 scenario="explicit";await page.reload();await expectClocks("15:00","15:00");assert.match(await black.getAttribute("aria-label"),/initial game time control/);const initial=await verifyColors();await page.screenshot({path:out+"/"+name+"-initial.png",fullPage:true});
 scenario="corrupt";await page.reload();await expectClocks("—","—");
 scenario="started";await page.reload();await expectClocks("14:58","—");assert.equal(await black.getAttribute("data-clock-emphasis"),"neutral");
 await page.getByRole("button",{name:"First position",exact:true}).click();await expectClocks("—","—");
 await page.unroute("**/api/broadcasts/round-data/test1234");
 // Direct safe settings fallback, and real archive URL back target.
 await page.goto(base+"/settings?returnTo="+encodeURIComponent("https://example.invalid/"));await wait(page.locator(".nv-header").getByRole("link",{name:"Back to broadcasts"}));
 assert.equal(await page.locator(".nv-header").getByRole("link",{name:"Back to broadcasts"}).getAttribute("href"),"/");
 // Actual API size bounds: no provider or database contact in fixture mode.
 const malformed=await (await page.request.get(base+"/api/broadcasts/archive?page=2x&limit=500")).json();assert.equal(malformed.page,1);assert.equal(malformed.limit,100);
 const synthetic=await (await page.request.get(base+"/api/broadcasts/archive?limit=20")).json();const fixture=synthetic.items[0];
 const corpus=Array.from({length:125},(_,i)=>({...fixture,tour:{...fixture.tour,id:"archive-fixture-"+(i+1),name:"Synthetic "+(i<104?"Alpha":"Beta")+" event "+String(i+1).padStart(3,"0")}}));
 const requested=[];
 await page.route("**/api/broadcasts/archive?*",async route=>{
  const url=new URL(route.request().url()),search=url.searchParams.get("search")||"",p=Number(url.searchParams.get("page")||1),limit=Number(url.searchParams.get("limit")||20);
  requested.push({search,p,limit});const filtered=corpus.filter(x=>x.tour.name.toLowerCase().includes(search.toLowerCase()));
  await route.fulfill({json:{items:filtered.slice((p-1)*limit,p*limit),page:p,limit,totalCount:filtered.length,totalPages:Math.max(1,Math.ceil(filtered.length/limit)),source:"authored-browser-fixture"}});
 });
 await page.goto(base+"/archive?search=Alpha&page=3");const current=page.locator(".nv-archive-pagination [aria-current=page]").filter({visible:true});await wait(current);assert.equal((await current.innerText()).trim(),"3");
 assert.equal(await page.getByRole("combobox",{name:"Archived tournaments per page"}).inputValue(),"20");assert.equal(await page.getByText(/Showing .* archived tournaments/).count(),0);
 await noOverflow();await page.locator(".nv-archive-pagination").scrollIntoViewIfNeeded();await page.screenshot({path:out+"/"+name+"-pagination.png"});
 const next=page.getByRole("link",{name:"Go to next page"});assert.match(await next.getAttribute("href"),/search=Alpha&page=4/);await next.click();await page.waitForFunction(()=>location.search.includes("page=4"));await page.waitForFunction(()=>[...document.querySelectorAll(".nv-archive-pagination [aria-current=page]")].some(e=>e.getClientRects().length&&e.textContent.trim()==="4"));await noOverflow();
 await page.goBack();await page.waitForFunction(()=>[...document.querySelectorAll(".nv-archive-pagination [aria-current=page]")].some(e=>e.getClientRects().length&&e.textContent.trim()==="3"));
 await page.goForward();await page.waitForFunction(()=>[...document.querySelectorAll(".nv-archive-pagination [aria-current=page]")].some(e=>e.getClientRects().length&&e.textContent.trim()==="4"));
 const size=page.getByRole("combobox",{name:"Archived tournaments per page"});await size.selectOption("50");await page.waitForFunction(()=>location.search.includes("limit=50")&&!location.search.includes("page="));await page.waitForFunction(()=>[...document.querySelectorAll(".nv-archive-pagination [aria-current=page]")].some(e=>e.getClientRects().length&&e.textContent.trim()==="1"));assert(requested.some(x=>x.search==="Alpha"&&x.p===1&&x.limit===50));
 assert.equal(await page.getByRole("link",{name:"Go to previous page"}).count(),0);
 await page.getByRole("button",{name:"Open search",exact:true}).click();const search=page.getByRole("searchbox");await wait(search);assert.equal(await search.inputValue(),"Alpha");await search.fill("Beta");await search.press("Enter");await page.waitForFunction(()=>location.search.includes("search=Beta"));await wait(page.getByText("Synthetic Beta event 105",{exact:true}));assert.equal(await page.locator(".nv-archive-pagination").count(),0);
 await search.fill("none");await search.press("Enter");await page.waitForFunction(()=>document.querySelector(".nv-archive-toolbar [role=status]")?.textContent.includes("No tournaments found"));
 await search.press("Escape");await noOverflow();
 await page.goto(base+"/archive?search=Alpha&page=99&limit=50");await page.waitForFunction(()=>location.search.includes("page=3"));await wait(current);assert.equal((await current.innerText()).trim(),"3");assert.equal(await page.getByRole("link",{name:"Go to next page"}).count(),0);
 await noOverflow();assert.deepEqual(errors,[]);
 receipts.push({name,width,live,dark,initial,requested});console.log(name+" PASS");
 }finally{await browser.close()}
}
await writeFile(out+"/receipt.json",JSON.stringify(receipts,null,2)+"\n");
