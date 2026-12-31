import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base='http://127.0.0.1:3839';
const wait=async(locator)=>{await locator.waitFor({state:'visible',timeout:20000});};
const agents={desktop:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',mobile:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1'};
const cases=process.env.NVCHESS_TEST_LOCAL_CHROMIUM?[['local-owner',chromium,1920,999,false],['local-desktop',chromium,1801,1021,false],['local-mobile',chromium,390,844,true]]:[['chromium-owner',chromium,1920,999,false],['chromium-desktop',chromium,1801,1021,false],['chromium-compact',chromium,1280,800,false],['chromium-mobile',chromium,320,800,true],['webkit-desktop',webkit,1440,900,false],['webkit-mobile',webkit,390,844,true]];
await mkdir('test-results/nvchess',{recursive:true});
for(const [name,engine,width,height,mobile] of cases){
 const browser=await engine.launch({headless:true,...(process.env.NVCHESS_TEST_LOCAL_CHROMIUM?{executablePath:process.env.NVCHESS_TEST_LOCAL_CHROMIUM}:{})});
 const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,userAgent:mobile?agents.mobile:agents.desktop});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const noOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' horizontal document overflow');
 await p.goto(base);await wait(p.getByText('Synthetic accessibility fixture',{exact:true}));await noOverflow();
 const search=p.getByRole('searchbox');assert.equal(await search.count(),0,'search hidden initially');
 await p.keyboard.press('/');await wait(search);await search.fill('accessibility');assert.equal(await p.getByText('Synthetic accessibility fixture',{exact:true}).count(),1);
 await search.press('Escape');assert.equal(await search.count(),0);assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Open search');
 await p.getByRole('button',{name:'Open search',exact:true}).click();await wait(search);assert.equal(await search.inputValue(),'accessibility','search text retained');await search.fill('');await search.press('Escape');
 if(mobile){const nav=p.getByRole('button',{name:"Open navigation"});await nav.click();await wait(p.getByRole('dialog'));await p.keyboard.press('Escape');assert(!(await p.getByRole('dialog').isVisible()));}
 await p.screenshot({path:'test-results/nvchess/'+name+'-live.png',fullPage:true});await p.getByText('Synthetic accessibility fixture',{exact:true}).click();await wait(p.getByRole('button',{name:'Standings',exact:true}));
 for(const view of ['Standings','Pairings','Starting list','Schedule']){await p.getByRole('button',{name:view,exact:true}).click();await wait(p.getByRole('region',{name:'Tournament results'}));await noOverflow();await wait(p.getByRole('table').first());if(view==='Standings'){await wait(p.getByRole('columnheader',{name:'Match pts'}));await p.screenshot({path:'test-results/nvchess/'+name+'-standings.png',fullPage:true});}}
 // Independently exercise the view contract: a known individual event never gains
 // a Match pts column, even if an unexpected source field happens to exist.
 await p.route('**/results?view=standings',async route=>{const response=await route.fetch();const body=await response.json();body.snapshot.view.participant_kind='individual';await route.fulfill({response,json:body})});
 await p.getByRole('button',{name:'Standings',exact:true}).click();await wait(p.getByRole('columnheader',{name:'Points',exact:true}));assert.equal(await p.getByRole('columnheader',{name:'Match pts',exact:true}).count(),0);await p.screenshot({path:'test-results/nvchess/'+name+'-individual-standings.png',fullPage:true});
 await p.unroute('**/results?view=standings');
 await p.getByRole('button',{name:'Rounds',exact:true}).click();await p.getByText('Round 1',{exact:true}).click();
 await wait(p.getByText(/Zoë Example/));await p.screenshot({path:'test-results/nvchess/'+name+'-round.png',fullPage:true});
 const items=await p.locator('.nv-list [role=listitem]').all();assert(items.length>=3);const boxes=await Promise.all(items.map(i=>i.boundingBox()));assert(boxes.slice(1).every((b,i)=>b.y>boxes[i].y&&Math.abs(b.x-boxes[i].x)<=1),'one game per list row');
 const finishedLink=await p.getByRole('link').filter({hasText:/Taylor Example/}).getAttribute('href');
 const castlingLink=await p.getByRole('link').filter({hasText:/Castle Example/}).getAttribute('href');
 await p.goto(base+castlingLink);await wait(p.getByRole('article',{name:'Broadcast game'}));assert.equal(await p.getByRole('button',{name:/Return to Live|Latest official position/}).count(),0);
 await p.keyboard.type('O-O');await wait(p.getByText('Typing: O-O',{exact:true}));assert.equal(await p.locator('button[data-node][aria-current=true]').count(),0,'both castlings remain ambiguous');await p.keyboard.type('-O');await wait(p.getByRole('button',{name:'Promote variation'}));await wait(p.getByRole('gridcell',{name:/C1.*white king/i}));
 await p.goBack();await wait(p.getByText(/Taylor Example/));
 await p.goto(base+finishedLink);await wait(p.getByRole('article',{name:'Broadcast game'}));
 assert.equal(await p.getByRole('button',{name:/Return to Live|Latest official position/}).count(),0,'finished catch-up button absent');
 assert.equal(await p.locator('.nv-clock').count(),0,'finished game has no stale live clock');
 await p.keyboard.type('e');await wait(p.getByText('Typing: e',{exact:true}));await p.keyboard.press('Backspace');assert.equal(await p.getByText('Typing: e',{exact:true}).count(),0);
 await p.keyboard.type('e');await p.keyboard.press('Escape');assert.equal(await p.getByText('Typing: e',{exact:true}).count(),0);
 await p.keyboard.press('Control+e');await p.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'e',isComposing:true,bubbles:true})));assert.equal(await p.getByText('Typing: e',{exact:true}).count(),0,'modified/IME input not consumed');
 await p.keyboard.type('e5');await wait(p.locator('#sr-status').filter({hasText:'Illegal move: e5'}));assert.equal(await p.locator('.nv-typed-feedback').innerText(),'Illegal move: e5');
 await p.keyboard.type('e2e4');await wait(p.getByRole('gridcell',{name:/E4.*white pawn/i}));await wait(p.getByRole('button',{name:'Promote variation'}));await p.getByRole('button',{name:'Remove variation'}).click();await p.getByRole('alertdialog').getByRole('button',{name:'Remove',exact:true}).click();await wait(p.getByRole('gridcell',{name:/E2.*white pawn/i}));
 await p.goto(base+finishedLink);await wait(p.getByRole('article',{name:'Broadcast game'}));
 await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));await p.keyboard.press('ArrowRight');await wait(p.getByRole('gridcell',{name:/D4.*white pawn/i}));
 assert.equal((await p.locator('button[data-node][aria-current=true]').innerText()).trim(),'d4','first direct-load arrow before click');
 assert.equal(await p.locator('.nv-score-row').first().locator('.nv-move-number').count(),1);
 assert.equal((await p.locator('.nv-score-row').first().locator('.nv-score-move').nth(1).innerText()).trim(),'d5','black SAN has no redundant move number');
 const geom=async()=>p.evaluate(()=>Array.from(document.querySelectorAll('.nv-board-surface,.nv-replay,.nv-score-panel,.nv-engine-panel')).filter(el=>el.getClientRects().length).map(el=>{let r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
 if(!mobile){assert(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'desktop document must fit vertically');const layout=await p.evaluate(()=>{const box=s=>document.querySelector(s).getBoundingClientRect();const g=box('.nv-game-geometry'),b=box('.nv-board-surface'),r=box('.nv-replay'),players=[...document.querySelectorAll('.nv-player-strip')].map(el=>el.getBoundingClientRect().height);const gap=parseFloat(getComputedStyle(document.querySelector('.nv-board-column')).rowGap);return {width:b.width,height:b.height,expected:Math.min(g.height-r.height-players.reduce((a,b)=>a+b,0)-gap*3,g.width-24*parseFloat(getComputedStyle(document.documentElement).fontSize)),replayBottom:r.bottom,geometryBottom:g.bottom,columns:getComputedStyle(document.querySelector('.nv-workbench')).gridTemplateColumns.trim().split(/\s+/).length}});assert(Math.abs(layout.width-layout.height)<=1,'square board');assert(layout.width>=layout.expected-8&&layout.replayBottom<=layout.geometryBottom+1,'board uses maximum available height without clipping replay');if(width>=1536)assert.equal(layout.columns,2,'wide board + scoresheet + engine three functional columns');}
 await p.screenshot({path:'test-results/nvchess/'+name+'-finished.png',fullPage:true});if(name==='local-owner'||name==='chromium-owner'){await p.emulateMedia({colorScheme:'dark'});await p.screenshot({path:'test-results/nvchess/'+name+'-dark.png',fullPage:true});await p.emulateMedia({colorScheme:'light'});}
 await p.getByRole('button',{name:'Board settings',exact:true}).click();await wait(p.getByRole('dialog',{name:'Board settings'}));await p.keyboard.press('Escape');assert.match(await p.evaluate(()=>document.activeElement?.getAttribute('aria-label')??''),/Replay controls/);await p.keyboard.press('ArrowRight');await wait(p.getByRole('gridcell',{name:/D5.*black pawn/i}));
 await p.getByRole('button',{name:'Notation',exact:true}).click();await p.keyboard.press('ArrowRight');await p.keyboard.press('Backspace');assert.match(await p.evaluate(()=>document.activeElement?.getAttribute('aria-label')??''),/Replay controls/);
 if(!mobile){await p.setViewportSize({width:Math.floor(width/2),height:Math.floor(height/2)});await noOverflow();await p.screenshot({path:'test-results/nvchess/'+name+'-zoom2x.png',fullPage:true});await p.setViewportSize({width,height});}

 await p.getByRole('link',{name:'Back to round'}).click();await wait(p.getByText(/Zoë Example/));
 const gameLink=p.getByRole('link').filter({hasText:/Zoë Example/});await gameLink.click();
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
 await p.getByRole('button',{name:'Enter move',exact:true}).click();await wait(p.getByRole('dialog',{name:'Enter personal move'}));const entry=p.getByRole('textbox',{name:'Personal move',exact:true});await entry.fill('d44');await entry.press('Backspace');assert.equal(await entry.inputValue(),'d4','normal Backspace editing preserved');await p.getByRole('button',{name:'Play',exact:true}).click();await wait(p.getByRole('button',{name:'Promote variation'}));
 await p.getByRole('button',{name:'Remove variation'}).click();await p.getByRole('alertdialog').getByRole('button',{name:'Remove',exact:true}).click();
 if(name==='chromium-owner'||name==='local-owner'||name==='chromium-desktop'||name==='local-desktop'){
  await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));
  await p.route('**/api/broadcasts/round-data/test1234',async r=>{const response=await r.fetch({url:base+'/api/broadcasts/round-data/test1234?fixtureRevision=append'});await r.fulfill({response});});
  await wait(p.getByRole('button',{name:'3. Bishop b5',exact:true}));
  await wait(p.getByRole('gridcell',{name:/D2.*white pawn/i}));
  assert.equal(await p.locator('button[data-node][aria-current=true]').count(),0,'inspection stays on root despite append');
 }
 await p.getByRole('button',{name:'Return to Live',exact:true}).click();await wait(p.getByText('Following live',{exact:true}));
 await noOverflow();assert.deepEqual(errors,[],'browser uncaught errors');
 if(name==='chromium-owner'||name==='local-owner'||name==='chromium-desktop'||name==='local-desktop'||name==='local-mobile'||name==='chromium-mobile'){if(mobile)await p.getByRole('button',{name:'Analysis',exact:true}).click(); const before=await geom();await p.getByRole('button',{name:'Enable engine',exact:true}).click();await wait(p.locator('.nv-engine-line').first());
 const depths=new Set();for(let i=0;i<20&&depths.size<3;i++){const depth=await p.locator('.nv-engine-depth').getAttribute('data-depth');depths.add(depth);if(!mobile){const after=await geom();assert.equal(after.length,before.length);for(let j=0;j<before.length;j++)for(let k=0;k<4;k++)assert(Math.abs(before[j][k]-after[j][k])<=1,'stable desktop widget geometry during actual engine updates');}else{const after=await geom();assert(Math.abs(before[0][2]-after[0][2])<=1&&Math.abs(before[0][1]-after[0][1])<=2,'mobile board geometry stable');}await p.waitForTimeout(350)}
 assert(depths.size>=3,'actual engine progressed across three depths');
 await p.screenshot({path:'test-results/nvchess/'+name+'-engine.png',fullPage:true});await p.locator('.nv-engine-line').first().click();await wait(p.getByRole('button',{name:'Add personal variation'}));await p.getByRole('button',{name:'Next preview move'}).click();await p.getByRole('button',{name:'Close preview'}).click();await p.getByRole('button',{name:'Disable engine',exact:true}).click();await p.getByRole('button',{name:'Return to Live',exact:true}).click();assert.deepEqual(errors,[],'engine browser errors');}
 await p.screenshot({path:'test-results/nvchess/'+name+'.png',fullPage:true});
 if(name==='local-owner'||name==='chromium-owner'){await p.unroute('**/api/broadcasts/round-data/test1234');await p.route('**/api/broadcasts/round-data/test1234',async r=>{const response=await r.fetch({url:base+'/api/broadcasts/round-data/test1234?fixtureRevision=finish'});await r.fulfill({response})});await wait(p.getByLabel('Result: 1/2-1/2'));assert.equal(await p.getByRole('button',{name:'Return to Live',exact:true}).count(),0,'live→finished catch-up immediately disappears');assert.equal(await p.locator('.nv-clock').count(),0);await p.screenshot({path:'test-results/nvchess/'+name+'-finished-transition.png',fullPage:true});}await p.goto(base+'/future');await wait(p.getByText('Synthetic upcoming championship',{exact:true}));await noOverflow();await p.screenshot({path:'test-results/nvchess/'+name+'-upcoming.png',fullPage:true});await p.goto(base+'/archive');await wait(p.getByText('Synthetic archived championship',{exact:true}));assert.equal(await p.getByRole('searchbox').count(),0);await p.keyboard.press('/');await wait(p.getByRole('searchbox'));await p.getByRole('searchbox').fill('archived');await p.getByRole('button',{name:'Submit tournament search'}).click();await wait(p.getByText('Synthetic archived championship',{exact:true}));await p.getByRole('button',{name:'Close search'}).click();await noOverflow();await p.screenshot({path:'test-results/nvchess/'+name+'-archive.png',fullPage:true});await p.goto(base+'/settings');await wait(p.getByRole('heading',{name:'Settings'}));
 const chrome=p.locator('.nv-header');await chrome.getByRole('button',{name:'High contrast',exact:true}).click();assert.equal(await p.evaluate(()=>document.documentElement.dataset.contrast),'high');
 const pref=p.locator('.nv-settings');assert.equal(await pref.getByRole('heading',{name:'Appearance',exact:true}).count(),0,'appearance controls stay in navbar');
 const buttons=[['P, N, R','pieceSpeech','letters'],['Anna, Bella, Cesar','fileSpeech','phonetic'],['Concise','moveSpeech','compact'],['Read move comments','comments',false],['Board sounds','sound',false],['Blue','boardTheme','blue']];
 for(const [label,key,value] of buttons){await pref.getByRole('button',{name:label,exact:true}).click();assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem('nv-game-preferences-v1'))[k],key),value);}
 await noOverflow();assert(await p.locator('.nv-theme-picker button').evaluateAll(buttons=>buttons.every(button=>{const box=button.getBoundingClientRect(),label=button.lastElementChild.getBoundingClientRect();return box.width>=44&&box.height>=44&&label.right<=box.right+1&&label.left>=box.left-1&&button.scrollWidth<=button.clientWidth+1})),'theme targets and label containment');await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:'test-results/nvchess/'+name+'-settings.png',fullPage:true});
 await p.reload();await wait(pref.getByRole('heading',{name:'Pronunciation'}));for(const [label,key,value] of buttons){assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem('nv-game-preferences-v1'))[k],key),value,'prefs persist across reload');assert.equal(await pref.getByRole('button',{name:label,exact:true}).getAttribute('aria-pressed'),typeof value==='boolean'?String(value):'true');}
 const help=chrome.getByRole('button',{name:'About and keyboard shortcuts',exact:true});await help.click();await wait(p.getByRole('dialog',{name:'About and keyboard shortcuts'}));await wait(p.getByRole('heading',{name:'Keyboard shortcuts'}));await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'About and keyboard shortcuts');
 await p.goto(base+finishedLink);await wait(p.getByRole('article',{name:'Broadcast game'}));await wait(p.getByRole('gridcell',{name:'Bella 1 white N',exact:true}));await wait(p.getByRole('gridcell',{name:'Eva 4',exact:true}));assert.equal(await p.getByRole('gridcell').count(),64);
 const themeColor=await p.locator('.nv-board-surface [style*="--gb-sq-dark"]').first().evaluate(el=>getComputedStyle(el).getPropertyValue('--gb-sq-dark').trim());assert.equal(themeColor,'#8ca2ad','selected board theme reaches native renderer');
 await p.keyboard.press('ArrowRight');await wait(p.getByRole('gridcell',{name:'David 4 white P',exact:true}));await wait(p.getByRole('button',{name:'1. David 4',exact:true}));assert.equal((await p.locator('#sr-status').innerText()).trim(),'1. David 4','compact move announcement uses configured phonetic files');
 await p.getByRole('button',{name:'7... Cesar 6',exact:true}).click();assert.equal((await p.locator('#sr-status').innerText()).trim(),'Cesar 6','move comments disabled without losing visible score comments');
 await p.getByRole('button',{name:'Board settings',exact:true}).click();await wait(p.getByRole('button',{name:'Enable board sounds',exact:true}));await p.keyboard.press('Escape');
 await noOverflow();await p.screenshot({path:'test-results/nvchess/'+name+'-configured-board.png',fullPage:true});
 await p.goto(base+'/settings');await wait(pref.getByRole('heading',{name:'Pronunciation'}));await pref.getByRole('button',{name:'Reset game settings',exact:true}).click();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('nv-game-preferences-v1')).boardTheme),'brown');assert.equal(await p.evaluate(()=>document.documentElement.dataset.contrast),'high','game reset does not alter navbar appearance');
 await browser.close();console.log(name+' actual production browser route/board/results/keyboard/personal-edit PASS');
}
