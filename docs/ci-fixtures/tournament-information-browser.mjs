import {chromium,webkit} from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";

const base=process.env.NVCHESS_CATALOGUE_TEST_URL||"http://127.0.0.1:3839";
assert.equal(new URL(base).hostname,"127.0.0.1");
const local=process.env.NVCHESS_TEST_LOCAL_CHROMIUM;
const screenshots="test-results/nvchess/tournament-information";
await mkdir(screenshots,{recursive:true});
const date=Date.now()-60*60*1000,day=24*60*60*1000;
const art=(id)=>`https://image.lichess.org/display?fmt=webp&h=400&op=thumbnail&path=${id}.webp&w=800&sig=fixture`;
const cArt="https://images.chesscomfiles.com/uploads/v1/event_index/synthetic.320x180o.png";
const posterColors=[["#20384e","#78bbd3","#f2cb85"],["#463747","#d5a7aa","#f7e8c9"],["#1f5049","#9ad2a8","#e8f1d3"],["#394066","#95a1d4","#f7d9a8"]];
const names=["Winter Invitational","International Masters Open","Northern Chess Festival – Women","Grandmasters Knockout","City Rapid Championship","Open Junior Chess Cup","Regional Club League","World Youth – Under 14"];
function poster(id) {
  const index=Math.max(0,Number(id.replace(/\D/g,""))||0)%posterColors.length;
  const [bg,fg,accent]=posterColors[index];
  // Original synthetic visual fixture, not a copied provider image.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><rect width="800" height="400" rx="20" fill="${bg}"/><path d="M0 400 320 0h140L140 400z" fill="${fg}" opacity=".25"/><g fill="${fg}" opacity=".8">${Array.from({length:8},(_,i)=>`<rect x="${500+(i%2)*100}" y="${30+Math.floor(i/2)*85}" width="85" height="70" rx="6" opacity="${i%3===0?.5:.9}"/>`).join("")}</g><rect x="48" y="48" width="320" height="4" rx="2" fill="${accent}"/><text x="48" y="150" font-size="47" font-family="Arial,sans-serif" font-weight="bold" fill="#fff">CHESS</text><text x="48" y="207" font-size="47" font-family="Arial,sans-serif" font-weight="bold" fill="#fff">FESTIVAL</text><text x="48" y="325" font-size="22" font-family="Arial,sans-serif" letter-spacing="4" fill="${accent}">SYNTHETIC ART</text></svg>`;
}
function event(i,status="live"){
  const id=i===0?"fixture1":i===3?"chesscom:synthetic-event":`synthetic-${status}-${i}`;
  const start=status==="upcoming"?date+day*(i+1):status==="finished"?date-day*(i+1):date-i*60000;
  const end=status==="finished"?start+day/2:start+day*2;
  const cities=["Tallinn, Estonia","Prague, Czechia","Reykjavík, Iceland",undefined,"London, United Kingdom","Vienna, Austria",undefined,"Tbilisi, Georgia"];
  return {tour:{id,name:names[i],dates:[start,end],startsAt:start,endsAt:end,
    ...(i===5?{image:"https://bad.invalid/image.png"}:i===6?{}:i===3?{image:cArt}:{image:art(`art-${i}`)}),
    url:i===3?"https://www.chess.com/events/synthetic-event":"https://lichess.org/broadcast/synthetic/"+id,
    info:{location:cities[i],format:i===3?"Knockout":i===2?"11-round Swiss":"9-round Swiss",
      tc:i===3?"180+2":"90 min + 30 sec / move",timeZone:"Europe/Tallinn",roundCount:i===3?4:9,
      ...(i===0?{players:"Synthetic Player One, Synthetic Player Two",website:"https://tournament.example.org/",standings:"https://tournament.example.org/standings",regulations:"https://tournament.example.org/regulations"}:{})}},
    rounds:[{id:i===0?"test1234":"round-"+i,name:"Round 1",startsAt:start,ongoing:status==="live",finished:status==="finished"}],
    status, startsAt:start,endsAt:end,defaultRoundId:i===0?"test1234":"round-"+i};
}
const list=Array.from({length:8},(_,i)=>event(i));
const upcoming=Array.from({length:5},(_,i)=>({...event(i,"upcoming"),tour:{...event(i,"upcoming").tour,id:i===3?`chesscom:upcoming-${i}`:`upcoming-${i}`}}));
const archive=Array.from({length:8},(_,i)=>({...event(i,"finished"),tour:{...event(i,"finished").tour,id:i===3?`chesscom:archived-${i}`:`archived-${i}`}}));
const current=[...list,...upcoming];
const cases=local?[["desktop",chromium,1440,900],["mobile",chromium,390,844]]:[["desktop",chromium,1440,900],["mobile",webkit,390,844]];
const oldLightPalette=`:root,:root[data-theme=light]{--nv-bg:#f3f6f6;--nv-surface:#fff;--nv-elevated:#edf3f3;--nv-text:#10282b;--nv-muted:#425d61;--nv-accent:#005c55;--nv-on:#fff;--nv-selected:#d3efeb;--nv-border:#a5b8ba;--nv-subtle:#d8e3e3;--nv-focus:#6448c8;--nv-live:#a51d35;color-scheme:light}`;
const oldDarkPalette=`:root[data-theme=black]{--nv-bg:#111b21;--nv-surface:#1b292f;--nv-elevated:#25363d;--nv-text:#f1f7f7;--nv-muted:#bacdd0;--nv-accent:#8de4d2;--nv-on:#102b2b;--nv-selected:#254744;--nv-border:#718b91;--nv-subtle:#3d5359;--nv-focus:#f0c974;--nv-live:#ffb4bd;color-scheme:dark}`;
const qualification=[];
for(const [name,engine,width,height] of cases){
  const browser=await engine.launch({headless:true,...(local?{executablePath:local}:{})});
  try{
    const ua=width<800?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36";
    const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:width<800,userAgent:ua});
    const errors=[], requests=[], artRequests=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("request",request=>requests.push(request.url()));
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==base){
        if(url.hostname==="image.lichess.org"||url.hostname==="images.chesscomfiles.com"){
          const filename=url.searchParams.get("path")||url.pathname;
          artRequests.push({url:url.href,referer:route.request().headers().referer,origin:route.request().headers().origin});
          if(filename.includes("art-4")){await route.fulfill({status:403,body:"Unavailable"});return;}
          await route.fulfill({status:200,headers:{"Cache-Control":"no-store"},contentType:"image/svg+xml",body:poster(filename)});
          return;
        }
        await route.abort();return;
      }
      if(url.pathname==="/api/broadcasts"&&url.searchParams.get("scope")==="current"){
        await route.fulfill({json:current,headers:{"X-NVChess-Chesscom-Live-Coverage":"fresh","X-NVChess-Chesscom-Upcoming-Coverage":"partial"}});return;
      }
      if(url.pathname==="/api/broadcasts/archive"){
        await route.fulfill({json:{items:archive,page:1,limit:20,totalCount:8,totalPages:1,source:"neon",coverage:{lichess:"database",chesscom:"database"}}});return;
      }
      if(url.pathname==="/api/broadcasts/fixture1"){
        // Actual hydration intentionally omits art, venue and format.
        const hydrated={...list[0],tour:{id:"fixture1",name:names[0],url:list[0].tour.url,dates:list[0].tour.dates,
          info:{players:"Synthetic Player One, Synthetic Player Two"}},rounds:[{id:"test1234",name:"Round 1",startsAt:date,ongoing:true},{id:"test5678",name:"Round 2",startsAt:date+day}]};
        await route.fulfill({json:hydrated});return;
      }
      await route.continue();
    });
    await page.emulateMedia({colorScheme:"light"});
    await page.goto(base+"/");
    await page.getByRole("link",{name:new RegExp(names[0])}).waitFor();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--nv-bg").trim().toLowerCase()),"#f5f4f1");
    assert.equal(await page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("listitem").count(),8);
    assert.equal(await page.locator(".nv-tournament-provider").filter({hasText:/· Live/}).count(),0);
    assert.equal(await page.getByRole("button",{name:/^(Refresh broadcasts|Refresh available after the catalogue cooldown|Refreshing broadcasts)$/}).count(),1); // category only, never repeated per row
    const links=page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("link");
    assert.equal(await links.count(),8);
    await page.locator(".nv-tournament-art-image[data-loaded=true]").first().waitFor();
    assert.equal(await page.locator('img[src*="bad.invalid"]').count(),0);
    assert(artRequests.every(x=>!x.referer&&!x.origin),"ordinary direct image request has no referrer or CORS origin requirement");assert.equal(await page.locator(".nv-tournament-art-image[crossorigin]").count(),0);
    assert.equal(await page.locator(".nv-tournament-art-image[alt='']").count(),await page.locator(".nv-tournament-art-image").count());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const listGeometry=await links.evaluateAll(rows=>rows.map(r=>({x:r.getBoundingClientRect().x,y:r.getBoundingClientRect().y,h:r.getBoundingClientRect().height,w:r.getBoundingClientRect().width})));
    assert(listGeometry.every(r=>r.h>=64&&r.x===listGeometry[0].x&&r.w===listGeometry[0].w));
    assert(listGeometry.slice(1).every((r,i)=>r.y>=listGeometry[i].y+listGeometry[i].h-1));
    await page.screenshot({animations:"disabled",path:`${screenshots}/${name}-live.png`});
    if(name==="desktop"){
      const style=await page.addStyleTag({content:oldLightPalette});
      await page.screenshot({animations:"disabled",path:`${screenshots}/desktop-live-prior-teal-light.png`});
      await style.evaluate(node=>node.remove());
      await page.evaluate(()=>document.documentElement.dataset.theme="black");
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--nv-bg").trim().toLowerCase()),"#1b1b1a");
      await page.screenshot({animations:"disabled",path:`${screenshots}/desktop-live-grayscale-dark.png`});
      const dark=await page.addStyleTag({content:oldDarkPalette});
      await page.screenshot({animations:"disabled",path:`${screenshots}/desktop-live-prior-teal-dark.png`});
      await dark.evaluate(node=>node.remove());
      await page.evaluate(()=>delete document.documentElement.dataset.theme);
      const gray=await page.addStyleTag({content:"html{filter:grayscale(1)}"});
      await page.screenshot({animations:"disabled",path:`${screenshots}/desktop-live-monochrome-simulation.png`});
      await gray.evaluate(node=>node.remove());
    }
    const first=links.first();
    await first.focus();
    assert(await first.evaluate(el=>getComputedStyle(el).outlineStyle!=="none"));
    await page.keyboard.press("Enter");
    const info=page.getByRole("button",{name:"Information",exact:true});
    await info.waitFor();await info.focus();await page.keyboard.press("Enter");
    const section=page.getByRole("region",{name:"Tournament information"});
    await section.getByText("Tallinn, Estonia",{exact:true}).waitFor();
    assert.equal(await info.getAttribute("aria-pressed"),"true");
    assert(await info.evaluate(el=>el===document.activeElement),"keyboard focus remains on selected Information control");
    assert(page.url().includes("view=information")&&page.url().includes("from=live"));
    assert(await section.getByText("9-round Swiss",{exact:true}).isVisible());
    assert.equal(await section.getByText("Rounds",{exact:true}).count(),0);
    assert(await section.getByText("90 min + 30 sec / move",{exact:true}).isVisible());
    assert(await section.getByRole("link",{name:/Tournament website/}).isVisible());
    assert.equal(await section.getByRole("link",{name:/Tournament website/}).getAttribute("rel"),"noopener noreferrer");
    assert.equal(await section.getByRole("link",{name:/Official standings/}).count(),1);
    await page.locator(".nv-tournament-art-image[data-loaded=true]").first().waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({animations:"disabled",path:`${screenshots}/${name}-information.png`,fullPage:true});
    if(name==="desktop"){
      const previous=await page.addStyleTag({content:oldLightPalette});
      await page.screenshot({animations:"disabled",path:`${screenshots}/desktop-information-prior-teal-light.png`,fullPage:true});
      await previous.evaluate(node=>node.remove());
    }
    await info.focus();
    await page.getByRole("button",{name:"Rounds",exact:true}).click();
    await page.getByRole("link",{name:/Round 1/}).waitFor();
    await page.getByRole("link",{name:"Back to broadcasts"}).click();
    await page.getByRole("link",{name:new RegExp(names[0])}).waitFor();
    await page.goto(base+"/future");
    await page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("link").first().waitFor();
    assert.equal(await page.getByText("Broadcast source details",{exact:true}).count(),0);
    assert.equal(await page.getByText(/catalogue has incomplete entries/).count(),0);
    await page.screenshot({animations:"disabled",path:`${screenshots}/${name}-upcoming.png`});
    const beforeArchiveCurrent=requests.filter(u=>u.includes("/api/broadcasts?scope=current")).length;
    await page.goto(base+"/archive");
    await page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("link").first().waitFor();
    assert.equal(await page.getByRole("button",{name:/^(Refresh broadcasts|Refresh available after the catalogue cooldown|Refreshing broadcasts)$/}).count(),0,"current refresh is not presented as archive refresh");
    await page.screenshot({animations:"disabled",path:`${screenshots}/${name}-archive.png`});
    // Direct archived information remains usable while online catalogue fails.
    await page.route("**/api/broadcasts?scope=current",route=>route.fulfill({status:503,body:"Unavailable"}));
    const loaded=page.waitForResponse(r=>r.url().includes("/api/broadcasts/fixtureold?catalogue=archive")&&r.status()===200);
    await page.goto(base+"/live/fixtureold?from=archive&view=information");
    await loaded;
    await page.getByText("Synthetic venue",{exact:true}).waitFor();
    assert.equal(requests.filter(u=>u.includes("/api/broadcasts?scope=current")).length,beforeArchiveCurrent,"archive and archived Information must not initiate current provider catalogue");
    assert.equal(await page.getByRole("button",{name:"Information",exact:true}).getAttribute("aria-pressed"),"true");
    assert.equal(await page.getByText(/Broadcast catalogue unavailable/).count(),0);
    assert.equal(await page.getByRole("link",{name:"Back to archive"}).getAttribute("href"),"/archive");
    assert.equal(await page.getByRole("button",{name:/^(Refresh broadcasts|Refresh available after the catalogue cooldown|Refreshing broadcasts)$/}).count(),0,"archived Information does not expose an unrelated provider refresh");
    await page.screenshot({animations:"disabled",path:`${screenshots}/${name}-archive-information.png`,fullPage:true});
    if(name==="mobile"){
      await page.setViewportSize({width:320,height:700});
      await page.evaluate(()=>{document.documentElement.style.fontSize="22px";document.documentElement.dataset.contrast="high"});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const bounds=await page.locator(".nv-header").evaluate(h=>{const rect=s=>h.querySelector(s).getBoundingClientRect(),lead=rect(".nv-header-leading"),title=rect(".nv-context-title"),actions=rect(".nv-header-actions"),back=h.querySelector(".nv-header-leading a"),menu=h.querySelector(".nv-menu-toggle"),hit=e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};return {lead:lead.right,titleLeft:title.left,titleRight:title.right,actions:actions.left,back:hit(back),menu:hit(menu)}});assert(bounds.titleLeft>=bounds.lead-1&&bounds.titleRight<=bounds.actions+1&&bounds.back&&bounds.menu,"narrow large-text context title cannot intercept either navigation target "+JSON.stringify(bounds));
      assert(await page.getByRole("button",{name:"Information",exact:true}).locator(".nv-view-short").isVisible(),"short visible Info label preserves full accessible name at narrow width");
      const factsColumn=await page.locator(".nv-information-facts dl>div").first().evaluate(el=>({dt:el.querySelector("dt").getBoundingClientRect().left,dd:el.querySelector("dd").getBoundingClientRect().left}));
      assert.equal(factsColumn.dt,factsColumn.dd,"large-text narrow facts stack labels above values");
      await page.screenshot({animations:"disabled",path:`${screenshots}/mobile-information-320-large-high-contrast.png`,fullPage:true});
    }
    await page.getByRole("link",{name:"Back to archive"}).click();
    await page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("link").first().waitFor();
    await page.unroute("**/api/broadcasts?scope=current");
    const beforeResume=requests.filter(u=>u.includes("/api/broadcasts?scope=current")).length;
    const resumed=page.waitForResponse(r=>r.url().includes("/api/broadcasts?scope=current")&&r.status()===200);
    if(name==="mobile"){
      await page.getByRole("button",{name:"Open navigation"}).click();
      await page.getByRole("dialog",{name:"Navigation"}).getByRole("link",{name:"Live",exact:true}).click();
    }else{
      await page.getByRole("navigation",{name:"Broadcasts"}).getByRole("link",{name:"Live",exact:true}).click();
    }
    await page.waitForURL(base+"/");
    await resumed;
    await page.locator('a[href="/live/fixture1?from=live"]').waitFor();
    assert.equal(requests.filter(u=>u.includes("/api/broadcasts?scope=current")).length,beforeResume+1,"SPA return to Live loads current catalogue on demand");
    if(name==="mobile"){
      await page.evaluate(()=>{document.documentElement.style.fontSize="22px";document.documentElement.dataset.contrast="high"});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert(!(await page.locator(".nv-tournament-art").first().isVisible()),"decorative art yields width to large tournament titles");
      await page.screenshot({animations:"disabled",path:`${screenshots}/mobile-live-320-large-high-contrast.png`});
    }
    // Launch a large catalogue without scrolling: the browser should not
    // eagerly request all event images. Use authored fixture images only.
    const large=Array.from({length:80},(_,i)=>({...list[0],tour:{...list[0].tour,
      id:"large-"+i,name:"Synthetic large-list event "+i,image:art("large-"+(100+i))}}));
    await page.unroute("**/api/broadcasts?scope=current");
    await page.route("**/api/broadcasts?scope=current",route=>route.fulfill({json:large}));
    const beforeLargeArt=artRequests.length;
    await page.goto(base+"/");
    await page.getByText("Synthetic large-list event 0",{exact:true}).waitFor();
    assert.equal(await page.getByRole("list",{name:"Broadcast tournaments"}).getByRole("link").count(),80);
    await page.locator(".nv-tournament-art-image[data-loaded=true]").first().waitFor();
    const lazyInitial=artRequests.length-beforeLargeArt;
    assert(lazyInitial<80,"offscreen artwork must not all load initially");
    assert.deepEqual(errors,[]);
    qualification.push({name,rows:listGeometry.length,firstRowHeight:listGeometry[0].h,artRequests:artRequests.length,largeCatalogueInitialArtworkRequests:lazyInitial,
      absoluteArbitraryRequest:requests.some(x=>x.includes("bad.invalid")),errors:errors.length});
  }finally{await browser.close();}
}
console.log(JSON.stringify(qualification));
