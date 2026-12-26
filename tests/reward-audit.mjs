// Offline experiments only. No alternate rules are included in the client.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRun,resizeArena,select,step} from '../src/game/simulation.ts';
import {basePlants,activePlants} from '../src/game/plants.ts';
import {heroIds,heroes} from '../src/game/catalog.ts';
import {progression} from '../src/game/balance.ts';
import {departurePool,readDeparture} from '../src/game/departure.ts';
import {FIXED_STEP} from '../src/game/runtime.ts';
import {direction} from './balance-runner.mjs';

const variant=process.argv[2]||'current';
assert.ok(['current','starters','melee','safe'].includes(variant));
const policy=variant==='current'||variant==='starters'?'collect':variant;
const starters=variant==='starters';
const seeds=[431,2026,73];
const cap=starters?90:360;
const out=process.env.GARDEN_QA_REPORT||'.artifacts/reap';
mkdirSync(out,{recursive:true});
const round=x=>Math.round(x*100)/100;
function choose(s){
 const equipped=Object.keys(s.plants).filter(id=>activePlants.includes(id));
 const rank=[...(s.hp<s.maxHp*.6?['walnut']:[]),
  ...(equipped.length<2?['cabbage','mushroom','ice','pea','boomerang'].filter(k=>!s.plants[k]):[]),
  s.starter,...(s.plants[s.starter]>=4?['bag']:[]),'cabbage','mushroom','ice','walnut','boomerang','bag','sunflower','pea'];
 const id=rank.find(id=>s.choices.includes(id))||s.choices[0];
 assert.ok(select(s,id));
}
function run(stage,hero,starter,seed){
 const owned=basePlants.includes(starter)?basePlants:[...basePlants,starter];
 const plan=readDeparture(JSON.stringify({starter}),{plants:owned,unlocked:stage},[]);
 const s=createRun(starter,stage,seed,hero,{unlockedPlants:departurePool(plan,owned),
  upgrades:{vigor:stage*2,magnetism:stage}});
 resizeArena(s,390,844);
 const kills=[],levels=[],spawns=[],injuries=[];
 let firstKill=null,firstUpgrade=null,kills10=0,firstEvolution=null,bonus=null,maxDrops=0;
 for(let i=0;i<cap/FIXED_STEP&&s.status!=='lost';i++){
  if(s.status==='upgrade')choose(s);
  if(s.rewards.claim==='claimed')bonus=true;
  if(s.evolved)firstEvolution??=round(s.time);
  s.evolutionNotice=false;
  const before=s.eventId,level=s.level,need=s.nextXp,waves=s.bossWaves;
  const scale=(1+(s.plants.sunflower||0)*progression.sunflowerBonus)*heroes[hero].xp;
  const steer=direction(s,false,policy);
  const original=s.drops,start=original.length;
  step(s,FIXED_STEP,steer);
  if(s.kills)firstKill??=round(s.time);
  if(i+1===10/FIXED_STEP)kills10=s.kills;
  if(level!==s.level){firstUpgrade??=round(s.time);levels.push(s.time);}
  maxDrops=Math.max(maxDrops,s.drops.length);
  if(s.bossWaves>waves)spawns.push(round(s.time));
  if(s.eventId===before)continue;
  // A kill and its XP receipt must be in the same simulation step.
  const events=s.events.slice(before-s.eventId);
  assert.equal(events.length,s.eventId-before);
  const received=events.filter(ev=>ev.type==='pickup'&&ev.kind==='sun');
  for(const e of events)if(e.type==='hurt')injuries.push(e.time);
  for(const e of events){
   if(e.type!=='death'||!e.value)continue;
   const boss=e.value===1,xp=boss?20:8;
   const reward={boss,at:round(e.time),level,need,share:round(100*xp*scale/need),
    distance:round(Math.hypot(e.x-s.x,e.y-s.y)),pickup:null,
    heal:original.slice(start).some(d=>d.kind==='heal'&&d.born===e.time&&d.value===(boss?25:18))};
   const paid=received.findIndex(ev=>ev.id>e.id&&ev.value===xp);
   assert.ok(paid>=0);
   received.splice(paid,1);
   reward.pickup=0;
   kills.push(reward);
  }
 }
 for(const k of kills){
  if(k.boss)k.hurtWithin10=injuries.some(t=>t>=k.at&&t<k.at+10);
  const at=levels.find(t=>round(t)>=k.at);
  k.toLevel=at===undefined?null:round(at-k.at);
 }
 return {stage,hero,starter,seed,time:round(s.time),status:s.status,level:s.level,coins:s.coins,gems:s.gems,
  total:s.kills,death:s.status==='lost'?s.lastDamage:null,build:s.plants,maxDrops,firstKill,kills10,firstUpgrade,firstEvolution,bonus,spawns,kills};
}
const runs=[];
for(const seed of seeds)for(const hero of heroIds)for(const stage of starters?[0]:[0,1,2])
 for(const id of starters?activePlants:['pea','ice','boomerang'])runs.push(run(stage,hero,id,seed));
