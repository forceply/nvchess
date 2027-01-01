// Opt-in local benchmark, exact same synthetic response and observable UI work
// for each candidate. No public provider calls, no timing threshold or speed claim.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
const base='http://127.0.0.1:'+Number(process.env.NVCHESS_GAME_BENCH_PORT||3839),out=process.env.NVCHESS_GAME_BENCH_RECEIPT;if(!out)throw Error('receipt path required');
const trials=Number(process.env.NVCHESS_GAME_BENCH_TRIALS||6),repeats=Number(process.env.NVCHESS_GAME_BENCH_REPEATS||3);assert(Number.isInteger(trials)&&trials>=2&&trials<=20&&Number.isInteger(repeats)&&repeats>=2&&repeats<=8);
const browser=await chromium.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});const rows=[];
try{for(const [view,width,height,mobile] of [['phone',390,844,true],['desktop',1440,900,false]])for(let trial=0;trial<trials;trial++){
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'});
 const seed=await (await page.request.get(base+'/api/broadcasts/round-data/test1234')).json(),original=seed.games[1];const games=[...seed.games,...Array.from({length:497},(_,i)=>({id:`benchmark-game-${i+4}`,result:'1/2-1/2',pgn:`[White "Benchmark White ${i+4}"]\n[Black "Benchmark Black ${i+4}"]\n[Result "1/2-1/2"]\n\n1. e4 e5 1/2-1/2`}))];assert.equal(games.length,500);
 await page.route('**/api/broadcasts/round-data/test1234',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...seed,games,revision:'synthetic-500-identical'})}));
 const start=performance.now();await page.goto(base+'/live/fixture1/test1234/'+original.id+'?from=archive');const count=page.getByRole('button',{name:'Game 2 of 500. Choose game',exact:true});await count.waitFor();await page.locator('.nv-board-surface [data-square="e2"]').waitFor();const loaded=performance.now()-start;
 const closedRows=await page.locator('.nv-game-picker-list a').count(),closedDom=await page.locator('.nv-game-picker').evaluate(e=>e.querySelectorAll('*').length);
 const opened=[];for(let j=0;j<repeats;j++){const t=performance.now();await count.click();await page.getByRole('dialog',{name:'Choose game'}).waitFor();assert.equal(await page.getByRole('dialog',{name:'Choose game'}).getByRole('link').count(),500);const exact=await page.locator('.nv-game-picker-list a').first().getAttribute('aria-label');assert(exact.startsWith('Game 1. White Zoë Example'));opened.push(performance.now()-t);if(mobile&&process.env.NVCHESS_EXPECT_COMPACT_PICKER==='1'){const g=await page.getByRole('dialog',{name:'Choose game'}).evaluate(e=>{const r=e.getBoundingClientRect(),list=e.querySelector('.nv-game-picker-list');const first=list.querySelector('a'),last=list.querySelector('a:last-child');list.scrollTop=list.scrollHeight;return{h:r.height,bottom:r.bottom,vh:innerHeight,listHeight:list.clientHeight,listScroll:list.scrollHeight,scrollTop:list.scrollTop,first:!!first,last:!!last}});assert(g.h<=g.vh*.78+2&&Math.abs(g.bottom-g.vh)<=2&&g.listScroll>g.listHeight&&g.scrollTop>0&&g.first&&g.last,JSON.stringify(g));}await page.keyboard.press('Escape');await page.getByRole('dialog',{name:'Choose game'}).waitFor({state:'hidden'});}
 rows.push({view,trial,loadedMs:loaded,closedRows,closedDom,openedMs:opened});await page.close();
}}finally{await browser.close()}
await writeFile(out,JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(rows));
