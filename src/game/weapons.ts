import {weaponPosition} from './orbit.ts';
import {damageAt,weaponPower} from './combat-stats.ts';
import {attackGeometry as geometry} from './attack-geometry.ts';
import type {Run,Enemy,Shot} from './simulation.ts';
import {enemyDefinitions} from './enemies.ts';
export type CombatApi={hit:(s:Run,e:Enemy,damage:number,kind:string)=>void;emit:(s:Run,type:string,x:number,y:number,kind?:string,value?:number)=>void};
const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
export function blast(s:Run,x:number,y:number,radius:number,damage:number,kind:string,api:CombatApi,groundOnly=false){for(const e of s.enemies)if(e.hp>0&&!(e.burrow!>0)&&(!groundOnly||!enemyDefinitions[e.kind]?.air)&&Math.hypot(e.x-x,e.y-y)<radius+(e.boss?30:e.elite?24:14))api.hit(s,e,damage,kind);api.emit(s,'burst',x,y,kind,radius);}
export function chain(s:Run,first:Enemy,count:number,damage:number,kind:string,api:CombatApi){
 const seen=new Set<number>();
 let current:Enemy|undefined=first,previous=weaponPosition(s,kind);
 for(let i=0;i<count&&current;i++){
  api.emit(s,'arc',previous.x,previous.y,kind,current.id);
  s.beams.push({x:previous.x,y:previous.y,toX:current.x,toY:current.y,life:.24,maxLife:.24,kind,width:3});
  api.hit(s,current,damage*Math.pow(.87,i),kind);
  if(i+1===count)break;
  seen.add(current.id);
  previous=current;
  current=undefined;
  // Scan once after knockback. Strict comparison preserves array order for ties.
  let nearest=155;
  for(const e of s.enemies){
   if(e.hp<=0||e.burrow!>0||seen.has(e.id))continue;
   const d=distance(e,previous);
   if(d<nearest){nearest=d;current=e;}
  }
 }
}
const shot=(s:Run,kind:string,angle:number,damage:number,speed=280,pierce=1):Shot=>({...weaponPosition(s,kind),vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:1.8,damage,kind,hits:[],pierce,age:0,angle});
export function specialAttack(s:Run,kind:string,level:number,target:Enemy,api:CombatApi){const origin=weaponPosition(s,kind),awake=level>=5,a=Math.atan2(target.y-origin.y,target.x-origin.x),power=weaponPower(s,kind);
 if(['cabbage','kernel','melon','coconut','cabbagevolt'].includes(kind)){
  const radius=kind==='melon'?76:kind==='coconut'?112:kind==='cabbagevolt'?52:kind==='kernel'?30:42;
  const damage=damageAt(kind,level)*power;
  for(let i=0;i<(awake?2:1);i++)s.shots.push({...shot(s,kind,a,damage,0),life:.7,totalLife:.7,lob:true,startX:origin.x,startY:origin.y,targetX:target.x+(i?25:0),targetY:target.y+(i?-20:0),blast:radius,butter:kind==='kernel'&&(s.weaponShots.kernel||0)%3===0});return true;
 }
 if(kind==='starfruit'||kind==='cactus'||kind==='bamboo'){
  const count=kind==='starfruit'?(awake?10:5):kind==='bamboo'?(awake?6:3):awake?3:1;for(let i=0;i<count;i++)s.shots.push(shot(s,kind,kind==='starfruit'?a+i*Math.PI*2/count:a+(i-(count-1)/2)*.12,damageAt(kind,level)*power,kind==='cactus'?410:320,kind==='cactus'?3+Math.floor(level/2):kind==='bamboo'?2:1+Math.floor(level/3)));return true;
 }
 if(kind==='lightning'){chain(s,target,(awake?4:2)+level,damageAt(kind,level)*power,kind,api);return true;}
 if(kind==='laser'){
  const length=geometry.laserLength,dx=Math.cos(a),dy=Math.sin(a),width=(14+level*2)*(awake?2:1);s.beams.push({x:origin.x,y:origin.y,toX:origin.x+dx*length,toY:origin.y+dy*length,life:.32,maxLife:.32,kind,width});for(const e of s.enemies){const ex=e.x-origin.x,ey=e.y-origin.y,along=ex*dx+ey*dy;if(along>=0&&along<=length&&Math.abs(ex*dy-ey*dx)<width+(e.boss?28:15))api.hit(s,e,damageAt(kind,level)*power,kind);}return true;
 }
 if(kind==='potato'){s.zones.push({x:s.x,y:s.y,kind,life:20,maxLife:20,arm:1,radius:awake?119:85,damage:damageAt(kind,level)*power,tick:0,angle:a});const mines=s.zones.filter(z=>z.kind==='potato');if(mines.length>8)mines[0].life=0;return true;}
 if(kind==='cherry'||kind==='squash'){const life=kind==='cherry'?.65:.6;s.zones.push({x:target.x,y:target.y,kind,life,maxLife:life,arm:life,radius:(kind==='cherry'?100:78)*(awake?1.4:1),damage:damageAt(kind,level)*power,tick:0,angle:a});return true;}
 if(kind==='jalapeno'){const a=Math.atan2(target.y-s.y,target.x-s.x);s.zones.push({x:s.x,y:s.y,kind,life:awake?4.4:2.2,maxLife:awake?4.4:2.2,arm:0,radius:24,damage:damageAt(kind,level)*power,tick:0,angle:a});return true;}
 if(kind==='snapdragon'){const a=Math.atan2(target.y-s.y,target.x-s.x);
  s.zones.push({x:s.x,y:s.y,kind,life:.5,maxLife:.5,arm:0,radius:145,damage:0,tick:99,angle:a});for(const e of s.enemies){let delta=Math.atan2(e.y-s.y,e.x-s.x)-a;delta=Math.atan2(Math.sin(delta),Math.cos(delta));if(distance(s,e)<145&&Math.abs(delta)<Math.PI*.32){api.hit(s,e,damageAt(kind,level)*power,kind);e.burn=awake?5:2.5;e.burnDps=(7+level*3)*power;e.burnSource=kind;}}return true;
 }
 if(kind==='bonk'){blast(s,target.x,target.y,awake?66:44,damageAt(kind,level)*power,kind,api);s.beams.push({x:s.x,y:s.y,toX:target.x,toY:target.y,life:.24,maxLife:.24,kind,width:12});return true;}
 if(kind==='chomper'){api.hit(s,target,target.boss||target.elite?damageAt(kind,level)*power:target.hp+1000,kind);s.hp=Math.min(s.maxHp,s.hp+(4+level)*(awake?2:1));api.emit(s,'bite',target.x,target.y,kind,58);return true;}
 if(kind==='magnet'){for(const e of s.enemies)if(distance(s,e)<geometry.magnetRadius){e.shield=0;e.stripped=awake?10:5;if(!e.boss&&!e.elite){e.x+=(s.x-e.x)*.14;e.y+=(s.y-e.y)*.14;}api.hit(s,e,damageAt(kind,level)*power,kind);}api.emit(s,'pulse',s.x,s.y,kind,geometry.magnetRadius);return true;}
 if(kind==='iceberg'){for(const e of s.enemies)if(distance(s,e)<165){e.stun=e.boss||e.elite?.22:awake?2.6:1.3;e.slow=3;api.hit(s,e,damageAt(kind,level)*power,kind);}api.emit(s,'pulse',s.x,s.y,kind,165);return true;}
 return false;
}
export function stepZones(s:Run,dt:number,api:CombatApi){for(const z of s.zones){z.life-=dt;z.arm=Math.max(0,z.arm-dt);z.tick-=dt;
 if(z.kind==='potato'&&z.arm<=0&&s.enemies.some(e=>e.hp>0&&!enemyDefinitions[e.kind]?.air&&!(e.burrow!>0)&&Math.hypot(e.x-z.x,e.y-z.y)<35)){blast(s,z.x,z.y,z.radius,z.damage,z.kind,api,true);z.life=0;}
 if((z.kind==='cherry'||z.kind==='squash')&&z.life<=0)blast(s,z.x,z.y,z.radius,z.damage,z.kind,api);
 if(z.kind==='jalapeno'&&z.tick<=0){z.tick=.3;const dx=Math.cos(z.angle),dy=Math.sin(z.angle);for(const e of s.enemies){const ex=e.x-z.x,ey=e.y-z.y,along=ex*dx+ey*dy;if(!enemyDefinitions[e.kind]?.air&&along>=0&&along<geometry.fireLength&&Math.abs(ex*dy-ey*dx)<geometry.fireHalfWidth)api.hit(s,e,z.damage,z.kind);}}
 }s.zones=s.zones.filter(z=>z.life>0);for(const beam of s.beams)beam.life-=dt;s.beams=s.beams.filter(b=>b.life>0);}
