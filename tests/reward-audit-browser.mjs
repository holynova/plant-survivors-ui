// Run from the project root. Only an isolated Playwright context sees the fixture.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';

const root='.artifacts/reap';
mkdirSync(root,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});
let browser;
try{
 await server.listen();
 const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync(mac)?mac:undefined)});
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(8000);
 const ready=()=>p.locator('.loading-screen').waitFor({state:'detached',timeout:20000});
 const tap=q=>p.locator(q).tap();
 const state=()=>p.evaluate(()=>window.__gardenQA.snapshot());
 const shot=id=>p.screenshot({path:root+'/'+id+'.png',scale:'css'});
 const storage=()=>p.evaluate(()=>{
  const tx=JSON.parse(localStorage.getItem('garden-transaction-v1'));
  const run=JSON.parse(tx.checkpoint)?.run;
  return {coins:tx.save.coins,gems:tx.save.gems,unlocked:tx.save.unlocked,best:tx.save.best,
   settled:tx.save.settled.length,bossKills:run?.bossKills,time:run?.time,status:run?.status};
 });
 const enter=async()=>{
  await p.goto(server.resolvedUrls.local[0]);await p.locator('.camp-actions .gold').waitFor();
  await ready();
  await shot('lobby');await tap('.camp-actions .gold');
  await p.locator('canvas').waitFor();
 };
 const reload=async()=>{await p.reload();await ready();};
 const pause=async()=>{await tap('[aria-label="暂停战斗"]');await p.locator('.pause-modal').waitFor()};
 const retreat=async()=>{
  await tap('.pause-tabs button:last-child');
  await tap('.forge-retreat');
  await tap('.forge-abandon .gold');
 };
 const boss=async()=>{
  await p.evaluate(async()=>{
   const qa=window.__gardenQA;
   const {spawnEnemy,hitEnemy}=await import('/src/game/simulation.ts');
   const s=qa.snapshot();
   Object.assign(s,{time:160,seed:431,hp:65,level:8,nextXp:78,xp:0,spawn:999,eliteWave:5,bossWaves:1,
    bossSpawned:true,plants:{pea:4,ice:2,walnut:1,cabbage:1},maxHp:150,enemies:[],drops:[],shots:[],
    tutorial:{moved:25,collected:true,upgraded:true},
    kills:120,coins:10,hostileShots:[],events:[],lastDamage:'僵尸近身攻击',lastHealDrop:150});
   const e=spawnEnemy(s,'boss-trim',s.x+100,s.y-125,1,0,{boss:true});
   hitEnemy(s,e,100,'pea');
   qa.fixture(s);
  });
  await p.locator('[aria-label="首领奖励"]').waitFor();
 };
 await enter();
 await boss();
 const dropped=await state();
 assert.equal(dropped.bossKills,1);
 assert.equal(dropped.xp,20);
 assert.equal(dropped.drops.some(d=>d.kind==='sun'),false);
 assert.equal(dropped.drops.filter(d=>d.kind==='coin').length,10);
 assert.equal(dropped.drops.filter(d=>d.kind==='gem').length,4);
 assert.equal((await storage()).unlocked,1);
 await shot('boss-reward');
 await reload();
 await tap('.continue-run');
 await p.locator('[aria-label="首领奖励"]').waitFor();
 assert.deepEqual((await state()).choices,dropped.choices);
 const claim=async()=>{
  await tap('.upgrade-choice[aria-label^="豌豆射手"]');
  assert.equal((await state()).plants.pea,5);
  assert.equal((await state()).rewards.claim,'claimed');
 };
 await claim();
 const report={dropped:dropped.drops.map(d=>[d.kind,d.value]),xp:dropped.xp,errors};
 // Walk the player across the actual treasure pile using the real controls.
 await p.keyboard.down('d');await p.keyboard.down('w');
 await p.waitForFunction(()=>window.__gardenQA.snapshot().coins>10);
 await p.keyboard.up('d');await p.keyboard.up('w');
 await shot('boss-pickup');
 await pause();
 report.afterKill=await storage();
 await reload();
 await tap('.camp-actions .gold');
 await shot('overwrite');
 await tap('.new-run .gold');
 await p.locator('canvas').waitFor();
 report.replaced=await storage();
 assert.equal(report.replaced.unlocked,1);
 assert.equal(report.replaced.best,121);
 assert.equal(report.replaced.coins,report.afterKill.coins);
 assert.equal(report.replaced.settled,1);
 // Same encounter, this time explicitly finish the run with no landmarks touched.
 await boss();
 await claim();
 await pause();
 await retreat();
 report.immediateRetreat=await storage();
 await p.locator('.forge-result').waitFor();
 report.result=await p.locator('.forge-result').innerText();
 assert.match(report.result,/已主动撤退/);
 assert.doesNotMatch(report.result,/种子箱已送回/);
 assert.equal(report.immediateRetreat.settled,2);
 assert.equal(report.immediateRetreat.status,undefined);
 report.objectives=(await state()).objectives;
 report.settled=await storage();
 await shot('retreat');
 await tap('.result-actions .gold');
 await p.locator('canvas').waitFor();
 await p.evaluate(()=>{
  const qa=window.__gardenQA,s=qa.snapshot(),well=s.landmarks.find(point=>point.kind==='well');
  qa.fixture({x:well.x,y:well.y,spawn:999,enemies:[],shots:[],tutorial:{moved:4,collected:true,upgraded:false}});
 });
 await p.waitForFunction(()=>window.__gardenQA.snapshot().time>=4);
 const full=await state();
 report.fullWell={hp:full.hp,maxHp:full.maxHp,well:full.landmarks.find(point=>point.kind==='well')};
 assert.equal(report.fullWell.well.done,false);
 await shot('full-well');
 await pause();
 await retreat();
 await reload();
 report.resumableAfterRetreat=await p.locator('.continue-run').count();
 report.afterQuickReload=await storage();
 assert.equal(report.resumableAfterRetreat,0);
 assert.equal(report.afterQuickReload.settled,3);
 await p.evaluate(()=>{
  const key='garden-transaction-v1',tx=JSON.parse(localStorage.getItem(key));
  tx.save.gems=15;localStorage.setItem(key,JSON.stringify(tx));
 });
 await reload();
 await tap('[aria-label="解锁植物"]');await tap('.shop-tabs button:nth-child(3)');
 await shot('frames');
 const buy='[data-frame="frost"] button';
 await tap(buy);assert.equal((await storage()).gems,15);
 await tap(buy);assert.equal((await storage()).gems,3);
 await reload();await tap('.camp-actions .gold');
 await p.locator('.weapon-dock[data-frame="frost"]').waitFor();
 writeFileSync(root+'/browser.json',JSON.stringify(report,null,2));
 console.log(report);
 assert.deepEqual(errors,[]);
}finally{
 await browser?.close();
 await server.close();
}