function median(arr){
 const a=arr.filter(v=>v!=null).sort((a,b)=>a-b);
 return a.length?round((a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2):null;
}
function stats(runs){
 const special=boss=>{
  const a=runs.flatMap(r=>r.kills.filter(k=>k.boss===boss&&k.at<=cap-10));
  return {...(boss?{hurtWithin10:a.filter(k=>k.hurtWithin10).length}:{}),count:a.length,within3:a.filter(k=>k.pickup!=null&&k.pickup<=3).length,
   within10:a.filter(k=>k.pickup!=null&&k.pickup<=10).length,
   nextLevel3:a.filter(k=>k.toLevel!=null&&k.toLevel<=3).length,
   pickupAndLevel3:a.filter(k=>k.pickup!=null&&k.pickup<=3&&k.toLevel!=null&&k.toLevel<=3).length,
   groundAtEnd:a.filter(k=>k.pickup==null).length,heal:a.filter(k=>k.heal).length,
   share:median(a.map(k=>k.share)),distance:median(a.map(k=>k.distance))};
 };
 const defeated=runs.filter(r=>r.kills.some(k=>k.boss));
 const intervals=defeated.flatMap(r=>r.kills.filter(k=>k.boss).map(k=>r.spawns.find(t=>t>k.at)-k.at)).filter(Number.isFinite);
 return {evolvedBeforeBoss:defeated.filter(r=>r.firstEvolution!=null&&r.firstEvolution<r.kills.find(k=>k.boss).at).length,
  repeat:intervals.length,underOne:intervals.filter(t=>t<1).length,underEight:intervals.filter(t=>t<8).length,
  coins:runs.reduce((n,r)=>n+r.coins,0),gems:runs.reduce((n,r)=>n+r.gems,0),
  runs:runs.length,firstUpgrade:median(runs.map(r=>r.firstUpgrade)),
  before30:runs.filter(r=>r.firstUpgrade!=null&&r.firstUpgrade<=30).length,
  level:median(runs.map(r=>r.level)),kills10:median(runs.map(r=>r.kills10)),
  dead:runs.filter(r=>r.status==='lost').length,bossReached:runs.filter(r=>r.spawns.length).length,
  firstBoss:defeated.length,secondBoss:runs.filter(r=>r.kills.filter(k=>k.boss).length>=2).length,
  boosts:runs.filter(r=>r.bonus).length,elite:special(false),boss:special(true)};
}
const summary=stats(runs);
assert.equal(summary.underEight,0);
const groups=Object.fromEntries((starters?activePlants:[0,1,2]).map(k=>[k,stats(runs.filter(r=>(starters?r.starter:r.stage)===k))]));
writeFileSync(out+'/'+variant+'.json',JSON.stringify({variant,cap,summary,groups,runs},null,2));
console.log(variant,summary);
