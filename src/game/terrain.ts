import tokens from '../design/tokens.json' with {type:'json'};
import {terrainPatch} from './art-scale.ts';
import {poolGeometry} from './expedition.ts';
import {contactShadow,groundedProp,propPlacement} from './grounding.ts';
import {cachedText} from './render-cache.ts';
import type {Images} from './renderer.ts';
import {nearbyProps} from './scenery.ts';
import type {Run} from './simulation.ts';
import {visible} from './world.ts';

const colors=tokens.colors;
const patterns=new WeakMap<CanvasRenderingContext2D,WeakMap<HTMLImageElement,CanvasPattern>>();
function surface(c:CanvasRenderingContext2D,im:HTMLImageElement,w:number,h:number){
  let cache=patterns.get(c);
  if(!cache)patterns.set(c,cache=new WeakMap());
  let pattern=cache.get(im);
  if(!pattern){
    // Resample once at the render cap. Direct image patterns caused long
    // frame times on the Chromium stress run at DPR 2.
    const tile=document.createElement('canvas');
    tile.width=w*2;tile.height=h*2;
    tile.getContext('2d')!.drawImage(im,0,0,tile.width,tile.height);
    pattern=c.createPattern(tile,'repeat')!;
    pattern.setTransform(new DOMMatrix().scale(.5));
    cache.set(im,pattern);
  }
  return pattern;
}

function drawPool(c:CanvasRenderingContext2D,s:Run,images:Images){
  const {x,y,halfWidth:w,halfHeight:h,bridge:b}=poolGeometry(s);
  if(!visible(s,x,y,w+55))return;
  c.save();
  c.translate(x,y);
  c.beginPath();
  c.roundRect(-w,-h,2*w,2*h,12);
  for(const [width,color] of [[15,colors['leaf-dark']],[11,colors['forge-mute']],[7,colors['forge-paper-edge']],[4,colors['forge-deep']]] as const){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  c.fillStyle=surface(c,images['orchard-pond'],244,244);
  c.fill();
  c.strokeStyle=colors['forge-inset']+'75';c.lineWidth=5;c.stroke();
  const atlas=images['orchard-props'];
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      groundedProp(c,{index:6,x:side*(w-8),y:end*h+13,size:end===side?60:45},atlas,1);
    }
  }
  // Overlap the deck ends so that each pair of posts stays intact.
  const span=b*2;
  c.fillStyle=colors['forge-inset']+'82';c.fillRect(-b+4,-h,span-8,h*2);
  const step=(h*2+16)/3;
  for(let i=0;i<3;i++){
    c.drawImage(atlas,138,132,109,112,-b,-h-22+i*step,span,step+21);
  }
  c.restore();
}

// A soft falloff behind the sprites keeps the center bright without tinting warnings or loot.
const lightMaps=new Map<number,HTMLCanvasElement>();
function lighting(c:CanvasRenderingContext2D,s:Run,time:number){
  let light=lightMaps.get(s.stage);
  if(!light){
    light=document.createElement('canvas');light.width=light.height=256;
    const g=light.getContext('2d')!;
    const gradient=g.createRadialGradient(107,100,12,128,128,170);
    gradient.addColorStop(0,(s.stage===1?colors.gem:colors['sun-light'])+'1c');
    gradient.addColorStop(.51,colors['forge-inset']+'00');
    gradient.addColorStop(1,colors['forge-inset']+(s.stage===1?'a0':'80'));
    g.fillStyle=gradient;g.fillRect(0,0,256,256);lightMaps.set(s.stage,light);
  }
  c.drawImage(light,s.cameraX-1,s.cameraY-1,s.width+2,s.height+2);
  if(s.stage!==1)return;
  c.save();
  c.fillStyle=colors['leaf-pale'];
  for(let i=0;i<22;i++){
    const x=(i*213.7+52)%s.width+Math.sin(time*.6+i)*9;
    const y=(i*123.2+93)%s.height+Math.cos(time*.8+i)*12;
    c.globalAlpha=.45+.35*Math.sin(time*1.6+i*3);
    c.beginPath();c.arc(s.cameraX+x,s.cameraY+y,1.4,0,2*Math.PI);c.fill();
  }
  c.restore();
}

export function terrain(c:CanvasRenderingContext2D,s:Run,images:Images,time:number){
  const [w,h]=terrainPatch[s.stage]||terrainPatch[0];
  const im=images[['orchard-grass','orchard-night','orchard-roof'][s.stage]];
  if(im){
    c.fillStyle=surface(c,im,w,h);
    c.fillRect(Math.floor(s.cameraX)-1,Math.floor(s.cameraY)-1,s.width+3,s.height+3);
  }
  const atlas=images['orchard-props'];
  const decor=nearbyProps(s);
  for(const prop of decor){
    const box=propPlacement(prop);
    contactShadow(c,prop.x+3,prop.y+1,box.shadowWidth,s.stage,.95);
    if(prop.index===7)groundedProp(c,prop,atlas,s.stage);
    if(s.stage===0&&Math.hypot(prop.x+94-s.worldWidth/2,prop.y-83-s.worldHeight/2)>130)groundedProp(c,{index:15,x:prop.x+94,y:prop.y-83,size:31},atlas,s.stage,.85);
  }
  if(s.stage===1)drawPool(c,s,images);
  lighting(c,s,time);
  for(const point of s.landmarks){
    if(!visible(s,point.x,point.y,80))continue;
    const {x,y,kind,done,progress}=point;
    const color=kind==='well'?colors['leaf-light']:kind==='beacon'?colors.frost:colors.sun;
    c.save();
    c.globalAlpha=done?.45:1;
    contactShadow(c,x,y+13,34,s.stage);
    groundedProp(c,{index:kind==='cache'?12:kind==='well'?13:14,x,y:y+15,size:kind==='cache'?54:68},atlas,s.stage);
    if(progress>0&&!done){
      c.strokeStyle=colors['sun-light'];c.lineWidth=4;c.beginPath();
      c.arc(x,y,36,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);c.stroke();
    }
    cachedText(c,done?'已完成':kind==='cache'?'种子箱 · 停留救援':kind==='well'?(s.hp>=s.maxHp?'水井 · 生命已满':'水井 · 停留恢复'):'装置 · 停留修复',x,y+51,color,11);
    c.restore();
  }
  c.strokeStyle='#4d542d';c.lineWidth=24;c.strokeRect(12,12,s.worldWidth-24,s.worldHeight-24);
  c.strokeStyle='#c4b47e';c.lineWidth=4;c.setLineDash([12,9]);c.strokeRect(25,25,s.worldWidth-50,s.worldHeight-50);c.setLineDash([]);
  return decor.filter(p=>p.index!==7).sort((a,b)=>a.y-b.y);
}
