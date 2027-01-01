import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const base=process.env.NVCHESS_TEST_BASE||"http://127.0.0.1:3839";
const out="test-results/nvchess-list-search";
await mkdir(out,{recursive:true});
const wait=async locator=>locator.waitFor({state:"visible",timeout:30000});
const receipts=[];
for(const [name,width,height,mobile] of [["wide",1920,999,false],["desktop",1440,900,false],["compact",1024,768,false],["narrow",320,800,true],["mobile",390,844,true]]){
 const browser=await chromium.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});
 try{
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" document overflow");
 const measure=()=>page.evaluate(()=>{
  const rect=e=>{if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,visible:getComputedStyle(e).visibility!=="hidden"}};
  const one=s=>rect(document.querySelector(s));
  return {links:[...document.querySelectorAll(".nv-desktop-nav a")].map(rect),nav:one(".nv-desktop-nav"),search:one(".nv-search-toggle"),field:one(".nv-inline-search input"),theme:one(".nv-theme-toggle"),actions:one(".nv-header-actions"),brand:one(".nv-brand"),header:one(".nv-header"),main:one("#main-content")};
 });
 const browse=[];
 for(const [path,title] of [["/","Synthetic accessibility fixture"],["/future","Synthetic upcoming championship"],["/archive","Synthetic archived championship"]]){
  await page.goto(base+path);await wait(page.getByText(title,{exact:true}));await wait(page.getByRole("button",{name:"Open search",exact:true}));
  const before=await measure();
  await page.keyboard.press("/");const search=page.getByRole("searchbox");await wait(search);await noOverflow();
  assert.equal(await search.evaluate(e=>document.activeElement===e),true,"search focus");
  const after=await measure();
  const unchanged=(x,y,label)=>assert(["left","right","top","bottom","width","height"].every(k=>Math.abs(x[k]-y[k])<=1),JSON.stringify({name,path,label,x,y}));
  unchanged(before.header,after.header,"header geometry");unchanged(before.search,after.search,"trigger geometry");
  assert(Math.abs(before.main.top-after.main.top)<=1,"content does not jump");
  assert(after.field.right<=after.search.left-4&&after.field.left>=0,"input expands to left of trigger");
  assert.equal(await page.locator(".nv-inline-search button").count(),0,"identical field-only shell");
  if(!mobile){
   assert(after.nav?.visible&&after.theme?.visible&&after.brand?.visible,"desktop navigation remains visible");
   assert(after.brand.right<=after.nav.left+1,"brand and categories never overlap");
   assert(after.field.left>=after.brand.right-1,"field never overlaps brand");
   assert(after.field.right<=after.theme.left+1,"field never overlaps right controls");
   for(let i=0;i<after.links.length;i++){unchanged(before.links[i],after.links[i],"category position");if(after.links[i].visible)assert(after.field.left>=after.links[i].right-3,"visible category not overlapped");}
   if(width>=1440)assert(after.links.every(r=>r.visible),"ordinary desktop categories remain intact");
  }else assert(!after.nav&&!after.theme.visible,"mobile focused search layout");
  await page.screenshot({path:out+"/"+name+"-"+(path==="/"?"live":path.slice(1))+"-search.png"});
  if(path==="/archive"){
   const requests=[];const observe=r=>{if(r.url().includes("/api/broadcasts/archive?search=completed"))requests.push(r.url())};page.on("request",observe);
   const result=page.waitForResponse(r=>r.url().includes("/api/broadcasts/archive?search=completed")&&r.status()===200);
   await search.fill("completed");await search.press("Enter");assert.equal((await (await result).json()).totalCount,1);
   await wait(page.getByText("Synthetic completed Chess.com event",{exact:true}));await page.waitForTimeout(400);assert.equal(requests.length,1,"Enter and debounce cannot duplicate search");page.off("request",observe);
   const clear=page.waitForResponse(r=>r.url().includes("/api/broadcasts/archive?search=&")&&r.status()===200);
   await search.fill("");await clear;await wait(page.getByText(title,{exact:true}));
   const debounce=page.waitForResponse(r=>r.url().includes("/api/broadcasts/archive?search=archived")&&r.status()===200);
   await search.fill("archived");await debounce;await wait(page.getByText(title,{exact:true}));
  }else{await search.fill("no matching fixture");await page.getByText(title,{exact:true}).waitFor({state:"hidden"});}
  const clearRequests=[];const clearObserve=r=>{if(r.url().includes("/api/broadcasts/archive?search=&"))clearRequests.push(r.url())};
  if(path==="/archive")page.on("request",clearObserve);
  await search.press("Escape");
  await wait(page.getByText(title,{exact:true}));if(path==="/archive"){await wait(page.getByText("Synthetic completed Chess.com event",{exact:true}));await page.waitForTimeout(400);assert.equal(clearRequests.length,1,"Escape clears via exactly one request");assert.equal(new URL(page.url()).searchParams.has("search"),false);page.off("request",clearObserve);}
  assert.equal(await search.count(),0);assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("aria-label")),"Open search");
  const closed=await measure();unchanged(before.header,closed.header,"closed header");unchanged(before.search,closed.search,"closed trigger");
  if(!mobile)assert(closed.links.every((r,i)=>Math.abs(r.left-before.links[i].left)<=1),"closed geometry restored");
  // A double pointer activation must not open and immediately close; a
  // subsequent intentional click or keyboard Escape remains immediate.
  const toggle=page.locator(".nv-search-toggle");await toggle.dblclick();await wait(search);
  assert.equal(await search.inputValue(),"","Escape clears input");await search.press("Escape");await toggle.click();await wait(search);
  if(path==="/archive"){const response=page.waitForResponse(r=>r.url().includes("/api/broadcasts/archive?search=archived")&&r.status()===200);await search.fill("archived");await response;await page.getByText("Synthetic completed Chess.com event",{exact:true}).waitFor({state:"hidden"});clearRequests.length=0;page.on("request",clearObserve);}else{await search.fill("no matching fixture");await page.getByText(title,{exact:true}).waitFor({state:"hidden"});}
  await page.getByRole("button",{name:"Close search",exact:true}).click();assert.equal(await search.count(),0);
  await wait(page.getByText(title,{exact:true}));if(path==="/archive"){await wait(page.getByText("Synthetic completed Chess.com event",{exact:true}));await page.waitForTimeout(400);assert.equal(clearRequests.length,1,"X clears via exactly one request");assert.equal(new URL(page.url()).searchParams.has("search"),false);page.off("request",clearObserve);}
  // Outside clicks close only empty search; Tab/blur and nonempty queries
  // must not collapse it. Click a blank content corner, not a link/control.
  await toggle.click();await wait(search);await search.press("Tab");assert.equal(await search.count(),1,"keyboard traversal does not collapse empty search");
  await page.mouse.click(4,height-75);assert.equal(await search.count(),0,"outside pointer closes empty search");
  await toggle.click();await wait(search);await search.fill("Synthetic");await page.mouse.click(4,height-75);assert.equal(await search.count(),1,"outside pointer preserves nonempty search");
  assert.equal(await search.inputValue(),"Synthetic");await search.press("Escape");await wait(page.getByText(title,{exact:true}));if(path==="/archive"){await page.waitForTimeout(400);assert.equal(new URL(page.url()).searchParams.has("search"),false,"pending draft cannot reapply after Escape");}
  const footer=page.locator(".nv-footer"),mark=footer.getByRole("link",{name:"ForcePly",exact:true});
  await wait(mark);const [f,m]=await Promise.all([footer.boundingBox(),mark.boundingBox()]);const padding=await footer.evaluate(e=>parseFloat(getComputedStyle(e).paddingRight));assert(Math.abs(m.x+m.width-(f.x+f.width-padding))<=1&&m.x>=f.x+f.width/2,JSON.stringify({error:"brand is not at right padding edge",f,m,padding}));
  browse.push({path,before,after,closed});
 }
 await page.route("**/api/broadcasts/round-data/test1234",async route=>{
  const response=await route.fetch(),body=await response.json();
  body.games=body.games.map((g,i)=>({...g,pgn:g.pgn.replace(/\[White "[^"]+"\]/,m=>m+"\n"+(i===0?'[WhiteTitle "FM"]\n[WhiteElo "2240"]\n[ECO "B12"]':i===1?'[WhiteTitle "IM"]\n[WhiteElo "2359"]\n[ECO "D35"]':'[WhiteElo "?"]\n[ECO "?"]')).replace(/\[Black "[^"]+"\]/,m=>m+"\n"+(i===0?'[BlackTitle "GM"]\n[BlackElo "2505"]':i===1?'[BlackElo "2300"]':'[BlackTitle "?"]'))}));
  await route.fulfill({response,json:body});
 });
 await page.goto(base+"/live/fixture1/test1234?from=archive");
 const first=page.getByRole("link",{name:/Game 1.*white player: FM, Zoë Example, 2240.*black player: GM, Alex Example, 2505.*ECO: B12.*Result: Unfinished/});
 await wait(first);
 assert.equal(await first.locator(".nv-player-title").allTextContents().then(a=>a.join("|")),"FM|GM");
 assert.equal(await first.locator(".nv-player-name").allTextContents().then(a=>a.join("|")),"Zoë Example|Alex Example");
 assert.equal(await first.locator(".nv-player-rating").allTextContents().then(a=>a.join("|")),"2240|2505");
 assert.equal(await first.locator(".nv-game-list-eco").innerText(),"B12");
 assert.equal(await page.locator(".nv-game-list .nv-color-dot").count(),0,"ordinary list does not repeat color marks");
 const facts=await first.locator(".nv-game-list-facts").evaluate(e=>{const a=e.querySelector(".nv-game-list-eco").getBoundingClientRect(),b=e.querySelector(".nv-game-list-result").getBoundingClientRect();return {eco:{x:a.x,y:a.y,right:a.right},result:{x:b.x,y:b.y,right:b.right}}});
 assert(mobile?facts.eco.y<facts.result.y:facts.eco.right<facts.result.x,"Result follows ECO on every layout");
 const third=page.getByRole("link",{name:/Game 3.*Castle Example.*Rook Example/});await wait(third);assert.equal(await third.locator(".nv-game-list-eco,.nv-player-title,.nv-player-rating").count(),0);
 const rowGeometry=await first.evaluate(el=>{
  const box=s=>{const r=el.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
  return {white:box(".nv-game-list-white"),black:box(".nv-game-list-black"),facts:box(".nv-game-list-facts"),nameFont:parseFloat(getComputedStyle(el.querySelector(".nv-player-name")).fontSize),ratingFont:parseFloat(getComputedStyle(el.querySelector(".nv-player-rating")).fontSize)};
 });
 assert(rowGeometry.nameFont>rowGeometry.ratingFont,"identity hierarchy");
 assert(mobile?rowGeometry.white.y<rowGeometry.black.y:rowGeometry.white.x<rowGeometry.black.x,"responsive identity layout");
 if(!mobile){const columns=await page.locator(".nv-game-list-black").evaluateAll(rows=>rows.map(e=>e.getBoundingClientRect().x));assert(columns.every(x=>Math.abs(x-columns[0])<=1),"black-side columns align with missing ECO");}
 await noOverflow();await page.screenshot({path:out+"/"+name+"-games.png",fullPage:true});
 await first.focus();assert.equal(await page.evaluate(()=>document.activeElement?.classList.contains("nv-game-list-link")),true);
 await first.press("Enter");await wait(page.getByRole("article",{name:"Broadcast game"}));
 assert.equal(await page.locator(".nv-player-strip .nv-player-title").allTextContents().then(a=>a.join("|")),"GM|FM");
 assert.equal(await page.locator(".nv-player-strip .nv-player-name").allTextContents().then(a=>a.join("|")),"Alex Example|Zoë Example");
 assert.equal(await page.locator(".nv-player-strip .nv-color-dot").count(),2,"board strips keep colors");
 await page.unroute("**/api/broadcasts/round-data/test1234");
 await page.route("**/api/broadcasts/round-data/test1234",async route=>{
  const response=await route.fetch(),body=await response.json();body.games=body.games.map((g,i)=>i<2?{...g,pgn:g.pgn.replace(/\[White "[^"]+"\]/,m=>m+"\n[WhiteTeam \""+(i===0?"North":"South")+"\"]").replace(/\[Black "[^"]+"\]/,m=>m+"\n[BlackTeam \""+(i===0?"South":"North")+"\"]")}:g);await route.fulfill({response,json:body});
 });
 await page.goto(base+"/live/fixture1/test1234/match/0?from=archive");await wait(page.locator(".nv-game-list-link").first());
 assert.equal(await page.locator(".nv-game-list .nv-color-dot[data-color=white]").count(),2);assert.equal(await page.locator(".nv-game-list .nv-color-dot[data-color=black]").count(),2);
 await page.screenshot({path:out+"/"+name+"-team-games.png",fullPage:true});
 await noOverflow();assert.deepEqual(errors,[]);receipts.push({name,width,browse,rowGeometry});console.log(name+" PASS");
 }finally{await browser.close()}
}
await writeFile(out+"/receipt.json",JSON.stringify(receipts,null,2)+"\n");
