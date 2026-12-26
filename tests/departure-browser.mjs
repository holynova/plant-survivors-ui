import {chromium,webkit} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {plantIds,activePlants} from '../src/game/plants.ts';
import {DEPARTURE_KEY,departurePool} from '../src/game/departure.ts';
import {parseSave} from '../src/game/progression.ts';

const url=process.env.GARDEN_QA_URL||'http://127.0.0.1:5204/';
const root=process.env.GARDEN_QA_REPORT||'.artifacts/departure';
const engine=process.argv[2]||'chrome';
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync(mac)?mac:undefined)});
await mkdir(root,{recursive:true});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(6500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const locate=q=>p.locator(q);
 const tap=q=>locate(q).tap();
 const shot=label=>p.screenshot({path:root+'/'+engine+'-'+label+'.png',scale:'css',animations:'disabled'});
 const plan=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),DEPARTURE_KEY);
 const ready=()=>locate('.loading-screen').waitFor({state:'detached',timeout:20000});
 const reload=async()=>{await p.reload();await ready()};
 const snapshot=()=>p.evaluate(()=>window.__gardenQA.snapshot());
 await p.goto(url);await ready();
 await tap('.camp-actions .gold');
 await locate('canvas').waitFor();
 const original=await snapshot();
 assert.equal(original.starter,'pea');
 await reload();await tap('.camp-actions .gold');await tap('.new-run .cream-button');
 await tap('.continue-run');await locate('.pause-modal').waitFor();
 assert.equal((await snapshot()).runId,original.runId);
 await reload();
 const save=parseSave({plants:plantIds,unlocked:2,coins:325,gems:12});
 // Seed this private test context only. The actual menu must handle a full roster.
 await p.evaluate(({save,key})=>{
  localStorage.setItem('garden-transaction-v1',JSON.stringify({save,checkpoint:null}));
  localStorage.setItem(key,JSON.stringify({starter:'pea',reserves:save.plants.filter(id=>['ice','boomerang','cabbage','melon','cherry','cactus','mushroom'].includes(id))}));
 },{save,key:DEPARTURE_KEY});
 await p.goto(url+'?plants=1');await ready();
 const first=await plan();
 await tap('.route-map');await tap('.forge-map-tile:nth-child(3)');
 await tap('.route-hero');await tap('[data-hero=flora]');
 await locate('.starter-preview').waitFor();
 await shot('inventory');
 const classified=[];
 for(const button of (await locate('.seed-filters button').all()).slice(1)){
  await button.tap();
  classified.push(...await locate('[data-seed]').evaluateAll(arr=>arr.map(e=>e.dataset.seed)));
 }
 assert.deepEqual(classified.sort(),[...activePlants].sort());
 await tap('.seed-filters button:first-child');
 for(const id of activePlants){
  await tap('[data-seed='+id+']');
  assert.equal(await locate('.starter-grid [aria-pressed=true]').getAttribute('data-seed'),id);
  assert.equal((await plan()).starter,id);
 }
 await tap('[data-seed=ice]');
 const pending=await plan();
 assert.deepEqual(pending.reserves,first.reserves.map(id=>id==='ice'?'pea':id));
 await tap('.forge-loadout-summary');await tap('[data-seed=laser]');
 assert.equal(await locate('.forge-reserves .gold').isDisabled(),true);
 await shot('swap');
 assert.equal(await locate('.forge-reserves [data-seed]').count(),7);
 await tap('[data-seed=cherry]');await tap('.forge-reserves .cream-button');
 assert.deepEqual(await plan(),pending);
 await tap('.forge-loadout-summary');await tap('[data-seed=laser]');await tap('[data-seed=cherry]');
 await tap('.forge-reserves .gold');
 const saved=await plan();
 assert.equal(saved.reserves.length,7);
 assert.ok(saved.reserves.includes('laser')&&!saved.reserves.includes('cherry'));
 assert.equal(first.reserves.length,7);
 await reload();
 await shot('camp');
 await tap('.camp-actions .gold');await locate('canvas').waitFor();
 const run=await snapshot();
 assert.equal(run.hero,'flora');assert.equal(run.stage,2);assert.deepEqual(run.plants,{ice:1});
 assert.deepEqual(run.allowedPlants,departurePool(saved,save.plants));
 await reload();await tap('.camp-actions .gold');await tap('.new-run .gold');await locate('canvas').waitFor();
 assert.notEqual((await snapshot()).runId,run.runId);
 assert.deepEqual(errors,[]);
 console.log(engine,'direct start, resume, 23 starters, filters, full-roster swap and cancellation, reload and actual battle pool passed');
}finally{await browser.close()}
