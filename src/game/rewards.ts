import type {Run} from './simulation.ts';
import {activePlants,names} from './plants.ts';
import {reactionChange} from './reactions.ts';
import {canEvolve} from './evolutions.ts';

// The claim belongs to the first boss of this run. Keep it in the same snapshot
// as XP, weapon levels and kill counters so reload never rerolls or duplicates it.
export function newRewards(){
 return {claim:'idle' as 'idle'|'queued'|'choosing'|'claimed',shield:false,primed:false,
  refreshAt:-1,highlight:'',label:'',until:0,coins:0,gems:0,moneyUntil:0};
}
export function rewardOptions(s:Run){
 const candidates=Object.keys(s.plants).filter(k=>activePlants.includes(k)&&s.plants[k]<5);
 function score(id:string){
  const next={...s,plants:{...s.plants,[id]:s.plants[id]+1}};
  const evolution=canEvolve(next);
  if(evolution)next.evolved=true;
  return (evolution?8:0)+2*reactionChange(s,next).length+Number(id===s.starter);
 }
 return candidates.sort((a,b)=>score(b)-score(a)).slice(0,3);
}
export function rewardMessage(s:Run,label:string,highlight=''){
 const r=s.rewards;
 r.label=label;r.until=s.time+2.2;r.highlight=highlight;
}
export function addMoneyLabel(s:Run,kind:'coin'|'gem',value:number){
 const r=s.rewards;
 if(s.time>=r.moneyUntil){r.coins=0;r.gems=0;}
 if(kind==='gem')r.gems+=value;
 else r.coins+=value;
 r.moneyUntil=s.time+1;
}
export function specialReward(s:Run,boss:boolean,xp:number){
 const r=s.rewards;
 const gain='阳光 +'+Number(xp.toFixed(2));
 const cooling=Object.keys(s.plants).filter(k=>activePlants.includes(k)&&s.cooldowns[k]>0)
  .sort((a,b)=>s.cooldowns[b]-s.cooldowns[a]);
 if(boss){
  if(s.bossKills===1){
   r.claim='queued';
   rewardMessage(s,'首领击败 · '+gain);
  }else if(cooling.length){
   for(const k of cooling)s.cooldowns[k]=0;
   rewardMessage(s,gain+' · 全队就绪','all');
  }else{
   r.shield=true;
   rewardMessage(s,gain+' · 护盾就绪');
  }
  return;
 }
 if(r.refreshAt===s.time)return;
 r.refreshAt=s.time;
 const id=cooling[0];
 if(id)s.cooldowns[id]=0;
 else r.primed=true;
 if(s.bossKills&&s.time-s.bossDefeatedAt<2.2)return;
 rewardMessage(s,gain+' · '+(id?names[id]+'就绪':'下次攻击连发'),id);
}

// Offer only after normal XP choices have resolved, with the updated loadout.
export function offerReward(s:Run){
 const r=s.rewards;
 if(r.claim!=='queued'||s.status!=='playing'||s.xp>=s.nextXp)return;
 s.choices=rewardOptions(s);
 if(!s.choices.length){
  r.claim='claimed';r.shield=true;
  rewardMessage(s,r.label+' · 护盾就绪');
  return;
 }
 r.claim='choosing';s.status='upgrade';
 return s.choices.length===1?s.choices[0]:undefined;
}
