import type {Enemy} from './simulation.ts';
import {attackGeometry as g,impactRadius,castTime,rangedVolley} from './attack-geometry.ts';
import tokens from '../design/tokens.json' with {type:'json'};
const p=tokens.colors,tau=Math.PI*2;
// Four short arcs remain legible over the hero and shots. The outer edge ends
// at the exact damage radius. Keep the rest of the floor visible.
function impactMarks(c:CanvasRenderingContext2D,x:number,y:number,r:number,progress:number){
 const width=tokens.combat.dangerEdgeWidth, edge=r-width/2;
 const half=.10+.08*progress;
 c.save();
 c.globalAlpha=.78+.22*progress;
 c.beginPath();
 for(let i=0;i<4;i++){
  const a=tau*(i+.5)/4;
  c.moveTo(x+Math.cos(a-half)*edge,y+Math.sin(a-half)*edge);
  c.arc(x,y,edge,a-half,a+half);
 }
 c.lineWidth=width;c.strokeStyle=p['danger-dark'];c.stroke();
 c.lineWidth=width*.6;c.strokeStyle=p['danger-light'];c.stroke();
 c.restore();
}

export function dangerRing(c:CanvasRenderingContext2D,x:number,y:number,r:number,progress:number,t:number,outline=false){
 progress=Math.max(0,Math.min(1,progress));
 if(outline)return impactMarks(c,x,y,r,progress);
 c.save();c.globalAlpha=.12+progress*.22;c.fillStyle=p.danger;c.beginPath();c.arc(x,y,r,0,tau);c.fill();c.globalAlpha=.16+progress*.18;c.beginPath();c.arc(x,y,Math.max(2,r*progress),0,tau);c.fill();c.globalAlpha=.65;c.fillStyle=p['danger-light'];c.fillRect(x-1,y-5,2,6);c.fillRect(x-1,y+3,2,2);c.restore();}
export function enemyTelegraph(c:CanvasRenderingContext2D,e:Enemy,t:number,outline=false){const impact=e.boss?.28:.12;
 if((e.boss||e.elite)&&(e.attack||0)>impact)dangerRing(c,e.aimX!,e.aimY!,impactRadius(e),1-(e.attack!-impact)/((e.attackDuration||1.2)-impact),t,outline);
 if(outline)return;
 if((e.chargeWindup||0)>0){const a=Math.atan2(e.chargeY!-e.y,e.chargeX!-e.x),progress=1-e.chargeWindup!/g.chargeWindup,length=g.chargeSpeed*g.chargeDuration,r=g.chargeRadius;c.save();c.translate(e.x,e.y);c.rotate(a);c.beginPath();c.moveTo(0,-r);c.lineTo(length,-r);c.arc(length,0,r,-Math.PI/2,Math.PI/2);c.lineTo(0,r);c.arc(0,0,r,Math.PI/2,Math.PI*1.5);c.closePath();c.globalAlpha=.14+progress*.18;c.fillStyle=p.danger;c.fill();c.globalAlpha=.5;c.fillStyle=p['danger-light'];c.beginPath();c.moveTo(length-10,0);c.lineTo(length-24,-7);c.lineTo(length-24,7);c.closePath();c.fill();c.restore();}
 if((e.burrow||0)>0)dangerRing(c,e.aimX!,e.aimY!,25,1-e.burrow!/2.2,t);
}

// Short dashed tracers show direction, not an instant damage area. Draw these
// after friendly effects so even an offscreen caster can be anticipated.
export function castTelegraph(c:CanvasRenderingContext2D,e:Enemy){
 if(!e.cast||e.cast<=0)return;
 const volley=rangedVolley(e);
 const progress=Math.max(0,1-e.cast/castTime(e.kind));
 const length=Math.min(volley.speed*volley.life,Math.hypot(e.aimX!-e.x,e.aimY!-e.y)+48);
 c.save();
 c.beginPath();
 for(let i=0;i<volley.count;i++){
  const angle=volley.angle(i),dx=Math.cos(angle),dy=Math.sin(angle);
  c.moveTo(e.x+dx*12,e.y+dy*12);
  c.lineTo(e.x+dx*length,e.y+dy*length);
 }
 c.lineCap='round';
 c.setLineDash([6,9]);
 c.globalAlpha=.55+progress*.35;
 c.lineWidth=3.5;c.strokeStyle=p['danger-dark'];c.stroke();
 c.lineWidth=1.8;c.strokeStyle=p['danger-light'];c.stroke();
 c.restore();
}
