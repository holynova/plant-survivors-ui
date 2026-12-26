import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,hitEnemy,spawnEnemy,step,select,reroll,replacePassive,attackInterval} from '../src/game/simulation.ts';
import {decodeCheckpoint,encodeCheckpoint,FIXED_STEP} from '../src/game/runtime.ts';
import {bankLoot,parseSave,recordMilestone,settleRun,equipFrame,exchangeGems} from '../src/game/progression.ts';
import {nextBossAt} from '../src/game/bosses.ts';
import {direction} from './balance-runner.mjs';

function battle(hero='dave'){
 return Object.assign(createRun('pea',0,431,hero),{spawn:999,eliteWave:100,level:8,nextXp:78});
}
function kill(s,boss=true){
 const e=spawnEnemy(s,boss?'boss-trim':'cone',s.x+220,s.y,1,0,boss?{boss}:{elite:'runner'});
 if(boss)s.bossWaves++;
 hitEnemy(s,e,100,'pea');
 hitEnemy(s,e,100,'pea'); // overkill is not a second kill
}
function strike(s){
 s.hostileShots.push({x:s.x,y:s.y,vx:0,vy:0,life:1,damage:25,kind:'boss-trim'});
 step(s,FIXED_STEP);
}
const reload=s=>decodeCheckpoint(encodeCheckpoint(s));

test('special kills pay scaled sun exactly once and leave only treasure on the ground',()=>{
 for(const boss of [false,true]){
  const s=battle('flora');
  s.plants.sunflower=2;
  kill(s,boss);
  assert.equal(s.xp,(boss?20:8)*1.16*1.25);
  assert.equal(s.events.filter(e=>e.type==='pickup').length,1);
  assert.equal(s.coins+s.gems,0);
  assert.equal(s.drops.some(d=>d.kind==='sun'),false);
  const sum=k=>s.drops.reduce((n,d)=>n+(d.kind===k?d.value:0),0);
  assert.deepEqual([sum('coin'),sum('gem')],boss?[60,4]:[18,1]);
 }
});

test('same-tick elite kills refresh only the longest active cooldown but keep both XP payments',()=>{
 const s=battle();
 s.plants={pea:1,ice:1,walnut:1};s.cooldowns={pea:.6,ice:1,walnut:9};
 kill(s,false);kill(s,false);
 assert.deepEqual(s.cooldowns,{pea:.6,ice:0,walnut:9});
 assert.equal(s.xp,16);
 assert.equal(s.rewards.primed,false);
});

test('an elite killed when ready banks at most one repeat, spent on an actual attack',()=>{
 const s=battle();
 kill(s,false);kill(s,false);step(s,FIXED_STEP);
 assert.equal(s.rewards.primed,true);
 spawnEnemy(s,'zombie',s.x+120,s.y,500,0);
 step(s,FIXED_STEP);
 assert.equal(s.cooldowns.pea,0);
 assert.equal(s.rewards.primed,false);
 step(s,FIXED_STEP);step(s,FIXED_STEP);
 assert.equal(s.weaponShots.pea,2);
 assert.ok(s.cooldowns.pea>0);
});

test('boss choice survives reload, prioritizes evolution, cannot reroll or swap, and pays once',()=>{
 const s=battle();
 s.plants={cabbage:1,ice:2,melon:1,mushroom:3,pea:4,torchwood:1};
 kill(s);step(s,FIXED_STEP);
 assert.equal(s.rewards.claim,'choosing');
 assert.equal(s.choices.length,3);assert.equal(s.choices[0],'pea');
 const copy=reload(s);
 assert.deepEqual(copy.choices,s.choices);
 assert.equal(reroll(copy),false);assert.equal(replacePassive(copy,'torchwood'),false);
 assert.equal(select(copy,'torchwood'),false);
 assert.equal(select(copy,'pea'),true);
 assert.equal(copy.evolved,true);assert.equal(copy.plants.pea,5);
 assert.equal(copy.events.filter(e=>e.type==='evolution').length,1);
 assert.deepEqual([copy.level,copy.xp,copy.nextXp,copy.rerolls],[8,20,78,2]);
 const after=reload(copy);
 assert.equal(after.rewards.claim,'claimed');
 assert.equal(select(after,'pea'),false);
 s.choices=['pea','pea'];assert.equal(reload(s),null);
});

test('a normal level first caps the starter, then recalculates a single automatic reward',()=>{
 const s=battle();s.level=7;s.xp=60;s.plants={pea:4,ice:2,walnut:1};
 kill(s);step(s,FIXED_STEP);
 assert.equal(s.rewards.claim,'queued');
 assert.equal(s.level,8);assert.equal(s.xp,2);
 const saved=reload(s);
 assert.ok(select(saved,'pea'));
 assert.deepEqual(saved.plants,{pea:5,ice:3,walnut:1});
 assert.equal(saved.rewards.claim,'claimed');
 assert.equal(saved.status,'playing');
});

test('no available upgrades grants one non-stacking shield for the next hit',()=>{
 const s=battle();s.plants={pea:5,walnut:2};
 kill(s);step(s,FIXED_STEP);
 assert.equal(s.status,'playing');assert.ok(s.rewards.shield);
 kill(s);strike(s);
 assert.equal(s.hp,s.maxHp);assert.equal(s.rewards.shield,false);
 s.invulnerable=0;strike(s);assert.ok(s.hp<s.maxHp);
});

