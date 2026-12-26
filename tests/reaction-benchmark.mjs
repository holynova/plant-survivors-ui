// Fixed loadouts isolate actual proc rates from draft RNG. The fourth loadout
// deliberately over-equips a stationary hero to check for self-sustaining loops.
import assert from 'node:assert/strict';
import {createRun,step} from '../src/game/simulation.ts';
import {direction} from './balance-runner.mjs';

const builds={
 shatter:{ice:3,boomerang:4,cabbage:3,walnut:2},
 steam:{ice:3,snapdragon:4,cabbage:3,walnut:2},
 arc:{magnet:3,lightning:4,cabbage:3,walnut:2},
 mixed:{ice:4,boomerang:4,snapdragon:4,magnet:3,lightning:4,pea:5,bag:2,walnut:2,torchwood:3}
};
const rows=[];
for(const [build,plants] of Object.entries(builds)){
 for(const seed of [73,431,2026]){
  const s=createRun(Object.keys(plants)[0],0,seed);
  Object.assign(s,{time:120,level:12,eliteWave:3,plants:{...plants},hp:175,maxHp:175,nextXp:1e8});
  for(let i=0;i<60*120&&s.status==='playing';i++)step(s,1/60,direction(s,build==='mixed'));
  const bonus=Object.values(s.reactions).reduce((total,stat)=>total+stat.damage,0);
  const total=Object.values(s.damage).reduce((total,hp)=>total+hp,0);
  const counts=Object.fromEntries(Object.entries(s.reactions).map(([id,stat])=>[id,stat.count]));
  rows.push({build,seed,seconds:Math.round(s.time-120),...counts,bonusPercent:+(bonus/total*100).toFixed(1),bossKills:s.bossKills});
  assert.ok(bonus>0&&bonus<total,`${build}/${seed} reaction damage should be a subset of weapon damage`);
  if(build==='mixed')assert.equal(s.status,'lost','Standing still must remain dangerous');
  else assert.ok(counts[build]>0,`${build}/${seed} should trigger via normal weapon fire`);
 }
}
console.table(rows);
