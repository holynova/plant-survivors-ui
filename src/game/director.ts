import {reactionPower} from './reactions.ts';
import {heroes} from './catalog.ts';
import {attackPeriod,damageAt,weaponPower} from './combat-stats.ts';
import {enemyDefinitions,enemyPool} from './enemies.ts';
import type {Run} from './simulation.ts';
import {clamp} from './world.ts';

export function newDirector(){
 return {pressure:1,holdUntil:0,sampleAt:0,damage:0,observed:0,lastCoin:0,rescues:0,armed:true};
}

// Fixed targets keep the build rating independent of the enemies the director spawned.
// A 100-damage shot into a 24-HP target contributes only 24. Extra lanes and
// splash have partial utilization since enemies rarely line up perfectly.
function expectedHits(id:string,level:number){
 const awake=level>=5;
 switch(id){
  case 'pea':return (awake?2:level>=3?1.5:1)*(level>=4?1.3:1);
  case 'ice':return (awake?2:1)*(level>=3?1.3:1);
  case 'boomerang':return (awake?2:level>=3?1.5:1)*1.55;
  case 'lightning':return 1+(level+(awake?3:1))*.45;
  case 'mushroom':case 'starfruit':case 'laser':case 'bamboo':return awake?3:2;
  case 'cactus':return awake?2.8:1.6;
  case 'jalapeno':return awake?6:3;
  case 'potato':case 'squash':case 'cherry':return awake?4:2.5;
  case 'cabbage':case 'kernel':case 'cabbagevolt':case 'melon':case 'coconut':return awake?2.4:1.4;
  default:return 1;
 }
}
export function buildPower(s:Run){
 let dps=0;
 const steady=s.heroAbility>0?{...s,heroAbility:0}:s;
 for(const [id,level] of Object.entries(s.plants)){
  const period=attackPeriod(steady,id);
  if(!period)continue;
  const hit=damageAt(id,level)*weaponPower(s,id);
  const useful=(Math.min(24,hit)+Math.min(72,hit)+Math.min(150,hit))/3;
  dps+=useful*expectedHits(id,level)/period;
 }
 if(s.plants.pea&&(s.plants.torchwood||s.evolved&&s.starter==='pea'))dps+=5+4*(s.plants.torchwood||1);
 return {dps:dps+reactionPower(s),durability:s.maxHp/heroes[s.hero].armor};
}

export function celebrate(s:Run,evolution:boolean,roll:number){
 // Save the end time, not a wall-clock timer. Pause, reload and reroll cannot advance it.
 const seconds=evolution?45+roll*15:10+roll*5;
 s.director.holdUntil=Math.max(s.director.holdUntil,s.time+seconds);
}

export const healthScale=(time:number,stage:number)=>1+Math.max(0,time-12)/280+stage*.16;
export const spawnPeriod=(time:number,stage:number)=>Math.max(.2,1.1-time*.004-stage*.07);
export function updateDirector(s:Run){
 const d=s.director,elapsed=s.time-d.sampleAt;
 if(elapsed<5)return;
 // Only real HP removed counts. A sustained, unexpectedly strong combo may
 // raise the estimate, but empty fields and missed shots cannot depress it.
 d.observed+=.4*(d.damage/elapsed-d.observed);
 d.damage=0;d.sampleAt=s.time;
 if(s.time<20)return;
 const {dps,durability}=buildPower(s);
 const pool=enemyPool(s.time,s.stage);
 const base=pool.reduce((sum,id)=>sum+enemyDefinitions[id].hp,0)/pool.length
  *healthScale(s.time,s.stage)/spawnPeriod(s.time,s.stage);
 const output=Math.max(dps,Math.min(dps*2,d.observed));
 const endurance=clamp(Math.sqrt(durability/125),.88,1.12);
 const danger=s.hp/s.maxHp<.3?.85:1;
 // Aim above stationary output, retaining both the map difficulty and 40s wave rhythm.
 const target=clamp(Math.sqrt(1.3*output*endurance/base)*danger,.78,1.32);
 const rise=s.time<d.holdUntil?0:.045;
 d.pressure+=clamp(target-d.pressure,-.07,rise);
}

export function coinChance(seconds:number){
 return .12+.88*clamp((seconds-6)/8,0,1)**2;
}
