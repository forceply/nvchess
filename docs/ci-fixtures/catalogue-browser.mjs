import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const base=process.env.NVCHESS_CATALOGUE_TEST_URL||"http://127.0.0.1:3839";
assert(new URL(base).hostname==="127.0.0.1");
const local=process.env.NVCHESS_TEST_LOCAL_CHROMIUM;
const cases=local?[["catalogue-desktop",chromium,1440,900],["catalogue-mobile",chromium,390,844]]:[["catalogue-desktop",chromium,1440,900],["catalogue-mobile",webkit,390,844]];
await mkdir("test-results/nvchess",{recursive:true});
for(const [name,engine,width,height] of cases){
 const browser=await engine.launch({headless:true,...(local?{executablePath:local}:{})});
 try{
  const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:width<800});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const current=await (await page.request.get(base+"/api/broadcasts?scope=current")).json();
  assert(!current.some(x=>x.status==="finished"||x.tour.id==="chesscom:synthetic-completed-event"));
  const finished=await (await page.request.get(base+"/api/broadcasts?status=finished")).json();
  assert(finished.some(x=>x.tour.id==="chesscom:synthetic-completed-event"&&x.status==="finished"));
  const archive=await (await page.request.get(base+"/api/broadcasts/archive?search=completed")).json();
  assert.equal(archive.totalCount,1);assert.equal(archive.items[0].tour.id,"chesscom:synthetic-completed-event");
  await page.goto(base+"/");
  await page.getByText("Synthetic accessibility fixture",{exact:true}).waitFor();
  assert.equal(await page.getByText("Synthetic completed Chess.com event",{exact:true}).count(),0);
  await page.getByText("Chess.com: no live broadcasts.",{exact:true}).waitFor();
  await page.goto(base+"/archive");
  await page.getByText("Synthetic completed Chess.com event",{exact:true}).waitFor();
  const link=page.getByRole("link").filter({hasText:"Synthetic completed Chess.com event"});
  assert.equal(await link.getAttribute("href"),"/live/chesscom%3Asynthetic-completed-event");
  assert((await link.textContent()).includes("Chess.com"));
  await page.keyboard.press("/");
  await page.getByRole("searchbox").fill("completed");
  await page.getByRole("button",{name:"Submit tournament search"}).click();
  await page.getByText("Synthetic completed Chess.com event",{exact:true}).waitFor();
  assert.equal(await page.getByText("Synthetic archived championship",{exact:true}).count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  await page.screenshot({path:"test-results/nvchess/"+name+".png",fullPage:true});
  console.log(name+" completed provider archive, status, identity and search PASS");
 }finally{await browser.close();}
}
