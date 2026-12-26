// Keep the movement and draft policy identical across revisions. These are
// deterministic regression probes, not estimates of real player win rates.
import assert from 'node:assert/strict';
import * as api from '../src/game/simulation.ts';
import {play} from './balance-runner.mjs';

const opening=[],idle=[],stopped=[];
const starters=['pea','ice','boomerang'];
for(const hero of ['dave','flora','rusty'])for(const starter of starters){
 for(const stage of [0,1,2]){
  const options={hero,starter,stage,upgrades:{vigor:stage*2,magnetism:stage}};
  idle.push(play(api,{...options,stationary:true,seconds:300}));
  for(const seed of [431,2026,73])opening.push(play(api,{...options,seed,seconds:60}));
 }
 for(const seed of [431,2026,73])stopped.push(play(api,{hero,starter,seed,stopAt:180,seconds:300}));
}
function median(values){
 const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
 return sorted.length?+sorted[Math.floor(sorted.length/2)].toFixed(1):null;
}
function pace(runs){
 return {runs:runs.length,firstKill:median(runs.map(r=>r.firstKill)),kills10:median(runs.map(r=>r.kills10)),
  firstUpgrade:median(runs.map(r=>r.firstUpgrade)),level60:median(runs.map(r=>r.levels[60]))};
}
const reached=stopped.filter(r=>r.time>=180);
console.log(JSON.stringify({
 opening:pace(opening),byStarter:Object.fromEntries(starters.map(id=>[id,pace(opening.filter(r=>r.starter===id))])),
 idle:{runs:idle.length,losses:idle.filter(r=>r.status==='lost').length,bossKills:idle.reduce((n,r)=>n+r.bossKills,0)},
 stopped:{runs:stopped.length,reached180:reached.length,lossesAfterStop:reached.filter(r=>r.status==='lost').length,
  medianSecondsAfterStop:median(reached.map(r=>r.time-180)),maxSecondsAfterStop:Math.round(Math.max(...reached.map(r=>r.time-180)))}
},null,2));
assert.ok(opening.every(r=>r.firstKill!==null&&r.firstKill<=2),'Early targets must be reachable');
assert.ok(idle.every(r=>r.status==='lost'&&!r.bossKills),'Idle play should not unlock the next map');
assert.ok(reached.length>0&&reached.every(r=>r.status==='lost'),'Stopping after three minutes must still be dangerous');
