import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
import {mkdir} from "node:fs/promises";

const base=process.env.NVCHESS_CATALOGUE_TEST_URL||"http://127.0.0.1:3839";
assert.equal(new URL(base).hostname,"127.0.0.1");
const local=process.env.NVCHESS_TEST_LOCAL_CHROMIUM;
const resultDir="test-results/nvchess/plyresults-030";
await mkdir(resultDir,{recursive:true});
const id="chesscom:synthetic-completed-event",route="/live/"+encodeURIComponent(id);
const archive=await fetch(base+"/api/broadcasts/archive").then(r=>r.json());
const item=archive.items.find(x=>x.tour.id===id);
assert.equal(item.tour.info.tc,"180+2");
assert.equal(item.tour.info.timeControl.value.compact,"3+2");
for (const view of ["starting_list","pairings","schedule","standings"]) {
 const response=await fetch(base+"/api/broadcasts/"+encodeURIComponent(id)+"/results?view="+view).then(r=>r.json());
 assert.equal(response.status,view==="standings"?"unsupported":"available");
 if(response.snapshot){
   assert.equal(response.snapshot.schema_version,2);
   assert.equal(response.snapshot.source.support,"unofficially_supported");
   assert.equal(response.snapshot.source.input_contract,"unofficial_provider_envelope");
   assert.notEqual(response.snapshot.source.authority,"official_published");
 }
}
for(const [name,engine,width,height] of [["desktop",chromium,1440,900],["mobile",local?chromium:webkit,390,844]]){
 const browser=await engine.launch({headless:true,...(local?{executablePath:local}:{})});
 try{
  const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:width<800,userAgent:width<800?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36"});
  const errors=[],outbound=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",async r=>{if(new URL(r.request().url()).origin!==base){outbound.push(r.request().url());return r.abort()}return r.continue()});
  await page.goto(base+route+"?from=archive&view=information");
  await page.getByRole("region",{name:"Tournament information"}).getByText("3+2",{exact:true}).waitFor();
  await page.screenshot({path:resultDir+"/"+name+"-clock.png",animations:"disabled"});
  await page.getByRole("button",{name:"Starting list",exact:true}).click();
  await page.getByRole("link",{name:/Squad One/}).filter({visible:true}).first().waitFor();
  assert.equal(await page.getByRole("columnheader",{name:"No.",exact:true}).count(),0);
  assert.equal(await page.locator(".nv-participant-rank").count(),0);
  assert.equal(await page.getByText("Unofficial integration",{exact:true}).count(),1);
  assert.equal(await page.getByText("Official published results",{exact:true}).count(),0);
  assert.equal(await page.getByText("Provisional results",{exact:false}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.screenshot({path:resultDir+"/"+name+"-roster.png",animations:"disabled"});
  await page.getByRole("button",{name:"Pairings",exact:true}).click();
  const pairings=width<800?page.getByRole("list",{name:"Game pairings"}):page.getByRole("table");
  await pairings.first().getByText("Squad One",{exact:true}).waitFor();
  if(width<800){assert.equal(await page.getByRole("table").count(),0);await pairings.first().getByText("Squad Two",{exact:true}).waitFor();assert(await pairings.first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
  assert.equal(await page.getByText("Unknown participant",{exact:true}).count(),0);
  await page.screenshot({path:resultDir+"/"+name+"-pairings.png",animations:"disabled"});
  await page.getByRole("button",{name:"Standings",exact:true}).click();
  await page.getByText("Official standings are not available for this event.",{exact:true}).waitFor();
  assert.equal(await page.getByRole("columnheader",{name:"Rank",exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(outbound,[]);
  console.log("PASS",name,"exact native API schemas, clock, stable names, no fake rank or official claim");
 }finally{await browser.close()}
}
