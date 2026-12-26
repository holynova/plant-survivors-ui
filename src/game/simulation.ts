import {addMoneyLabel,newRewards,offerReward,rewardMessage,specialReward} from './rewards.ts';
import {react,reactionStats,firePea} from './reactions.ts';
import {celebrate,coinChance,healthScale,newDirector,spawnPeriod,updateDirector} from './director.ts';
import {nearbyProps} from './scenery.ts';
import {moveBody,settleBodies} from './bodies.ts';
import {bosses,bossFor,nextBossAt} from './bosses.ts';
import {weaponPosition} from './orbit.ts';
import {damageAt,attackPeriod,weaponPower} from './combat-stats.ts';
import {canEvolve,offerReaction} from './evolutions.ts';
import {landmarks,stepExpedition,terrainEffect,waveBeat} from './expedition.ts';
import {EnemyIndex} from './enemy-index.ts';
import {attackGeometry as geometry,impactRadius,castTime,rangedVolley} from './attack-geometry.ts';
import {progression,eliteStats} from './balance.ts';
import {heroes,type HeroId} from './catalog.ts';
import {plants,activePlants,basePlants,MAX_ACTIVE,MAX_PASSIVE,names,descriptions} from './plants.ts';
import {enemyDefinitions,enemyPool} from './enemies.ts';
import {mapSizes,clamp,followCamera,spawnRing} from './world.ts';
import {specialAttack,stepZones,blast,chain} from './weapons.ts';
export {heroes,names,descriptions};
export type CombatEvent={id:number,time:number,type:string,x:number,y:number,kind:string,value:number,impact?:'armor'|'burn'};
export type Enemy={id:number,x:number,y:number,hp:number,max:number,speed:number,kind:string,slow:number,boss:boolean,elite?:'runner'|'guard',enraged?:boolean,hurt?:number,attack?:number,attackDuration?:number,attackCooldown?:number,aimX?:number,aimY?:number,chargeWindup?:number,charge?:number,chargeCooldown?:number,chargeX?:number,chargeY?:number,chargeVx?:number,chargeVy?:number,chargeHit?:boolean,stun?:number,burn?:number,burnDps?:number,burnTick?:number,burnSource?:string,shield?:number,stripped?:number,skill?:number,burrow?:number,cast?:number,stride?:number,spawnGrace?:number};
export type Shot={x:number,y:number,vx:number,vy:number,life:number,damage:number,kind:string,hits:number[],pierce?:number,volley?:number,age?:number,returning?:boolean,angle?:number,trail?:{x:number,y:number}[],lob?:boolean,startX?:number,startY?:number,targetX?:number,targetY?:number,totalLife?:number,blast?:number,butter?:boolean};
export type Drop={x:number;y:number;value:number;kind?:'sun'|'coin'|'gem'|'heal';born?:number;vx?:number;vy?:number};
export type Zone={x:number;y:number;kind:string;life:number;maxLife:number;arm:number;radius:number;damage:number;tick:number;angle:number};
export type Beam={x:number;y:number;toX:number;toY:number;life:number;maxLife:number;kind:string;width:number};
export type Run=ReturnType<typeof createRun>;
export type RunOptions={unlockedPlants?:string[];upgrades?:Record<string,number>;runId?:string};
export function createRun(starter='pea',stage=0,seed=12345,hero:HeroId='dave',options:RunOptions={}){
 const character=heroes[hero]||heroes.dave,world=mapSizes[stage]||mapSizes[0],upgrades=options.upgrades||{},hp=character.hp+(upgrades.vigor||0)*8;
 const allowed=[...new Set([...(options.unlockedPlants||basePlants),starter])].filter(id=>!!plants[id]);if(!plants[starter]?.interval)starter='pea';
 return {rewards:newRewards(),reactions:reactionStats(),director:newDirector(),runId:options.runId||`${seed}-${stage}-${hero}`,hero:heroes[hero]?hero:'dave' as HeroId,events:[] as CombatEvent[],eventId:0,moving:false,facing:1,stride:0,attackAt:-10,lastHitAmount:0,hitAt:-10,width:390,height:680,worldWidth:world.width,worldHeight:world.height,cameraX:world.width/2-195,cameraY:world.height/2-340,landmarks:landmarks(world.width,world.height,stage),objectives:0,tutorial:{moved:0,collected:false,upgraded:false},heroAbility:0,braced:0,charge:0,lastDamage:'',replacements:1,volley:0,weaponShots:{} as Record<string,number>,time:0,duration:180+stage*30,overtime:30,overtimeWarned:false,stage,seed,id:0,x:world.width/2,y:world.height/2,hp,maxHp:hp,invulnerable:0,xp:0,nextXp:progression.firstXp,level:1,kills:0,eliteKills:0,eliteWave:0,wave:1,status:'playing',plants:{[starter]:1} as Record<string,number>,allowedPlants:allowed,starter,evolved:false,evolutionNotice:false,enemies:[] as Enemy[],shots:[] as Shot[],hostileShots:[] as {x:number;y:number;vx:number;vy:number;life:number;damage:number;kind:string}[],zones:[] as Zone[],beams:[] as Beam[],drops:[] as Drop[],coins:0,gems:0,pickupBonus:(upgrades.magnetism||0)*8,fortune:(upgrades.fortune||0)*.1,damage:{} as Record<string,number>,cooldowns:{} as Record<string,number>,spawn:0,bossWaves:0,bossKills:0,lastHealDrop:0,bossSpawned:false,bossDead:false,bossDefeatedAt:0,warning:0,alert:'',blast:{x:0,y:0,time:0},choices:[] as string[],rerolls:2};
}
export function emit(s:Run,type:string,x:number,y:number,kind='',value=0,impact?:CombatEvent['impact']){s.events.push({id:++s.eventId,time:s.time,type,x,y,kind,value,...(impact?{impact}:{})});if(s.events.length>200)s.events.shift();}
export function random(s:Run){s.seed=(s.seed*1664525+1013904223)>>>0;return s.seed/4294967296;}
export function attackInterval(s:Run,kind:string){return attackPeriod(s,kind);}
export function cooldownState(s:Run,kind:string){const total=attackInterval(s,kind),remaining=Math.max(0,s.cooldowns[kind]||0);return {total,remaining,progress:total?clamp(1-remaining/total,0,1):1};}
function upgradePool(s:Run){
 const equipped=Object.keys(s.plants);
 const active=equipped.filter(k=>activePlants.includes(k)).length,passive=equipped.length-active;
 return s.allowedPlants.filter(k=>(s.plants[k]||0)<5&&
  (s.plants[k]||(activePlants.includes(k)?active<MAX_ACTIVE:passive<MAX_PASSIVE)));
}
function guaranteedStarter(s:Run){return s.level%2===0&&(s.plants[s.starter]||0)<5;}
export function choices(s:Run){
 const pool=upgradePool(s);
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(random(s)*(i+1));
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 const result=pool.slice(0,3);
 if(guaranteedStarter(s)&&!result.includes(s.starter))result[result.length?result.length-1:0]=s.starter;
 offerReaction(s,pool,result);
 return result;
}
export function select(s:Run,id:string){
 if(s.status!=='upgrade'||!s.choices.includes(id)||!plants[id])return false;
 const reward=s.rewards.claim==='choosing';
 if(reward){
  if(!activePlants.includes(id)||!s.plants[id]||s.plants[id]>=5)return false;
  s.rewards.claim='claimed';
 }
 s.plants[id]=(s.plants[id]||0)+1;
 if(reward)rewardMessage(s,s.rewards.label+' · '+names[id]+' Lv.'+s.plants[id],id);
 if(id==='walnut'){
  s.maxHp+=25;
  s.hp=Math.min(s.maxHp,s.hp+40);
 }
 s.tutorial.upgraded=true;
 const evolves=canEvolve(s);
 celebrate(s,evolves,random(s));
 if(evolves){
  s.evolved=true;
  s.evolutionNotice=true;
  emit(s,'evolution',s.x,s.y,s.starter);
 }
 s.status='playing';
 s.choices=[];
 emit(s,'upgrade',s.x,s.y,id);
 const auto=offerReward(s);
 if(auto)select(s,auto);
 return true;
}
export function replacePassive(s:Run,id:string){if(s.rewards.claim==='choosing'||s.status!=='upgrade'||s.replacements<1||s.plants.bag||!s.plants[id]||plants[id]?.interval!==0)return false;const level=s.plants[id];delete s.plants[id];if(id==='walnut'){s.maxHp-=25*level;s.hp=Math.min(s.hp,s.maxHp)}s.replacements--;s.choices=['bag'];return select(s,'bag');}
export function hasAlternatives(s:Run){
 return s.rewards.claim!=='choosing'&&upgradePool(s).some(id=>!s.choices.includes(id));
}
export function reroll(s:Run){
 if(s.status!=='upgrade'||s.rerolls<=0||!hasAlternatives(s))return false;
 // Keep the guaranteed main weapon in its slot. Exhaust unseen options before
 // reusing any of the current cards, even late in a nearly maxed build.
 const pinned=guaranteedStarter(s)?s.starter:null;
 const pool=upgradePool(s).filter(id=>id!==pinned);
 const next:string[]=[];
 for(const repeat of [false,true]){
  const group=pool.filter(id=>s.choices.includes(id)===repeat);
  while(group.length&&next.length<(pinned?2:3)){
   next.push(group.splice(Math.floor(random(s)*group.length),1)[0]);
  }
 }
 if(pinned)next.splice(Math.max(0,s.choices.indexOf(pinned)),0,pinned);
 s.choices=next;s.rerolls--;
 return true;
}
export function dropTreasure(s:Run,e:Enemy){const coinCount=e.boss?10:6,coinValue=e.boss?6:3,gems=e.boss?4:1,bonus=Math.round(coinCount*coinValue*s.fortune);for(let i=0;i<coinCount+gems;i++){const a=i*2.399963229728653,r=24+random(s)*26;s.drops.push({x:clamp(e.x+Math.cos(a)*r,24,s.worldWidth-24),y:clamp(e.y+Math.sin(a)*r,24,s.worldHeight-24),kind:i<coinCount?'coin':'gem',value:i<coinCount?coinValue+Math.floor(bonus/coinCount)+(i<bonus%coinCount?1:0):1,born:s.time,vx:Math.cos(a)*70,vy:Math.sin(a)*70});}emit(s,'treasure',e.x,e.y,e.boss?'boss':'elite',coinCount);}
export function hitEnemy(s:Run,e:Enemy,damage:number,kind:string,damageOverTime=false){
 const applied=resolveDamage(s,e,damage,kind,damageOverTime);
 if(applied>0&&!damageOverTime)react(s,e,kind,resolveDamage,emit);
}
function resolveDamage(s:Run,e:Enemy,damage:number,kind:string,damageOverTime:boolean){
 if(e.hp<=0||(e.burrow||0)>0)return 0;
 // A slow control starter needs two pulses to defeat even the first scout.
 // The opening bonus expires on the first level and never touches elites or bosses.
 if(s.level===1&&kind===s.starter&&(kind==='magnet'||kind==='iceberg')&&!e.boss&&!e.elite)
  damage=Math.max(damage,enemyDefinitions.zombie.hp);
 const blocked=e.kind==='door'&&(e.shield||0)>0&&!['laser','cabbage','kernel','melon','coconut','cabbagevolt','magnet','chomper'].includes(kind);
 if(blocked){e.shield=Math.max(0,e.shield!-damage);damage*=.35;}
 damage*=e.elite==='guard'&&!(e.attack!>0)&&!(e.stripped!>0)?.7:e.elite?.85:1;
 const applied=Math.min(e.hp,damage);
 s.director.damage+=applied;
 e.hp-=damage;if(!damageOverTime)e.hurt=e.elite||e.boss?.08:.18;const angle=Math.atan2(e.y-s.y,e.x-s.x),recoil=damageOverTime||e.boss||e.elite?0:kind==='mushroom'?12:kind==='squash'?18:3;e.x=clamp(e.x+Math.cos(angle)*recoil,16,s.worldWidth-16);e.y=clamp(e.y+Math.sin(angle)*recoil,16,s.worldHeight-16);emit(s,'hit',e.x,e.y,kind,applied,damageOverTime?'burn':blocked?'armor':undefined);s.damage[kind]=(s.damage[kind]||0)+applied;
 if(!damageOverTime&&kind==='pea'&&firePea(s)){e.burn=2;e.burnDps=5+(s.plants.torchwood||1)*4;e.burnSource='torchwood';}
 if(e.hp<=0){s.kills++;if(e.elite)s.eliteKills++;emit(s,'death',e.x,e.y,e.kind,e.boss?1:e.elite?2:0);
  if(e.elite||e.boss){
   if(e.boss){s.bossKills++;s.bossDead=true;s.bossDefeatedAt=s.time;}
   const xp=collect(s,{kind:'sun',x:s.x,y:s.y,value:e.boss?20:8});
   specialReward(s,e.boss,xp);
   dropTreasure(s,e);
  }else{
   const starterBonus=s.level===1&&(
    ['mushroom','bonk','chomper'].includes(s.starter)||
    (s.starter==='snapdragon'&&s.kills>1)||
    (s.starter==='iceberg'&&s.kills<=5)||
    (s.kills===1&&['boomerang','jalapeno','cherry'].includes(s.starter))
   );
   const value=(enemyDefinitions[e.kind]?.xp||1)+Number(starterBonus);
   s.drops.push({x:clamp(e.x,25,s.worldWidth-25),y:clamp(e.y,25,s.worldHeight-25),value,kind:'sun'});
  }
  if(!e.elite&&!e.boss&&random(s)<coinChance(s.time-s.director.lastCoin)){
   s.director.lastCoin=s.time;
   s.drops.push({x:e.x,y:e.y,value:1+(s.fortune>0&&random(s)<s.fortune?1:0),kind:'coin',born:s.time});
  }
  if(s.time-s.lastHealDrop>=35&&random(s)<(e.boss?.18:e.elite?.06:.006)&&!s.drops.some(d=>d.kind==='heal')){s.drops.push({x:e.x+12,y:e.y+8,value:e.boss?25:e.elite?18:14,kind:'heal',born:s.time});s.lastHealDrop=s.time;}}
 return applied;
}
export function spawnEnemy(s:Run,kind:string,x:number,y:number,hp:number,speed:number,extra:Partial<Enemy>={}){const e:Enemy={id:++s.id,x,y,hp,max:hp,speed,kind,slow:0,boss:false,shield:kind==='door'?70:0,skill:kind==='dancer'?5:kind==='digger'?3:2,stride:0,spawnGrace:.5,...extra};s.enemies.push(e);return e;}
const api={hit:hitEnemy,emit};
const indexes=new WeakMap<Run,EnemyIndex>();
function hurtPlayer(s:Run,raw:number,source='僵尸近身攻击'){if(s.invulnerable>0)return;
 if(s.rewards.shield){
  s.rewards.shield=false;s.invulnerable=.8;
  rewardMessage(s,'护盾抵挡了一次攻击');return;
 }
 const damage=Math.round(raw*heroes[s.hero].armor*(s.hero==='dave'&&s.braced>=1?.75:1));s.hp=Math.max(0,s.hp-damage);s.invulnerable=.8;s.hitAt=s.time;s.lastHitAmount=damage;s.lastDamage=source;emit(s,'hurt',s.x,s.y,s.hero,damage);}
