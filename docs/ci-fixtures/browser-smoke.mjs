import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base='http://127.0.0.1:3839';
const wait=async(locator)=>{await locator.waitFor({state:'visible',timeout:20000});};
const agents={desktop:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',mobile:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1'};
const cases=process.env.NVCHESS_TEST_LOCAL_CHROMIUM?[['local-chromium',chromium,390,844,true]]:[['chromium-desktop',chromium,1440,900,false],['chromium-mobile',chromium,320,800,true],['webkit-mobile',webkit,390,844,true]];
await mkdir('test-results/nvchess',{recursive:true});
for(const [name,engine,width,height,mobile] of cases){
 const browser=await engine.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});
 const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?agents.mobile:agents.desktop});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const noOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' horizontal document overflow');
 await p.goto(base);await wait(p.getByText('Synthetic accessibility fixture',{exact:true}));await noOverflow();
 if(mobile){const nav=p.getByRole('button',{name:"Open navigation"});await nav.click();await wait(p.getByRole('dialog'));await p.keyboard.press('Escape');assert(!(await p.getByRole('dialog').isVisible()));}
 await p.getByText('Synthetic accessibility fixture',{exact:true}).click();await wait(p.getByRole('button',{name:'Standings',exact:true}));
 for(const view of ['Standings','Pairings','Starting list','Schedule']){await p.getByRole('button',{name:view,exact:true}).click();await wait(p.getByRole('region',{name:'Tournament results'}));await noOverflow();await wait(p.getByRole('table').first());}
 await p.getByRole('button',{name:'Rounds',exact:true}).click();await p.getByText('Round 1',{exact:true}).click();
 await wait(p.getByText(/Zoë Example/));const gameLink=p.getByRole('link').filter({hasText:/Zoë Example/});await gameLink.click();
 await wait(p.getByRole('article',{name:'Broadcast game'}));await noOverflow();
 assert.equal(await p.getByRole('gridcell').count(),64,'single accessible board');
 const first=p.getByRole('button',{name:'First position',exact:true});await first.click();
 await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));
 assert.equal(await p.getByRole('gridcell',{name:/\b(?:white|black) (?:pawn|knight|bishop|rook|queen|king)\b/i}).count(),32,'initial occupied squares');
 await p.waitForFunction(()=>{const pieces=Array.from(document.querySelectorAll('.nv-board-surface img'));return pieces.length>=32&&pieces.every(img=>img.complete&&img.naturalWidth>0&&img.src.startsWith('data:image/'));},{},{timeout:15000});
 await p.getByRole('button',{name:'Explore board',exact:true}).click();
 assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('role')),'gridcell');
 await p.keyboard.press('ArrowRight');await p.keyboard.press('Backspace');assert.match(await p.evaluate(()=>document.activeElement?.getAttribute('aria-label')??''),/Replay controls/);
 await p.keyboard.press('ArrowRight');await wait(p.locator('button[data-node][aria-current=true]'));
 await p.keyboard.press('ArrowUp');await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));
 const entry=p.getByLabel('Personal move');await entry.fill('d4');await p.getByRole('button',{name:'Play',exact:true}).click();await wait(p.getByRole('button',{name:'Promote variation'}));
 await p.getByRole('button',{name:'Remove variation'}).click();await p.getByRole('alertdialog').getByRole('button',{name:'Remove',exact:true}).click();
 if(name==='chromium-desktop'||name==='local-chromium'){
  await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));
  await p.route('**/api/broadcasts/round-data/test1234',async r=>{const response=await r.fetch({url:base+'/api/broadcasts/round-data/test1234?fixtureRevision=append'});await r.fulfill({response});});
  await wait(p.getByRole('button',{name:'3. Bb5',exact:true}));
  await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));
  assert.equal(await p.locator('button[data-node][aria-current=true]').count(),0,'inspection stays on root despite append');
 }
 await p.getByRole('button',{name:'Return to Live',exact:true}).click();await wait(p.getByText('Following live',{exact:true}));
 await noOverflow();assert.deepEqual(errors,[],'browser uncaught errors');
 if(name==='chromium-desktop'||name==='local-chromium'){await p.getByRole('button',{name:'Enable engine',exact:true}).click();await wait(p.locator('.nv-engine-line').first());await p.locator('.nv-engine-line').first().click();await wait(p.getByRole('button',{name:'Add personal variation'}));await p.getByRole('button',{name:'Next preview move'}).click();await p.getByRole('button',{name:'Close preview'}).click();await p.getByRole('button',{name:'Disable engine',exact:true}).click();await p.getByRole('button',{name:'Return to Live',exact:true}).click();assert.deepEqual(errors,[],'engine browser errors');}
 await p.screenshot({path:'test-results/nvchess/'+name+'.png',fullPage:true});await browser.close();console.log(name+' actual production browser route/board/results/keyboard/personal-edit PASS');
}
