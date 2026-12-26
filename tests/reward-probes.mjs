// Diagnostic snapshots, not assertions that the current rules should stay this way.
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRun,step,spawnEnemy,hitEnemy} from '../src/game/simulation.ts';
import {FIXED_STEP} from '../src/game/runtime.ts';
import {plants} from '../src/game/plants.ts';
import {upgrades} from '../src/game/progression.ts';
import {direction} from './balance-runner.mjs';

function empty(){
 const s=createRun();
 Object.assign(s,{spawn:999,plants:{},eliteWave:100});
 return s;
}
function well(initialDamage){
 const s=empty();
 const p=s.landmarks.find(l=>l.kind==='well');
 s.x=p.x;s.y=p.y;s.hp-=initialDamage;
 const hp=s.hp;
 for(let i=0;i<4/FIXED_STEP;i++)step(s,FIXED_STEP);
 return {done:p.done,healed:s.hp-hp,objectives:s.objectives,notice:s.alert};
}
function overdue(){
 const s=empty();
 s.nextXp=78;s.level=8;s.time=135;
 step(s,FIXED_STEP);
 const first=s.enemies.find(e=>e.boss);
 s.time=256;
 hitEnemy(s,first,first.hp,'pea');
 for(let i=0;i<9/FIXED_STEP;i++){
  step(s,FIXED_STEP);
  if(s.bossWaves>1)return {gapSeconds:s.time-s.bossDefeatedAt,kind:s.enemies.find(e=>e.boss).kind};
 }
 return {gapSeconds:'>9'};
}
function fullHealthBot(){
 const s=empty();
 s.drops=[{kind:'heal',x:s.x,y:s.y,value:18,born:0},{kind:'sun',x:s.x+100,y:s.y,value:8}];
 const start=s.x;
 for(let i=0;i<10/FIXED_STEP;i++)step(s,FIXED_STEP,direction(s));
 return {seconds:s.time,moved:s.x-start,xp:s.xp,remaining:s.drops.length};
}
function healGate(blocker){
 const s=empty();
 s.seed=0;s.time=100;
 if(blocker==='cooldown')s.lastHealDrop=95;
 if(blocker==='existing')s.drops.push({x:s.x+300,y:s.y,kind:'heal',born:60,value:14});
 hitEnemy(s,spawnEnemy(s,'boss-trim',s.x+130,s.y,1,0,{boss:true}),1,'pea');
 return s.drops.filter(d=>d.kind==='heal').map(d=>d.value);
}
function prices(unit){
 const seeds=Object.values(plants).reduce((n,p)=>n+p[unit],0);
 const growth=Object.values(upgrades).reduce((n,p)=>n+p[unit]*p.max*(p.max+1)/2,0);
 return {seeds,growth,total:seeds+growth};
}
const data={fullWell:well(0),hurtWell:well(50),overdue:overdue(),bot:fullHealthBot(),
 healing:['available','cooldown','existing'].map(reason=>[reason,healGate(reason)]),
 coins:prices('coins'),gems:prices('gems')};
mkdirSync('.artifacts/reap',{recursive:true});
writeFileSync('.artifacts/reap/probes.json',JSON.stringify(data,null,2));
console.log(data);