// Roll once per crisis. Recovering above 40% is required before another attempt.
function tryRescue(s:Run){
 const d=s.director;
 if(s.hp>s.maxHp*.4)d.armed=true;
 if(!d.armed||s.hp<=0||s.hp>s.maxHp*.18)return;
 const close=s.enemies.filter(e=>e.hp>0&&!(e.burrow!>0)&&(e.x-s.x)**2+(e.y-s.y)**2<130**2);
 if(close.length<5)return;
 d.armed=false;
 if(random(s)>=.1**d.rescues)return;
 d.rescues++;
 const amount=Math.ceil(s.maxHp*.2);
 s.hp+=amount;
 s.invulnerable=Math.max(s.invulnerable,1.2);
 for(const e of close){
  if(e.boss||e.elite)continue;
  const a=Math.atan2(e.y-s.y,e.x-s.x);
  e.x=clamp(e.x+Math.cos(a)*65,16,s.worldWidth-16);
  e.y=clamp(e.y+Math.sin(a)*65,16,s.worldHeight-16);
  e.stun=Math.max(e.stun||0,.7);
 }
 emit(s,'heal',s.x,s.y,'rescue',amount);
}
function collect(s:Run,d:Drop){s.tutorial.collected=true;emit(s,'pickup',d.x,d.y,d.kind||'sun',d.value);if(d.kind==='coin'||d.kind==='gem'){
  if(d.kind==='coin')s.coins+=d.value;else s.gems+=d.value;
  addMoneyLabel(s,d.kind,d.value);
 }else if(d.kind==='heal'){const amount=Math.min(d.value,s.maxHp-s.hp);s.hp+=amount;emit(s,'heal',d.x,d.y,'heal',amount);}else{
  const xp=d.value*(1+(s.plants.sunflower||0)*progression.sunflowerBonus)*heroes[s.hero].xp;
  s.xp+=xp;return xp;
 }
 return 0;
}
export function step(s:Run,dt:number,input={x:0,y:0}){
 if(s.status!=='playing'||s.evolutionNotice)return;dt=clamp(dt,0,.05);s.time+=dt;s.wave=Math.floor(s.time/30)+1;s.invulnerable=Math.max(0,s.invulnerable-dt);s.blast.time=Math.max(0,s.blast.time-dt);
 const character=heroes[s.hero],len=Math.max(1,Math.hypot(input.x,input.y)),oldX=s.x,oldY=s.y;if(Math.abs(input.x)>.18)s.facing=input.x>0?1:-1;
 const terrain=terrainEffect(s);s.x=clamp(s.x+(input.x/len*character.speed*terrain.speed+terrain.wind)*dt,40,s.worldWidth-40);s.y=clamp(s.y+input.y/len*character.speed*terrain.speed*dt,40,s.worldHeight-40);const props=nearbyProps(s);moveBody(s,props);const moved=Math.hypot(s.x-oldX,s.y-oldY);s.moving=moved>.02;if(s.moving)s.stride+=moved/20;followCamera(s,dt);stepExpedition(s,dt,emit);
 updateDirector(s);
 s.spawn-=dt;
 if(s.spawn<=0&&s.enemies.length<160){
  const opening=s.id===0&&!s.enemies.length&&s.time<=.05;
  const pressure=s.director.pressure;
  s.spawn=spawnPeriod(s.time,s.stage)*waveBeat(s.time).spawn/pressure;
  if(opening){
   // A visible scout within the first outbound arc, even on large screens.
   spawnEnemy(s,'zombie',s.x+(random(s)<.5?-108:108),s.y-131,enemyDefinitions.zombie.hp,enemyDefinitions.zombie.speed);
  }else{
   const at=spawnRing(s,()=>random(s)),pool=enemyPool(s.time,s.stage);
   // Stagger the first few approaches so short-range builds have a second target.
   if(s.time<9){
    const close=['mushroom','bonk','chomper','snapdragon','potato'].includes(s.starter);
    const radius=close?115+s.time*8:190+s.time*18,angle=Math.atan2(at.y-s.y,at.x-s.x);
    at.x=clamp(s.x+Math.cos(angle)*radius,32,s.worldWidth-32);
    at.y=clamp(s.y+Math.sin(angle)*radius,32,s.worldHeight-32);
   }
   const candidate=pool[Math.floor(random(s)*pool.length)];
   const kind=['wizard','jetpack'].includes(candidate)&&s.enemies.filter(e=>['wizard','jetpack'].includes(e.kind)).length>=5?'zombie'
    :candidate==='football'&&s.enemies.filter(e=>e.kind==='football').length>=3?'cone':candidate;
   const def=enemyDefinitions[kind];
   spawnEnemy(s,kind,at.x,at.y,def.hp*healthScale(s.time,s.stage),def.speed*(1+Math.min(.35,s.time/1800))+s.stage*2);
  }
 }
 const eliteAt=s.eliteWave<3?[40,80,115+s.stage*30][s.eliteWave]:115+s.stage*30+(s.eliteWave-2)*45;
 if(s.time>=eliteAt&&s.enemies.filter(e=>e.elite).length<3){const runner=s.eliteWave%2===0;s.eliteWave++;const stats=eliteStats(runner?'runner':'guard',s.stage,s.eliteWave),at=spawnRing(s,()=>random(s));spawnEnemy(s,runner?'cone':'bucket',at.x,at.y,stats.hp*(1+Math.max(0,s.eliteWave-3)*.18),stats.speed,{elite:runner?'runner':'guard',chargeCooldown:2});emit(s,'boss',at.x,at.y,'elite');}
 if(s.time>=nextBossAt(s)&&!s.enemies.some(e=>e.boss)){const kind=bossFor(s.stage,s.bossWaves),def=bosses[kind],at=spawnRing(s,()=>random(s));s.bossWaves++;s.bossSpawned=true;s.bossDead=false;spawnEnemy(s,kind,at.x,at.y,(def.hp+s.stage*500)*(1+(s.bossWaves-1)*.45),def.speed,{boss:true,chargeCooldown:2});emit(s,'boss',at.x,at.y,kind);}s.warning=Math.max(0,s.warning-dt);
 for(const [kind,level] of Object.entries(s.plants)){
  if(!activePlants.includes(kind))continue;s.cooldowns[kind]=Math.max(0,(s.cooldowns[kind]||0)-dt);if(s.cooldowns[kind]>0)continue;
  // A ready short-range weapon must not spend its cooldown on an unreachable target.
  const origin=kind==='laser'||kind==='boomerang'?weaponPosition(s,kind):s;
  const range=kind==='boomerang'?geometry.boomerangReach:kind==='laser'?geometry.laserLength:kind==='jalapeno'?geometry.fireLength:
   kind==='magnet'?geometry.magnetRadius:kind==='mushroom'?140:kind==='bonk'?85:
   kind==='chomper'?95:kind==='snapdragon'?geometry.coneRadius:kind==='iceberg'?165:480;
  const openEdge=kind==='magnet'||kind==='jalapeno'||kind==='snapdragon'||kind==='iceberg';
  // Ranged bosses can sit behind an endless line of adds. Give one in
  // three long-range volleys to that boss, unless the hero needs cover.
  const focus=range>=330&&(s.weaponShots[kind]||0)%3===2;
  let target:Enemy|undefined,priority:Enemy|undefined,nearest=480**2;
  for(const e of s.enemies){
   if(e.hp<=0||e.burrow!>0||(kind==='jalapeno'&&enemyDefinitions[e.kind]?.air))continue;
   const d=(e.x-s.x)**2+(e.y-s.y)**2;
   if(d>=480**2)continue;
   const distance2=origin===s?d:(e.x-origin.x)**2+(e.y-origin.y)**2;
   if(openEdge?distance2>=range**2:distance2>range**2)continue;
   if(focus&&e.boss&&(e.kind==='boss-marsh'||e.kind==='boss-mech')&&d<=340**2)priority=e;
   if(d<nearest){nearest=d;target=e;}
  }
  if(priority&&nearest>=100**2)target=priority;
  if(!target)continue;
  s.cooldowns[kind]=attackInterval(s,kind);
  if(s.rewards.primed&&s.rewards.refreshAt!==s.time){
   s.rewards.primed=false;s.cooldowns[kind]=0;
  }
  s.attackAt=s.time;const muzzle=weaponPosition(s,kind);emit(s,'shoot',muzzle.x,muzzle.y,kind);s.volley++;s.weaponShots[kind]=(s.weaponShots[kind]||0)+1;if(specialAttack(s,kind,level,target,api))continue;
  const volley=s.volley,a=Math.atan2(target.y-muzzle.y,target.x-muzzle.x),evolved=s.evolved&&kind===s.starter,count=kind==='mushroom'?(evolved||level>=5?12:8):((evolved||level>=5?3:kind==='pea'&&level>=3?2:1)+(kind==='boomerang'&&level>=3&&level<5?1:0));
  for(let i=0;i<count;i++){const angle=kind==='mushroom'?a+i*Math.PI*2/count:a+(i-(count-1)/2)*.2,speed=kind==='mushroom'?125+level*8:kind==='ice'?230:kind==='boomerang'?geometry.boomerangSpeed:280;s.shots.push({x:muzzle.x,y:muzzle.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,angle,volley,age:0,returning:false,trail:[],life:kind==='mushroom'?.8:kind==='boomerang'?3:2,damage:damageAt(kind,level)*weaponPower(s,kind),kind,pierce:kind==='ice'&&level>=3||kind==='pea'&&level>=4?2:1,hits:[]});}
 }
 stepZones(s,dt,api);
 let index:EnemyIndex|undefined;if(s.shots.length*s.enemies.length>2048){index=indexes.get(s);if(!index){index=new EnemyIndex();indexes.set(s,index);}index.rebuild(s.enemies);}
 for(const p of s.shots){p.life-=dt;p.age=(p.age||0)+dt;
  if(p.lob){const progress=clamp(p.age/(p.totalLife||.7),0,1);p.x=p.startX!+(p.targetX!-p.startX!)*progress;p.y=p.startY!+(p.targetY!-p.startY!)*progress;if(p.life<=0){blast(s,p.targetX!,p.targetY!,p.blast||40,p.damage,p.kind,api);if(p.butter)for(const e of s.enemies)if(Math.hypot(e.x-p.x,e.y-p.y)<45)e.stun=e.boss||e.elite?.2:1;if(p.kind==='cabbagevolt'){const first=s.enemies.find(e=>e.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<160);if(first)chain(s,first,3,p.damage*.55,p.kind,api);}index?.rebuild(s.enemies);}continue;}
  if(p.kind==='boomerang'){p.trail??=[];p.trail.push({x:p.x,y:p.y});if(p.trail.length>8)p.trail.shift();if(p.age>=geometry.boomerangTurn&&!p.returning){p.returning=true;p.hits=[];emit(s,'return',p.x,p.y,p.kind);}if(p.returning){const dx=s.x-p.x,dy=s.y-p.y,d=Math.hypot(dx,dy);if(d<18){p.life=0;continue;}const blend=Math.min(1,dt*12);p.vx+=(dx/d*360-p.vx)*blend;p.vy+=(dy/d*360-p.vy)*blend;}else{const a=p.angle??Math.atan2(p.vy,p.vx),curve=Math.sin(Math.max(0,p.age-.2)/.28*Math.PI)*55;p.vx=Math.cos(a)*geometry.boomerangSpeed-Math.sin(a)*curve;p.vy=Math.sin(a)*geometry.boomerangSpeed+Math.cos(a)*curve;}}
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  const candidates=index?.query(p.x,p.y,p.kind==='mushroom'?46:36);
  for(let cursor=0,count=candidates?candidates.length:s.enemies.length;cursor<count;cursor++){const enemyIndex=candidates?candidates[cursor]:cursor,e=s.enemies[enemyIndex];if(e.hp>0&&!(e.burrow!>0)&&!(p.kind==='boomerang'&&p.hits.length>=(s.evolved&&s.starter==='boomerang'?6:4))&&!p.hits.includes(e.id)&&(e.x-p.x)**2+(e.y-p.y)**2<((e.boss?36:e.elite?30:e.kind==='imp'?13:18)+(p.kind==='mushroom'?10:0))**2){hitEnemy(s,e,p.damage*(p.kind==='boomerang'&&p.returning&&s.evolved&&s.starter==='boomerang'?1.35:1)*(p.kind==='cactus'&&enemyDefinitions[e.kind]?.air?1.6:1),p.kind);index?.move(enemyIndex,e.x,e.y);p.hits.push(e.id);if(p.kind==='mushroom'&&p.volley!==undefined)for(const sibling of s.shots)if(sibling!==p&&sibling.volley===p.volley)sibling.hits.push(e.id);if(p.kind==='ice'){e.slow=s.evolved&&s.starter==='ice'?3:2;if((s.plants.ice||0)>=5||s.evolved&&s.starter==='ice')e.stun=e.boss||e.elite?.12:.45;}if(p.kind!=='boomerang'&&p.kind!=='mushroom'&&p.hits.length>=(p.pierce||1)){p.life=0;break;}}}
 }
 s.shots=s.shots.filter(p=>p.life>0&&Math.hypot(p.x-s.x,p.y-s.y)<900).slice(-240);s.enemies=s.enemies.filter(e=>e.hp>0);
 for(const e of [...s.enemies]){
  e.spawnGrace=Math.max(0,(e.spawnGrace||0)-dt);if(e.spawnGrace>0)continue;
  if(e.burn!>0){const elapsed=Math.min(e.burn!,dt);e.burn=Math.max(0,e.burn!-dt);e.burnTick=(e.burnTick||0)+elapsed;if(e.burnTick>=.25||e.burn===0){hitEnemy(s,e,(e.burnDps||8)*e.burnTick,e.burnSource||'torchwood',true);e.burnTick=0;}if(e.hp<=0)continue;}
  for(const field of ['slow','hurt','attackCooldown','chargeCooldown','skill','stun','stripped'] as const)e[field]=Math.max(0,(e[field]||0)-dt);
  if(e.stun!>0)continue;
  if(e.kind==='newspaper'&&!e.enraged&&e.hp<e.max*.5){e.enraged=true;e.speed*=1.85;emit(s,'rage',e.x,e.y,e.kind);}
  if(e.boss&&!e.enraged&&e.hp<=e.max*.5){e.enraged=true;e.speed*=1.2;emit(s,'boss',e.x,e.y,'rage');for(let i=0;i<(e.kind==='boss-trim'?4:0);i++){const at=spawnRing(s,()=>random(s));spawnEnemy(s,i%2?'imp':'cone',at.x,at.y,45+s.stage*10,45);}}
  const dx=s.x-e.x,dy=s.y-e.y,d=Math.hypot(dx,dy)||1;
  if(e.burrow!>0){e.burrow=Math.max(0,e.burrow!-dt);const a=Math.min(1,dt*4);e.x+=(e.aimX!-e.x)*a;e.y+=(e.aimY!-e.y)*a;if(e.burrow===0){e.stun=.3;emit(s,'burst',e.x,e.y,'dirt',34);}continue;}
  if(e.kind==='digger'&&e.skill!<=0&&d<450){const a=random(s)*Math.PI*2;e.aimX=clamp(s.x+Math.cos(a)*115,40,s.worldWidth-40);e.aimY=clamp(s.y+Math.sin(a)*115,40,s.worldHeight-40);e.burrow=2.2;e.skill=8;continue;}
  if(e.cast!>0){e.cast=Math.max(0,e.cast!-dt);if(e.cast===0){const volley=rangedVolley(e);
   for(let i=0;i<volley.count;i++){
    const angle=volley.angle(i);
    s.hostileShots.push({x:e.x,y:e.y,vx:Math.cos(angle)*volley.speed,vy:Math.sin(angle)*volley.speed,life:volley.life,damage:e.boss?20:e.kind==='jetpack'?13:16,kind:e.kind});
   }
   emit(s,'enemyShot',e.x,e.y,e.kind);}continue;}
  if(['wizard','jetpack','boss-marsh','boss-mech'].includes(e.kind)&&e.skill!<=0&&d<480){e.cast=castTime(e.kind);emit(s,'windup',e.x,e.y,e.kind);e.aimX=s.x;e.aimY=s.y;e.skill=e.boss?(e.enraged?2.1:3):e.kind==='jetpack'?2.7:4;continue;}
  if(e.kind==='dancer'&&e.skill!<=0&&s.enemies.length<155){e.skill=8;emit(s,'summon',e.x,e.y,e.kind,55);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;spawnEnemy(s,'imp',clamp(e.x+Math.cos(a)*40,30,s.worldWidth-30),clamp(e.y+Math.sin(a)*40,30,s.worldHeight-30),22+s.stage*6,57);}continue;}
  if(e.chargeWindup!>0){e.chargeWindup=Math.max(0,e.chargeWindup!-dt);if(e.chargeWindup===0){const qx=e.chargeX!-e.x,qy=e.chargeY!-e.y,dist=Math.hypot(qx,qy)||1;e.charge=geometry.chargeDuration;e.chargeVx=qx/dist*geometry.chargeSpeed;e.chargeVy=qy/dist*geometry.chargeSpeed;e.chargeHit=false;emit(s,'swipe',e.x,e.y,e.kind);}continue;}
  if(e.charge!>0){e.charge=Math.max(0,e.charge!-dt);e.x=clamp(e.x+e.chargeVx!*dt,20,s.worldWidth-20);e.y=clamp(e.y+e.chargeVy!*dt,20,s.worldHeight-20);if(!e.chargeHit&&Math.hypot(e.x-s.x,e.y-s.y)<geometry.chargeRadius&&s.invulnerable<=0){hurtPlayer(s,e.elite?22:18,'冲锋路径');e.chargeHit=true;}e.stride=(e.stride||0)+dt*15;continue;}
  const impact=e.boss?.28:.12;
  if(e.attack!>0){const before=e.attack!;e.attack=Math.max(0,before-dt);if(before>impact&&e.attack<=impact){const radius=impactRadius(e);emit(s,e.boss||e.elite?'slam':'swipe',e.aimX??s.x,e.aimY??s.y,e.kind,radius);if(Math.hypot(s.x-(e.aimX??e.x),s.y-(e.aimY??e.y))<radius)hurtPlayer(s,e.boss?e.enraged?30:25:e.elite?24:e.kind==='imp'?7:e.kind==='bucket'||e.kind==='door'?18:12,e.boss?`${bosses[e.kind]?.name||'首领'}重击`:e.elite?'精英范围重击':'僵尸近身攻击');}continue;}
  if((e.elite==='runner'||e.kind==='football'||e.kind==='boss-captain')&&e.chargeCooldown!<=0&&d>65&&d<280){e.chargeWindup=geometry.chargeWindup;emit(s,'chargeWarning',e.x,e.y,e.kind);e.chargeCooldown=e.elite?5:6;e.chargeX=s.x;e.chargeY=s.y;continue;}
  if(d<(e.boss?110:e.elite?65:34)&&e.attackCooldown!<=0){e.attackDuration=e.kind==='boss-captain'?.95:e.boss?(e.enraged?1:1.2):e.elite?.9:e.kind==='imp'?.42:e.kind==='bucket'||e.kind==='door'?.8:e.kind==='balloon'?.7:.48;e.attack=e.attackDuration;if(e.boss||e.elite)emit(s,'windup',e.x,e.y,e.kind);e.attackCooldown=e.kind==='boss-captain'?1.5:e.boss?(e.enraged?2.5:3.4):e.elite?2:e.kind==='imp'?.9:e.kind==='bucket'?1.8:1.15;e.aimX=s.x;e.aimY=s.y;continue;}
  if(e.elite||e.boss||(e.hurt||0)<=0){const slow=e.slow>0?(e.elite||e.boss?.75:.45):1,ranged=['wizard','jetpack','boss-marsh'].includes(e.kind),retreat=ranged&&d<170?-1:ranged&&d<230?0:1;
   const sway=e.kind==='imp'?Math.sin(s.time*5+e.id)*.75:e.kind==='balloon'?Math.sin(s.time*1.7+e.id)*.55:e.kind==='jetpack'?1.1:e.kind==='dancer'?.55:0,burst=e.kind==='imp'?(Math.sin(s.time*3+e.id)>.6?1.5:.75):e.kind==='newspaper'&&!e.enraged?(Math.sin(s.time*2+e.id)>0?.6:1):1,norm=Math.max(1,Math.hypot(retreat,sway));
   e.x=clamp(e.x+(dx/d*retreat-dy/d*sway)/norm*e.speed*slow*burst*dt,16,s.worldWidth-16);e.y=clamp(e.y+(dy/d*retreat+dx/d*sway)/norm*e.speed*slow*burst*dt,16,s.worldHeight-16);e.stride=(e.stride||0)+e.speed*slow*burst*dt/16;}

  if(!e.boss&&!e.elite&&d>Math.max(s.width,s.height)+600){const at=spawnRing(s,()=>random(s));e.x=at.x;e.y=at.y;e.spawnGrace=.6;}
 }
 settleBodies(s,props);
 for(const p of s.hostileShots){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(Math.hypot(p.x-s.x,p.y-s.y)<19){hurtPlayer(s,p.damage,(bosses[p.kind]?.name||enemyDefinitions[p.kind]?.name||'敌人')+'的远程攻击');p.life=0;}}s.hostileShots=s.hostileShots.filter(p=>p.life>0).slice(-80);
 s.enemies=s.enemies.filter(e=>e.hp>0);
 s.drops=s.drops.filter(d=>{const age=s.time-(d.born??-10);if(age<.4){d.x=clamp(d.x+(d.vx||0)*dt*(1-age/.4),20,s.worldWidth-20);d.y=clamp(d.y+(d.vy||0)*dt*(1-age/.4),20,s.worldHeight-20);}if(d.kind==='heal'&&(s.hp<=0||s.hp>=s.maxHp))return age<120;const dist=Math.hypot(d.x-s.x,d.y-s.y),reach=70+character.pickup+s.pickupBonus+(s.plants.sunflower||0)*15;if(dist<reach&&age>.25){if(dist<20){collect(s,d);return false;}d.x+=(s.x-d.x)/dist*Math.min(dist,dt*360);d.y+=(s.y-d.y)/dist*Math.min(dist,dt*360);}return d.kind!=='heal'||age<120;});
 // Endless runs compact old uncollected stacks without losing XP or currency value.
 if(s.drops.length>600){const removed=new Set<Drop>();for(const [kind,limit]of [['sun',200],['coin',150],['gem',50]] as const){const group=s.drops.filter(d=>(d.kind||'sun')===kind);if(group.length>limit){const merged=group.slice(0,group.length-limit+1);merged[0].value=merged.reduce((n,d)=>n+d.value,0);for(let i=1;i<merged.length;i++)removed.add(merged[i]);}}s.drops=s.drops.filter(d=>!removed.has(d));}

 if(s.hp<=0){s.hp=0;s.status='lost';if(s.rewards.claim==='queued')s.rewards.claim='claimed';emit(s,'defeat',s.x,s.y,s.hero);return;}
 tryRescue(s);
 if(s.xp>=s.nextXp){s.xp-=s.nextXp;s.level++;s.nextXp=Math.ceil(s.nextXp*progression.growth+progression.increment);s.choices=choices(s);if(s.choices.length){s.status='upgrade';emit(s,'level',s.x,s.y,'sun');}else s.hp=Math.min(s.maxHp,s.hp+30);}
 const auto=offerReward(s);
 if(auto)select(s,auto);

}
export const clock=(t:number)=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
// Rotation changes the camera viewport, never physical world positions or locked telegraphs.
export function resizeArena(s:Run,width:number,height:number){s.width=width;s.height=height;s.cameraX=clamp(s.x-width/2,0,s.worldWidth-width);s.cameraY=clamp(s.y-height/2,0,s.worldHeight-height);}
