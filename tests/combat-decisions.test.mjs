import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,choices,reroll,hasAlternatives,step,spawnEnemy,select,attackInterval} from '../src/game/simulation.ts';
import {upgradePreview,recipeText} from '../src/game/evolutions.ts';
import {castTelegraph} from '../src/game/telegraphs.ts';
import {chain} from '../src/game/weapons.ts';
import {decodeCheckpoint,encodeCheckpoint} from '../src/game/runtime.ts';

test('rerolls maximize new options, preserve the guaranteed slot and survive a checkpoint',()=>{
 for(let seed=1;seed<=1000;seed++){
  const s=createRun('pea',0,seed);
  s.level=2;s.status='upgrade';s.choices=choices(s);
  const before=s.choices.slice();
  assert.ok(reroll(s));
  assert.equal(s.choices.indexOf('pea'),before.indexOf('pea'));
  assert.equal(new Set(s.choices).size,3);
  assert.deepEqual(s.choices.filter(id=>before.includes(id)),['pea']);
  const copy=decodeCheckpoint(encodeCheckpoint(s));
  assert.equal(copy.rerolls,1);
  assert.ok(reroll(copy));assert.ok(reroll(s));
  assert.deepEqual(copy.choices,s.choices);
  assert.equal(reroll(s),false);
 }
});

test('a nearly exhausted pool only spends a charge when it can offer a different plant',()=>{
 const s=createRun();s.status='upgrade';s.allowedPlants=['pea','ice','mushroom','cabbage'];
 s.choices=['pea','ice','mushroom'];s.plants.cabbage=5;
 const before=structuredClone(s);
 assert.equal(hasAlternatives(s),false);assert.equal(reroll(s),false);assert.deepEqual(s,before);
 s.plants.cabbage=4;
 assert.ok(reroll(s));assert.ok(s.choices.includes('cabbage'));assert.equal(s.rerolls,1);
});

test('either half of a recipe previews the real evolved hit and period, without applying the choice',()=>{
 for(const id of ['pea','bag','torchwood']){
  const s=createRun();s.spawn=999;s.status='upgrade';s.choices=[id];
  s.plants=id==='pea'?{pea:4,bag:1}:{pea:5};
  const before=structuredClone(s),preview=upgradePreview(s,id);
  assert.deepEqual(s,before);assert.equal(preview.badge,'立即进化');
  assert.ok(select(s,id));assert.equal(s.evolved,true);
  assert.match(recipeText(s),/烈焰机枪 · 已进化/);
  s.evolutionNotice=false;
  spawnEnemy(s,'zombie',s.x+150,s.y,500,0);
  step(s,1/60);
  assert.ok(preview.secondary.includes('→'+s.shots[0].damage));
  assert.ok(preview.secondary.includes(attackInterval(s,'pea').toFixed(2)));
 }
 const s=createRun('ice');
 assert.equal(upgradePreview(s,'walnut').badge,'进化搭档');
 assert.equal(upgradePreview(s,'walnut').secondary,'立即回复 25');
 s.hp-=30;assert.equal(upgradePreview(s,'walnut').secondary,'立即回复 40');
});

test('every dashed direction matches the fired shot after the player moves, including both enraged patterns',()=>{
 for(const [kind,enraged,count] of [['wizard',false,1],['jetpack',false,2],['boss-mech',false,3],['boss-mech',true,5],['boss-marsh',false,5],['boss-marsh',true,12]]){
  const s=createRun();s.spawn=999;s.plants={};
  const e=spawnEnemy(s,kind,s.x+110,s.y-80,1000,0,{boss:kind.startsWith('boss'),enraged,skill:0,spawnGrace:0});
  step(s,1/60);assert.ok(e.cast>0);
  const lines=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},setLineDash(){},stroke(){},lineTo(x,y){lines.push([x-e.x,y-e.y])}};
  castTelegraph(ctx,e);assert.equal(lines.length,count);
  for(let i=0;i<60&&e.cast>0;i++)step(s,1/60,{x:0,y:1});
  assert.equal(s.hostileShots.length,count);
  s.hostileShots.forEach(({vx,vy},i)=>{
   const [dx,dy]=lines[i];
   assert.ok(Math.abs(dx*vy-dy*vx)<1e-7&&dx*vx+dy*vy>0);
  });
  castTelegraph(ctx,e);assert.equal(lines.length,count);
 }
});

test('magnet, laser and fire lane keep their cooldown until a target is reachable',()=>{
 for(const id of ['magnet','laser','jalapeno']){
  const s=createRun(id);s.spawn=999;
  spawnEnemy(s,'zombie',s.x,s.y+410,200,0);
  if(id==='jalapeno')spawnEnemy(s,'balloon',s.x+48,s.y,200,0);
  step(s,1/60);assert.equal(s.cooldowns[id],0);
  const ground=spawnEnemy(s,'zombie',s.x-95,s.y,200,0);
  step(s,1/60);assert.ok(s.cooldowns[id]>0);assert.ok(ground.hp<200);
 }
});

test('lightning excludes buried targets and breaks equal-distance ties in spawn order',()=>{
 const s=createRun('lightning'),add=dx=>spawnEnemy(s,'zombie',s.x+dx,s.y,200,0);
 const first=add(0);add(10).burrow=1;const left=add(-40);add(40);
 const ids=[];
 chain(s,first,2,20,'lightning',{emit(){},hit(_s,e){ids.push(e.id)}});
 assert.deepEqual(ids,[first.id,left.id]);
});
