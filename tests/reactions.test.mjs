import test from 'node:test';
import assert from 'node:assert/strict';
import {choices,createRun,hitEnemy,select,spawnEnemy,step} from '../src/game/simulation.ts';
import {reactionState,reactionBuild,reactionPower} from '../src/game/reactions.ts';
import {upgradePreview,offerReaction} from '../src/game/evolutions.ts';
import {encodeCheckpoint,decodeCheckpoint} from '../src/game/runtime.ts';

function arena(plants){
 const s=createRun(Object.keys(plants)[0]);s.plants=plants;s.spawn=999;
 return s;
}
function target(s,x=80,extra={}){
 return spawnEnemy(s,'zombie',s.x+x,s.y,500,0,{spawnGrace:0,...extra});
}

test('tiers require both equipped sides, using the best level per side',()=>{
 const s=arena({ice:5});
 assert.equal(reactionState(s,'shatter').tier,0);
 s.plants={ice:2,iceberg:2,boomerang:1};
 assert.equal(reactionState(s,'shatter').tier,0);
 s.plants.boomerang=2;
 assert.equal(reactionState(s,'shatter').tier,1);
 const power=reactionPower(s);
 s.plants.boomerang=5;
 assert.equal(reactionState(s,'shatter').tier,2);assert.ok(reactionPower(s)>power);
});

test('shatter uses the chilled target, shared cooldown and actual HP removed',()=>{
 const s=arena({ice:3,boomerang:4});
 const e=target(s,100,{boss:true}),other=target(s,150,{slow:2});
 hitEnemy(s,e,10,'boomerang');assert.equal(s.reactions.shatter.count,0);
 e.slow=2;hitEnemy(s,e,10,'boomerang');
 assert.equal(e.hp,416);assert.equal(s.reactions.shatter.damage,64);
 hitEnemy(s,other,10,'boomerang');assert.equal(other.hp,490);
 s.time=1.2;other.hp=14;hitEnemy(s,other,10,'boomerang');
 assert.equal(s.reactions.shatter.damage,68);assert.equal(s.kills,1);
 assert.equal(s.damage.boomerang,108);assert.equal(s.director.damage,108);
 assert.equal(s.drops.filter(d=>d.kind==='sun').length,1);
});

test('a real ice projectile primes a later boomerang hit',()=>{
 const s=arena({ice:2,boomerang:2});
 const e=target(s,70);s.cooldowns.boomerang=.65;
 for(let i=0;i<70;i++)step(s,1/60);
 assert.ok(e.slow>0);assert.equal(s.reactions.shatter.count,1);
 assert.ok(s.events.some(event=>event.type==='reaction'&&event.kind==='shatter'));
});

test('steam needs fire, skips buried enemies and cannot chain from burns or other splashes',()=>{
 const s=arena({pea:2,ice:2});
 const e=target(s,80,{slow:2}),hidden=target(s,85,{burrow:1}),far=target(s,220);
 const nearby=[100,110,120,130].map(x=>target(s,x,{slow:2}));
 hitEnemy(s,e,10,'pea');assert.equal(s.reactions.steam.count,0);
 s.plants.torchwood=1;hitEnemy(s,e,10,'pea');
 assert.equal(s.reactions.steam.count,1);assert.equal(s.reactions.steam.damage,42);
 assert.equal(hidden.hp,500);assert.equal(far.hp,500);
 assert.deepEqual(nearby.map(e=>e.hp),[486,486,500,500]);assert.ok(!nearby[0].burn);
 s.time=2;hitEnemy(s,e,4,'torchwood',true);assert.equal(s.reactions.steam.count,1);
 s.plants.pea=5;hitEnemy(s,e,10,'pea');assert.equal(s.reactions.steam.damage,142);
});

test('magnetic arc jumps from the last struck target, once each and within reach',()=>{
 const s=arena({magnet:3,lightning:4});
 const e=target(s,50),others=[190,330,470,610].map(x=>target(s,x,{stripped:2}));
 hitEnemy(s,e,5,'lightning');assert.equal(s.reactions.arc.count,0);
 e.stripped=2;hitEnemy(s,e,5,'lightning');
 assert.equal(s.reactions.arc.damage,112);assert.equal(s.beams.length,3);
 assert.deepEqual(others.map(e=>e.hp),[472,472,472,500]);
 assert.equal(s.damage.lightning,122);
});

test('real magnet and lightning activate the same reaction through special attacks',()=>{
 const s=arena({magnet:2,lightning:2});
 target(s,70);target(s,155);step(s,1/60);
 assert.equal(s.reactions.arc.count,1);assert.equal(s.reactions.arc.damage,40);
});

test('a finishing hit can splash but cannot double-kill or spend cooldown on zero additional damage',()=>{
 const s=arena({ice:3,jalapeno:1});
 hitEnemy(s,target(s,90,{slow:2,hp:1}),4,'jalapeno');
 assert.equal(s.reactions.steam.count,0);assert.equal(s.kills,1);
 target(s,110,{hp:5});hitEnemy(s,target(s,90,{slow:2,hp:1}),4,'jalapeno');
 assert.equal(s.reactions.steam.damage,5);assert.equal(s.kills,3);
 assert.equal(s.drops.filter(d=>d.kind==='sun').length,3);
});

test('previews match evolution, including two simultaneous upgrades, without mutating combat',()=>{
 const s=arena({pea:5,ice:1,boomerang:2});s.choices=['bag'];s.status='upgrade';
 const before=structuredClone(s);
 assert.deepEqual(upgradePreview(s,'bag').changes,['激活蒸爆']);
 assert.deepEqual(s,before);select(s,'bag');
 assert.equal(reactionState(s,'steam').tier,1);
 assert.deepEqual(upgradePreview(s,'ice').changes,['激活霜裂','强化蒸爆']);
 assert.ok(reactionBuild(s).some(r=>r.id==='steam'&&r.tier===1));
});

test('late opportunities keep the starter and never bypass eligibility',()=>{
 const s=arena({ice:3});s.level=8;
 for(let i=0;i<80;i++){
  const hand=choices(s);
  assert.ok(hand.includes('ice')&&hand.includes('boomerang'));assert.equal(new Set(hand).size,3);
 }
 s.allowedPlants=['ice','walnut','pea','bag'];assert.ok(!choices(s).includes('boomerang'));
 const hand=['ice','pea','bag'];s.level=9;offerReaction(s,[...hand,'boomerang'],hand);
 assert.deepEqual(hand,['ice','pea','bag']);
});

test('pause and checkpoints preserve cooldown and totals, old runs get empty counters',()=>{
 const s=arena({ice:2,boomerang:2});hitEnemy(s,target(s,60,{slow:2}),10,'boomerang');
 const copy=decodeCheckpoint(encodeCheckpoint(s));step(copy,.05);
 assert.deepEqual(copy.reactions,s.reactions);
 copy.reactions.shatter.readyAt=999;assert.equal(decodeCheckpoint(encodeCheckpoint(copy)),null);
 delete s.reactions;assert.equal(decodeCheckpoint(encodeCheckpoint(s)).reactions.shatter.count,0);
});

test('the garden does not advertise locked or unreachable partners',()=>{
 const s=arena({ice:3});
 assert.deepEqual(reactionBuild(s).map(r=>r.progress),['缺回旋镖']);
 s.plants={ice:3,cabbage:2,mushroom:1,pea:2,kernel:1,potato:1};
 assert.deepEqual(reactionBuild(s),[]);
});
