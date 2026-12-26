import type {Enemy,Run} from './simulation.ts';
import {activePlants,MAX_ACTIVE,names} from './plants.ts';

// Each side contributes only its highest level. Multiple finishers share one
// cooldown, so extra lanes, overlapping zones and chained hits cannot multiply it.
const cold=['ice','iceberg'];
export const reactions={
 shatter:{name:'霜裂',setup:cold,finish:['boomerang','bonk'],effect:'ice',cooldown:1.2,
  damage:[20,32],targets:[1,1],radius:[0,0]},
 steam:{name:'蒸爆',setup:cold,finish:['snapdragon','jalapeno','pea'],effect:'cherry',cooldown:1.6,
  damage:[14,20],targets:[3,5],radius:[70,95]},
 arc:{name:'引雷',setup:['magnet'],finish:['lightning','cabbagevolt'],effect:'lightning',cooldown:2,
  damage:[20,28],targets:[2,4],radius:[140,160]},
};
export type Reaction=keyof typeof reactions;
export const reactionIds=Object.keys(reactions) as Reaction[];
export const unlockAt=4,empowerAt=7;
const counter=()=>({count:0,damage:0,readyAt:0});
export const reactionStats=()=>({shatter:counter(),steam:counter(),arc:counter()});

export function firePea(s:Run){
 return !!s.plants.pea&&!!(s.plants.torchwood||s.starter==='pea'&&s.evolved);
}
function strongest(s:Run,group:string[]){
 let best='';
 for(const id of group){
  if(id==='pea'&&!firePea(s))continue;
  if((s.plants[id]||0)>(s.plants[best]||0))best=id;
 }
 return best;
}
export function reactionState(s:Run,id:Reaction){
 const rule=reactions[id],setup=strongest(s,rule.setup),finish=strongest(s,rule.finish);
 const sum=(s.plants[setup]||0)+(s.plants[finish]||0);
 const tier=!setup||!finish||sum<unlockAt?0:sum<empowerAt?1:2;
 return {setup,finish,sum,tier};
}
export function reactionChange(before:Run,after:Run){
 return reactionIds.filter(id=>reactionState(after,id).tier>reactionState(before,id).tier)
  .map(id=>(reactionState(after,id).tier===2?'强化':'激活')+reactions[id].name);
}
export function reactionDescription(id:Reaction,tier:number){
 const rule=reactions[id],i=tier===2?1:0;
 const amount=rule.damage[i],count=rule.targets[i];
 if(id==='shatter')return '击中减速目标，追加 '+amount+' 伤害'+(i?'，对精英和首领翻倍':'');
 if(id==='steam')return '击中减速目标，爆炸波及最多 '+count+' 个目标，各受 '+amount+' 伤害';
 return '击中磁力菇削甲的目标，电弧最多击中 '+count+' 个目标，各受 '+amount+' 伤害';
}
export function reactionBuild(s:Run){
 const hasRoom=Object.keys(s.plants).filter(key=>activePlants.includes(key)).length<MAX_ACTIVE;
 return reactionIds.flatMap(id=>{
  const rule=reactions[id],state=reactionState(s,id);
  const available=(key:string)=>hasRoom&&s.allowedPlants.includes(key)&&(key!=='pea'||firePea(s));
  const left=state.setup||rule.setup.find(available),right=state.finish||rule.finish.find(available);
  const stats=s.reactions[id];
  if(!stats.count&&(!left||!right||(!state.setup&&!state.finish)))return [];
  const label=(key:string|undefined)=>key==='pea'?'火焰豌豆':names[key||'']||'—';
  const missing=!state.setup?left:!state.finish?right:'';
  const progress=missing?'缺'+label(missing):state.tier===2?'已强化':
   state.tier===1?'已激活 · '+state.sum+'/'+empowerAt:state.sum+'/'+unlockAt+' 激活';
  return [{id,...state,progress,stats,recipe:label(left)+' ＋ '+label(right)}];
 }).sort((a,b)=>b.tier-a.tier||b.stats.damage-a.stats.damage);
}

// Estimate only a fraction of the upper bound. Contact, slow and strip uptime
// vary with positioning. The director also measures actual non-overkill damage.
export function reactionPower(s:Run){
 let bonus=0;
 for(const id of reactionIds){
  const {tier}=reactionState(s,id);
  if(!tier)continue;
  const rule=reactions[id],i=tier-1;
  bonus+=rule.damage[i]*(1+.35*(rule.targets[i]-1))*.55/rule.cooldown;
 }
 return bonus;
}

function trigger(s:Run,e:Enemy,kind:string):Reaction|undefined{
 if(e.slow>0){
  if(reactions.shatter.finish.includes(kind))return 'shatter';
  if(reactions.steam.finish.includes(kind)&&(kind!=='pea'||firePea(s)))return 'steam';
 }
 if((e.stripped||0)>0&&reactions.arc.finish.includes(kind))return 'arc';
}

// Secondary hits go straight to the damage resolver. They never move bodies,
// apply statuses or trigger more reactions, including on a chain's last hop.
export function react(s:Run,source:Enemy,kind:string,
 deal:(s:Run,e:Enemy,amount:number,kind:string,secondary:boolean)=>number,
 emit:(s:Run,type:string,x:number,y:number,kind:string,value:number)=>void){
 const id=trigger(s,source,kind);
 if(!id)return;
 const stats=s.reactions[id];
 if(s.time<stats.readyAt)return;
 const {tier}=reactionState(s,id);
 if(!tier)return;
 const rule=reactions[id],i=tier-1;
 const bonus=id==='shatter'&&tier===2&&(source.boss||source.elite)?2:1;
 let damage=deal(s,source,rule.damage[i]*bonus,kind,true);
 const visited=[source];
 let origin=source;
 for(let n=1;n<rule.targets[i];n++){
  let nearest:Enemy|undefined,limit=rule.radius[i]**2;
  for(const e of s.enemies){
   if(e.hp<=0||(e.burrow||0)>0||visited.includes(e))continue;
   const dist=(e.x-origin.x)**2+(e.y-origin.y)**2;
   if(dist<limit){nearest=e;limit=dist;}
  }
  if(!nearest)break;
  visited.push(nearest);
  damage+=deal(s,nearest,rule.damage[i],kind,true);
  if(id==='arc'){
   s.beams.push({x:origin.x,y:origin.y,toX:nearest.x,toY:nearest.y,life:.24,maxLife:.24,kind:'lightning',width:3});
   origin=nearest;
  }
 }
 if(damage<=0)return;
 stats.count++;stats.damage+=damage;stats.readyAt=s.time+rule.cooldown;
 emit(s,'reaction',source.x,source.y,id,damage);
}
