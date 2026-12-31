import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const base=process.env.NVCHESS_CATALOGUE_TEST_URL||"http://127.0.0.1:3839";
assert(new URL(base).hostname==="127.0.0.1");
const local=process.env.NVCHESS_TEST_LOCAL_CHROMIUM;
const agents={desktop:"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36",mobile:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1"};
const cases=local?[["catalogue-desktop",chromium,1440,900],["catalogue-mobile",chromium,390,844]]:[["catalogue-desktop",chromium,1440,900],["catalogue-mobile",webkit,390,844]];
await mkdir("test-results/nvchess",{recursive:true});
for(const [name,engine,width,height] of cases){
 const browser=await engine.launch({headless:true,...(local?{executablePath:local}:{})});
 try{
  const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:width<800,userAgent:width<800?agents.mobile:agents.desktop});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const currentResponse=await page.request.get(base+"/api/broadcasts?scope=current");assert.equal(currentResponse.status(),200);const current=await currentResponse.json();assert(Array.isArray(current));
  assert(!current.some(x=>x.status==="finished"||x.tour.id==="chesscom:synthetic-completed-event"));
  const finishedResponse=await page.request.get(base+"/api/broadcasts?status=finished");assert.equal(finishedResponse.status(),200);const finished=await finishedResponse.json();assert(Array.isArray(finished));
  assert(finished.some(x=>x.tour.id==="chesscom:synthetic-completed-event"&&x.status==="finished"));
  const archiveResponse=await page.request.get(base+"/api/broadcasts/archive?search=completed");assert.equal(archiveResponse.status(),200);const archive=await archiveResponse.json();
  assert.equal(archive.totalCount,1);assert.equal(archive.items[0].tour.id,"chesscom:synthetic-completed-event");
  await page.goto(base+"/");
  await page.getByText("Synthetic accessibility fixture",{exact:true}).waitFor();
  assert.equal(await page.getByText("Synthetic completed Chess.com event",{exact:true}).count(),0);
  assert.equal(await page.getByText("Broadcast source details",{exact:true}).count(),0);
  // Simulate a genuine upcoming-only index failure through the actual
  // catalogue response headers. The unrelated Live page must remain quiet.
  await page.route("**/api/broadcasts?scope=current",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,headers:{...response.headers(),"x-nvchess-chesscom-coverage":"partial","x-nvchess-chesscom-live-coverage":"fresh","x-nvchess-chesscom-upcoming-coverage":"partial","x-nvchess-chesscom-finished-coverage":"fresh"}});
  });
  await page.goto(base+"/");await page.getByText("Synthetic accessibility fixture",{exact:true}).waitFor();
  assert.equal(await page.getByText("Broadcast source details",{exact:true}).count(),0);
  await page.goto(base+"/future");await page.getByText("Synthetic upcoming championship",{exact:true}).waitFor();
  assert.equal(await page.getByText("Broadcast source details",{exact:true}).count(),0);
  assert.equal(await page.getByText("Chess.com upcoming catalogue has incomplete entries.").count(),0);
  assert.equal(await page.getByText(/Showing the last verified catalogue/).count(),0);
  // A usable catalogue stays clean even with provider-level partial diagnostics.
  assert(await page.getByRole("list",{name:"Broadcast tournaments"}).isVisible());
  await page.unroute("**/api/broadcasts?scope=current");
  // Archive is an independent list even if the current provider catalogue fails.
  await page.route("**/api/broadcasts?scope=current",route=>route.fulfill({status:503,body:"unavailable"}));
  await page.goto(base+"/");
  await page.getByText("Broadcasts temporarily unavailable.",{exact:true}).waitFor();
  assert(await page.getByRole("button",{name:"Try again"}).isVisible());
  await page.goto(base+"/archive");
  await page.getByText("Synthetic completed Chess.com event",{exact:true}).waitFor();
  const link=page.getByRole("link").filter({hasText:"Synthetic completed Chess.com event"});
  assert.equal(await link.getAttribute("href"),"/live/chesscom%3Asynthetic-completed-event?from=archive");
  assert((await link.textContent()).includes("Chess.com"));
  assert.equal(await page.getByText(/Chess.com: .*catalogue/i).count(),0);
  assert.equal(await page.getByText("Broadcast source details",{exact:true}).count(),0);
  const destination=await link.getAttribute("href");
  await page.goto(base+destination);
  const parent=page.getByRole("link",{name:"Back to archive"});
  await parent.waitFor();assert.equal(await parent.getAttribute("href"),"/archive");
  await parent.click();await page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("link",{name:/Synthetic completed Chess.com event/}).waitFor();
  await page.unroute("**/api/broadcasts?scope=current");
  await page.keyboard.press("/");
  await page.getByRole("searchbox").fill("completed");
  const completedSearch=page.waitForResponse(r=>r.url().includes("/api/broadcasts/archive?search=completed")&&r.status()===200);
  await page.getByRole("button",{name:"Submit tournament search"}).click();
  assert.equal((await (await completedSearch).json()).totalCount,1);
  await page.getByText("Synthetic archived championship",{exact:true}).waitFor({state:"hidden"});
  await page.getByText("Synthetic completed Chess.com event",{exact:true}).waitFor();
  assert.equal(await page.getByText("Synthetic archived championship",{exact:true}).count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  await page.screenshot({path:"test-results/nvchess/"+name+".png",fullPage:true});
  console.log(name+" completed provider archive, status, identity and search PASS");
 }finally{await browser.close();}
}
