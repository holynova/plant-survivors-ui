import {reactionChange} from './reactions.ts';
import {buildPower} from './director.ts';
import {awakeningText} from './awakening.ts';
import {damageAt,attackPeriod,weaponPower} from './combat-stats.ts';
import type {Run} from './simulation.ts';
import {plants} from './plants.ts';
export const recipes:Record<string,{name:string;partner:string;effect:string}>={
 pea:{name:'烈焰机枪',partner:'torchwood',effect:'三线穿透射击，命中附加灼烧；保持距离拉出火线。'},
 ice:{name:'霜晶风暴',partner:'walnut',effect:'三路冰晶穿透，额外短暂冻结；控住敌群再穿过缺口。'},
 boomerang:{name:'追风回旋阵',partner:'sunflower',effect:'多枚回旋镖，回程伤害 +35%，每程最多穿过六个目标。'},
};
export function evolutionRecipe(id:string){return recipes[id]||{name:'花园觉醒',partner:'bag',effect:'主植物伤害强化，攻击冷却大幅缩短。'};}
export function canEvolve(s:Run){const r=evolutionRecipe(s.starter);return !s.evolved&&(s.plants[s.starter]||0)>=5&&!!(s.plants[r.partner]||s.plants.bag);}
export function recipeText(s:Run){
 const r=evolutionRecipe(s.starter);
 if(s.evolved)return r.name+' · 已进化';
 const partner=s.plants.bag?'bag':r.partner;
 const options=plants[partner].name+(s.plants[partner]?' ✓':partner==='bag'?'':'或弹药袋');
 return `${plants[s.starter].name} ${s.plants[s.starter]||0}/5 ＋ ${options} → ${r.name}`;
}
function upgradeSpecial(id:string,n:number){
 if(n===4)return awakeningText(id);
 if(id==='pea'&&n===2)return '解锁双发';
 if((id==='pea'&&n===3)||(id==='ice'&&n===2))return '解锁穿透';
 if(id==='boomerang'&&n===2)return '多一枚回旋镖';
 return '';
}

function withUpgrade(s:Run,id:string){
 const next={...s,plants:{...s.plants,[id]:(s.plants[id]||0)+1}};
 if(canEvolve(next))next.evolved=true;
 return next;
}

// The shuffled pool has already applied unlocks and slot limits. Only the
// initial hand is nudged. A reroll remains a way out of a suggested build.
export function offerReaction(s:Run,pool:string[],hand:string[]){
 if(s.level<8||(s.level-8)%3!==0||hand.length<3)return;
 const improves=(id:string)=>reactionChange(s,withUpgrade(s,id)).length>0;
 if(hand.some(improves))return;
 const partner=pool.find(improves);
 if(partner)hand[hand.findIndex(id=>id!==s.starter)]=partner;
}

// Compare this hand only. Never consume RNG or overwrite the evolution labels.
export function suggestUpgrade(s:Run){
 if(s.hp<=s.maxHp*.35&&s.choices.includes('walnut'))return {id:'walnut',label:'应急回血'};
 const base=buildPower(s).dps;
 let best=base*1.08,id='';
 for(const candidate of s.choices){
  const power=buildPower(withUpgrade(s,candidate)).dps;
  if(power>best){id=candidate;best=power;}
 }
 return id?{id,label:'火力优选'}:null;
}

export function upgradePreview(s:Run,id:string){
 const n=s.plants[id]||0,p=plants[id],recipe=evolutionRecipe(s.starter);
 const next=withUpgrade(s,id);
 const evolves=!s.evolved&&next.evolved;
 const partner=!s.evolved&&!s.plants.bag&&!s.plants[recipe.partner]&&(id==='bag'||id===recipe.partner);
 const badge=evolves?'立即进化':partner?'进化搭档':id===s.starter?'主武器':'';
 const damage=(run:Run,kind:string)=>Math.round(damageAt(kind,run.plants[kind])*weaponPower(run,kind));
 const stats=(kind:string)=>{
  const owned=!!s.plants[kind];
  const hit=kind==='chomper'?'重咬':kind==='jalapeno'?'每跳':'伤害';
  const before=owned?damage(s,kind)+' → ':'';
  const cooldown=owned?attackPeriod(s,kind).toFixed(2)+' → ':'';
  return [hit+' '+before+damage(next,kind),'冷却 '+cooldown+attackPeriod(next,kind).toFixed(2)+' 秒'];
 };
 const conciseStats=(kind:string)=>stats(kind)[0].replace(' → ','→')+' · '+attackPeriod(next,kind).toFixed(2)+'秒';
 let summary:string,secondary:string;
 if(!p.interval){
  const burn=n||s.evolved&&s.starter==='pea'?5+Math.max(1,n)*4:0;
  [summary,secondary]=id==='walnut'?['生命上限 +25','立即回复 '+Math.min(40,s.maxHp+25-s.hp)]:
   id==='sunflower'?['拾取范围 +15','经验加成 +8%']:
   id==='bag'?['攻速系数 +8%',partner?'主武器满级后进化':'所有主动植物生效']:
   [s.plants.pea?'豌豆命中附加灼烧':'需搭配豌豆射手',`每秒灼烧 ${burn} → ${5+(n+1)*4}`];
 }else{
  const [hit,cooldown]=stats(id);
  summary=upgradeSpecial(id,n)||(n?hit:p.role);
  secondary=summary===hit?cooldown:conciseStats(id);
 }
 const detail=[badge,summary,...(p.interval?stats(id):[secondary])];
 if(evolves){
  summary='进化为'+recipe.name;
  secondary=conciseStats(s.starter);
  detail.push(summary,...stats(s.starter));
 }
 const changes=reactionChange(s,next);
 detail.push(...changes);
 return {summary,secondary,badge,changes,detail:[...new Set(detail.filter(Boolean))].join(' · ')};
}
export function upgradeBenefit(s:Run,id:string){return upgradePreview(s,id).detail;}