test('subsequent boss refreshes the team without granting another level or shield',()=>{
 const s=battle();s.plants.ice=2;s.cooldowns={pea:.3,ice:1};s.bossKills=1;s.rewards.claim='claimed';
 kill(s);
 assert.deepEqual(s.cooldowns,{pea:0,ice:0});
 assert.equal(s.rewards.shield,false);assert.equal(s.rewards.claim,'claimed');
 assert.equal(s.xp,20);
});

test('overdue boss waits at least 8 seconds after the previous kill',()=>{
 const s=battle();s.time=256;
 kill(s);assert.equal(nextBossAt(s),264);
 for(let i=0;i<479;i++)step(s,FIXED_STEP);
 assert.equal(s.bossWaves,1);
 for(let i=0;i<3;i++)step(s,FIXED_STEP);
 assert.equal(s.bossWaves,2);
 assert.ok(s.time-s.bossDefeatedAt>=8);
});

test('same-frame fatal hit skips the menu, keeps progress and cannot resurrect a run',()=>{
 const s=battle();s.coins=13;s.gems=3;s.hp=1;
 s.drops.push({x:s.x,y:s.y,kind:'heal',value:25});
 kill(s);strike(s);
 assert.equal(s.status,'lost');assert.equal(s.rewards.claim,'claimed');
 assert.equal(reload(s),null);
 const finished=settleRun(parseSave(null),s);
 assert.deepEqual([finished.coins,finished.gems,finished.unlocked,finished.best],[13,3,1,1]);
 assert.equal(settleRun(finished,s),finished);
});

test('boss milestone can be banked before more coins and an idempotent retreat',()=>{
 const s=battle();s.coins=10;kill(s);
 const save=recordMilestone(bankLoot(parseSave(null),s),s);
 assert.deepEqual([save.best,save.unlocked,save.coins,save.settled.length],[1,1,10,0]);
 s.coins=19;s.status='retreated';
 const settled=settleRun(save,s);
 assert.equal(settled.coins,19);
 assert.equal(bankLoot(settled,s),settled);assert.equal(reload(s),null);
});

test('old v3 checkpoints preserve boss history without issuing retroactive upgrades',()=>{
 for(const n of [0,1]){
  const s=battle();delete s.rewards;s.bossKills=n;
  assert.equal(reload(s).rewards.claim,n?'claimed':'idle');
 }
});

test('a well remains usable at full health and displays only the actual healing',()=>{
 const s=battle(),well=s.landmarks.find(p=>p.kind==='well');s.x=well.x;s.y=well.y;
 for(let i=0;i<240;i++)step(s,FIXED_STEP);
 assert.equal(well.done,false);assert.equal(s.objectives,0);
 s.hp-=8;
 for(let i=0;i<240;i++)step(s,FIXED_STEP);
 assert.equal(well.done,true);assert.equal(s.hp,s.maxHp);assert.equal(s.objectives,1);
 assert.match(s.alert,/\+8/);
});

test('frames charge only once, persist, and exchange refuses insufficient gems',()=>{
 const save=parseSave({gems:15,frame:'solar'});
 assert.equal(save.frame,'garden');
 assert.equal(equipFrame(save,'solar'),save);
 const owned=parseSave(equipFrame(save,'frost'));
 assert.equal(owned.gems,3);assert.equal(owned.frame,'frost');
 const again=equipFrame(equipFrame(owned,'garden'),'frost');
 assert.deepEqual(again,owned);
 const result=exchangeGems(again);
 assert.deepEqual([result.gems,result.coins],[0,45]);
 assert.equal(exchangeGems(result),result);
});

test('full-health bots walk past healing drops toward nearby sun',()=>{
 const s=battle();
 s.drops=[{kind:'heal',x:s.x,y:s.y,value:18,born:0},{kind:'sun',x:s.x+100,y:s.y,value:8}];
 for(let i=0;i<90;i++)step(s,FIXED_STEP,direction(s));
 assert.equal(s.xp,8);assert.equal(s.drops.length,1);
});

test('control starter help ends on level up and never applies to a secondary plant',()=>{
 const s=createRun('iceberg'),secondary=createRun();
 const normal=attackInterval(secondary,'iceberg');
 assert.ok(attackInterval(s,'iceberg')<normal);
 const hit=run=>{const e=spawnEnemy(run,'zombie',run.x+40,run.y,24,0);hitEnemy(run,e,17,'iceberg');return e.hp};
 assert.equal(hit(s),0);assert.equal(hit(secondary),7);
 s.level=2;
 assert.equal(attackInterval(s,'iceberg'),normal);assert.equal(hit(s),7);
});

test('one long-range volley in three can bypass distant adds, but close threats keep priority',()=>{
 function aim(volleys,threat,kind='boss-marsh'){
  const s=battle();s.weaponShots.pea=volleys;
  spawnEnemy(s,'zombie',s.x+threat,s.y,500,0);
  spawnEnemy(s,kind,s.x,s.y-210,2000,0,{boss:true});
  step(s,FIXED_STEP);
  return s.shots[0];
 }
 assert.ok(aim(2,140).vy < -200);
 assert.ok(aim(2,140,'boss-mech').vy < -200);
 assert.ok(aim(2,80).vx > 200);
 assert.ok(aim(1,140).vx > 200);
 assert.ok(aim(2,140,'boss-trim').vx > 200);
});
