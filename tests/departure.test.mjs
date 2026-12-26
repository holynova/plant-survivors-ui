import test from 'node:test';
import assert from 'node:assert/strict';
import {changeStarter,editReserves,reservePairs,suggestReserves,departurePool,readDeparture} from '../src/game/departure.ts';
import {parseSave} from '../src/game/progression.ts';
import {activePlants,plantIds} from '../src/game/plants.ts';
import {createRun,choices} from '../src/game/simulation.ts';
const all=parseSave({plants:plantIds,unlocked:2});
const fresh=parseSave({});
const base=readDeparture(null,all,[]);
test('a first visit offers owned weapons with exactly one starting plant',()=>{
 const initial=readDeparture(null,fresh,[]);
 assert.deepEqual(initial.reserves,['ice','boomerang','mushroom','cabbage']);
 assert.equal(changeStarter(initial,'coconut',fresh.plants),initial);
 assert.equal(editReserves(initial,'sunflower',fresh.plants),initial);
 assert.deepEqual(readDeparture('broken',fresh,[]),initial);
});
test('old candidate lists, deliberate solo play and saved hero/map survive validation',()=>{
 const old=readDeparture(null,fresh,['ice','ice','bag','pea','coconut']);
 assert.deepEqual(old.reserves,['ice']);
 const solo=editReserves(old,'ice',fresh.plants);
 assert.deepEqual(readDeparture(JSON.stringify(solo),fresh,['ice']),solo);
 const d={...base,hero:'rusty',stage:2};
 assert.deepEqual(readDeparture(JSON.stringify(d),all,[]),d);
 assert.equal(readDeparture(JSON.stringify(d),fresh,[]).stage,0);
 assert.equal(readDeparture('{"starter":"laser","hero":"toString","reserves":["pea","ice","ice"]}',fresh,[]).hero,'dave');
});
test('changing starter never drops an unrelated reserve even when full',()=>{
 assert.equal(base.reserves.length,7);
 for(const id of activePlants){
  const next=changeStarter(base,id,all.plants);
  assert.equal(next.starter,id);
  assert.deepEqual(changeStarter(next,base.starter,all.plants),base);
  assert.ok(!next.reserves.includes(id));
  const pool=departurePool(next,all.plants);
  const run=createRun(next.starter,0,41,'dave',{unlockedPlants:pool});
  assert.deepEqual(run.plants,{[id]:1});
  assert.deepEqual(run.allowedPlants,pool);
  assert.equal(pool.filter(p=>activePlants.includes(p)).length,8);
  for(let i=0;i<120;i++)assert.ok(choices(run).every(p=>pool.includes(p)));
 }
});
test('replacing a reserve is atomic and a suggestion never unlocks plants',()=>{
 assert.equal(editReserves(base,'laser',all.plants),base);
 assert.equal(editReserves(base,'laser',all.plants,'pea'),base);
 assert.deepEqual(editReserves(base,'laser',all.plants,'ice').reserves,['laser',...base.reserves.slice(1)]);
 assert.ok(suggestReserves('ice',fresh.plants).every(p=>fresh.plants.includes(p)&&p!=='ice'));
 assert.equal(suggestReserves('magnet',all.plants)[0],'lightning');
});
test('previewed pairs follow the available fire, frost and electricity prerequisites',()=>{
 assert.deepEqual(reservePairs({...base,starter:'ice',reserves:['pea']},fresh.plants),[]);
 assert.deepEqual(reservePairs({...base,starter:'ice',reserves:['pea']},all.plants).map(r=>r.name),['蒸爆']);
 assert.deepEqual(reservePairs(readDeparture(null,fresh,[]),fresh.plants).map(r=>r.name),['霜裂','蒸爆']);
 assert.deepEqual(reservePairs({...base,starter:'magnet',reserves:['lightning']},all.plants).map(r=>r.name),['引雷']);
});
