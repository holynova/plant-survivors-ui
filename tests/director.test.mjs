import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPower,coinChance,updateDirector} from '../src/game/director.ts';
import {createRun,step,hitEnemy,spawnEnemy,select} from '../src/game/simulation.ts';
import {suggestUpgrade} from '../src/game/evolutions.ts';
import {decodeCheckpoint,encodeCheckpoint} from '../src/game/runtime.ts';

test('opening scout is reachable for every core starter at 30 and 60 Hz',()=>{
 for(const hz of [30,60])for(const starter of ['pea','ice','boomerang'])for(const seed of [431,2026,73]){
  const s=createRun(starter,2,seed);
  for(let i=0;i<hz;i++)step(s,1/hz);
  assert.equal(s.kills,1,starter);
  assert.equal(s.hp,s.maxHp);
  assert.equal(s.level,1);
 }
});

test('boomerang waits for a target within its outbound arc',()=>{
 const s=createRun('boomerang');s.spawn=999;
 const e=spawnEnemy(s,'zombie',s.x+300,s.y,100,0);
 step(s,.01);assert.equal(s.shots.length,0);assert.equal(s.cooldowns.boomerang,0);
 e.x=s.x+60;step(s,.01);assert.equal(s.shots.length,1);
});

test('build rating ignores live enemy HP, transient buffs and overkill',()=>{
 const s=createRun('pea',0,431,'rusty');
 const power=buildPower(s);
 const e=spawnEnemy(s,'zombie',s.x+90,s.y,2,0);
 s.heroAbility=3;hitEnemy(s,e,1000,'pea');hitEnemy(s,e,1000,'pea');
 assert.equal(s.director.damage,2);assert.deepEqual(buildPower(s),power);
 s.plants.bag=2;assert.ok(buildPower(s).dps>power.dps);
});

test('upgrades hold pressure, evolution extends it, then catch-up is gradual and bounded',()=>{
 const s=createRun();s.time=100;s.status='upgrade';s.choices=['pea'];s.plants={pea:3,bag:1,ice:5};
 select(s,'pea');assert.ok(s.director.holdUntil>=110&&s.director.holdUntil<=115);
 updateDirector(s);assert.equal(s.director.pressure,1);
 s.status='upgrade';s.choices=['pea'];select(s,'pea');
 assert.ok(s.director.holdUntil>=145&&s.director.holdUntil<=160);
 const copy=decodeCheckpoint(encodeCheckpoint(s));assert.deepEqual(copy.director,s.director);
 s.time=140;updateDirector(s);assert.equal(s.director.pressure,1);
 s.time=161;updateDirector(s);assert.equal(s.director.pressure,1.045);
 for(let i=0;i<40;i++){s.time+=5;updateDirector(s)}
 assert.ok(s.director.pressure<=1.32&&s.director.pressure>=.78);
});

test('a dry spell guarantees the next ordinary coin, without creating idle income',()=>{
 assert.equal(coinChance(6),.12);assert.ok(coinChance(10)>.12);assert.equal(coinChance(14),1);
 const s=createRun();s.time=15;s.spawn=999;step(s,.01);assert.equal(s.drops.length,0);
 hitEnemy(s,spawnEnemy(s,'cone',s.x+90,s.y,1,0),10,'pea');
 assert.equal(s.drops.filter(d=>d.kind==='coin').length,1);
 assert.equal(s.director.lastCoin,s.time);
});

test('rescue needs a living, surrounded hero and cannot reroll every frame',()=>{
 const s=createRun();s.hp=16;s.spawn=999;s.plants={};
 for(let i=0;i<4;i++)spawnEnemy(s,'zombie',s.x+60*Math.cos(i),s.y+60*Math.sin(i),100,0);
 step(s,.01);assert.equal(s.hp,16);
 const boss=spawnEnemy(s,'boss-trim',s.x-80,s.y-60,500,0,{boss:true});
 step(s,.01);assert.equal(s.hp,41);assert.equal(s.director.rescues,1);
 assert.ok(!boss.stun);assert.ok(s.enemies[0].stun>0);
 s.hp=12;const seed=s.seed;
 for(let i=0;i<60;i++)step(s,1/60);
 assert.equal(s.hp,12);assert.equal(s.seed,seed);
 s.hp=0;s.director.armed=true;step(s,.01);assert.equal(s.status,'lost');
});

test('recommendations respond to build and injury, and do not mutate the hand',()=>{
 const s=createRun();s.choices=['walnut','bag','ice'];s.status='upgrade';
 const before=structuredClone(s);
 assert.equal(suggestUpgrade(s).id,'ice');assert.deepEqual(s,before);
 s.plants.pea=5;assert.equal(suggestUpgrade(s).id,'bag');
 s.hp=15;assert.equal(suggestUpgrade(s).id,'walnut');
});

test('v3 checkpoints from before the director get fresh counters',()=>{
 const s=createRun();delete s.director;
 const restored=decodeCheckpoint(encodeCheckpoint(s));
 assert.deepEqual(restored.director,createRun().director);
});

test('invalid director data cannot disable spawns on resume',()=>{
 const s=createRun();
 for(const director of [null,{}, {...s.director,pressure:0},{...s.director,lastCoin:1000}]){
  assert.equal(decodeCheckpoint(encodeCheckpoint({...s,director})),null);
 }
});
