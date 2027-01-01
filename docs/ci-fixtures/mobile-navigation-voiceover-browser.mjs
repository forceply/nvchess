import {chromium,webkit} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const base="http://127.0.0.1:3839",out="test-results/nvchess-mobile-navigation-voiceover";
await mkdir(out,{recursive:true});const receipt=[];
const local=process.env.NVCHESS_TEST_LOCAL_CHROMIUM,localWebKit=process.env.NVCHESS_TEST_LOCAL_WEBKIT;
const engines=local?[["chromium-local",chromium],...(localWebKit?[["webkit-local",webkit]]:[])]:[["chromium",chromium],["webkit",webkit]];
const cases=[["narrow",320,800,false],["phone",390,844,false],["large",430,932,false],["landscape",740,390,false],["text200",390,844,true]];
const wait=x=>x.waitFor({state:"visible",timeout:30000});
for(const [engineName,engine] of engines)for(const [label,width,height,text200] of cases){
 const browser=await engine.launch({headless:true,...(engine===chromium&&local?{executablePath:local}:engine===webkit&&localWebKit?{executablePath:localWebKit}:{})});try{
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base+"/");await wait(page.getByText("Synthetic accessibility fixture",{exact:true}));
 if(text200)await page.evaluate(()=>{document.documentElement.style.fontSize="200%"});
 const trigger=page.getByRole("button",{name:"Open navigation",exact:true}),modal=page.getByRole("dialog",{name:"Navigation"}),close=modal.getByRole("button",{name:"Close navigation"});
 const geom=()=>page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};return {scrollY:scrollY,scrollX:scrollX,width:document.documentElement.scrollWidth,viewport:innerWidth,header:rect(document.querySelector(".nv-header")),dialog:rect(document.querySelector(".nv-mobile-menu"))}});
 const before=await geom();assert(before.width<=before.viewport+1);
 const opened=[];
 for(let round=0;round<3;round++){
  await trigger.click();await wait(modal);await page.waitForTimeout(220);
  const g=await geom();assert.deepEqual(g.header,before.header,"background header never jumps");assert.equal(g.scrollY,before.scrollY);assert(g.width<=g.viewport+1);assert(g.dialog.every((v,i)=>Math.abs(v-[0,0,width,height][i])<=0.1),"full viewport within CSS subpixel quantization");
  const rows=await modal.locator(".nv-menu-group > a,.nv-menu-group > button").evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent.trim(),width:r.width,height:r.height,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}}));assert.equal(rows.length,8);assert(rows.every(r=>r.height>=48&&r.scrollWidth<=r.clientWidth+1),"grouped comfortable targets no overflow");
  // Zoomed text may wrap between words, not fragment familiar labels mid-word.
  const splitWords=await modal.locator(".nv-menu-group > a > span:first-of-type,.nv-menu-group > button > span:first-of-type").evaluateAll(es=>es.flatMap(e=>{const node=e.firstChild;if(node?.nodeType!==Node.TEXT_NODE)return [];return [...node.textContent.matchAll(/\S+/g)].filter(m=>{const r=new Range();r.setStart(node,m.index);r.setEnd(node,m.index+m[0].length);return r.getClientRects().length>1}).map(m=>m[0])}));assert.deepEqual(splitWords,[],"labels wrap only at word boundaries");
  assert(await modal.locator(".nv-menu-group > a,.nv-menu-group > button").evaluateAll(es=>es.every(e=>{const icon=e.querySelector('svg'),label=e.querySelector('span');if(!icon||!label)return true;return icon.getBoundingClientRect().right+1<=label.getBoundingClientRect().left})),"icons do not collide with zoomed labels");
  assert.equal(await modal.locator(".nv-menu-head .nv-brand-graphic img:visible").count(),1);assert(await modal.locator(".nv-menu-head .nv-brand-graphic img:visible").first().getAttribute("src").then(s=>s.includes("lockup")));
  if(round===0){assert.equal(await close.evaluate(e=>getComputedStyle(e).outlineStyle),"none","pointer initial focus not visually distracting");await page.screenshot({path:out+"/"+engineName+"-"+label+"-light.png"});}
  if(round===1){await page.keyboard.press("Tab");assert(await modal.evaluate(e=>e.contains(document.activeElement)));await page.keyboard.press("Escape");}
  else await close.click();
  await modal.waitFor({state:"hidden"});const after=await geom();assert.equal(after.scrollY,before.scrollY);assert.deepEqual(after.header,before.header);assert(after.width<=after.viewport+1);assert.equal(await trigger.getAttribute("aria-expanded"),"false");opened.push(g);
 }
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await trigger.click();await wait(modal);assert.equal(await modal.locator(".nv-menu-surface").evaluate(e=>getComputedStyle(e).animationName),"none");
 await page.screenshot({path:out+"/"+engineName+"-"+label+"-dark.png"});const contrast=modal.getByRole("button",{name:"High contrast",exact:true});await contrast.click();assert.equal(await contrast.getAttribute("aria-pressed"),"true");await page.screenshot({path:out+"/"+engineName+"-"+label+"-contrast.png"});
 await modal.getByRole("button",{name:"Keyboard shortcuts",exact:true}).click();await wait(page.getByRole("dialog",{name:"About and keyboard shortcuts"}));await page.keyboard.press("Escape");assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("aria-label")),"Open navigation");
 // One actual accessible row stop, no separate title/provider/date nodes.
 for(const [path,title] of [["/","Synthetic accessibility fixture"],["/future","Synthetic upcoming championship"],["/archive","Synthetic archived championship"]]){
  await page.goto(base+path);const card=page.locator(".nv-tournament-link").filter({hasText:title}).first();await wait(card);
  const name=await card.getAttribute("aria-label");assert(name.includes(title));assert((name.match(/Lichess/g)||[]).length===1);assert.equal(await card.locator(".nv-tournament-main[aria-hidden=true],.nv-tournament-trailing[aria-hidden=true]").count(),2);assert.equal(await card.locator("a,button,input,select,[tabindex]:not([tabindex='-1'])").count(),0);
  const tree=await card.ariaSnapshot();assert(tree.includes('link'));assert.equal((tree.match(/\blink\b/g)||[]).length,1);assert(!/\n\s+- (text|strong|generic|img):/.test(tree),"no extra text fragment or decorative AX child");
  receipt.push({engine:engineName,case:label,path,name,tree});
 }
 assert.deepEqual(errors,[]);receipt.push({engine:engineName,case:label,geometry:opened,before});console.log(engineName+" "+label+" PASS");
 }finally{await browser.close()}
}
await writeFile(out+"/receipt.json",JSON.stringify(receipt,null,2)+"\n");
