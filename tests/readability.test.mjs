import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {audioWeights} from '../src/game/audio-manifest.ts';
import {GameAudio} from '../src/game/audio.ts';
import {parseMutedSounds,revisedSounds,soundGroups,soundIds} from '../src/game/sound-library.ts';
import {activePlants} from '../src/game/plants.ts';
import {projectileArt,plantedSize,pickupSize} from '../src/game/art-scale.ts';
import {projectileCell} from '../src/game/raster-fx.ts';

test('the review page has one labelled row per shipped effect, excluding music',()=>{
 const ids=Object.values(soundGroups).flatMap(g=>Object.keys(g));
 assert.deepEqual(ids.sort(),[...soundIds].sort());
 assert.equal(ids.length,59);
 assert.deepEqual(Object.keys(soundGroups['植物发射']),activePlants);
 for(const id of revisedSounds)assert.ok(audioWeights[id+'.wav'],id);
 assert.equal(revisedSounds.size,26);
});
test('stored switches accept known sound IDs only',()=>{
 assert.deepEqual(parseMutedSounds('["laser","laser","camp-loop","missing",2]'),['laser']);
 assert.deepEqual(parseMutedSounds('{'),[]);
 assert.deepEqual(parseMutedSounds(null),[]);
});
test('disabled warnings stop immediately, can be auditioned, and stay off until re-enabled',()=>{
 const a=new GameAudio(),started=[],stopped=[];
 a.context={state:'running',currentTime:1,
  createBufferSource:()=>({connect(){},disconnect(){},start(){started.push(this.buffer.name)},stop(){stopped.push(this.buffer.name);this.onended?.()}}),
  createGain:()=>({gain:{value:0,setTargetAtTime(){},cancelScheduledValues(){}},connect(){},disconnect(){}})};
 a.output={};
 for(const name of ['boss','laser','windup'])a.buffers.set(name,{name});
 a.play('windup');a.setMutedSounds(['windup','laser']);
 assert.deepEqual(stopped,['windup']);
 a.context.currentTime=2;
 a.play('windup');a.play('laser');a.play('boss');
 assert.deepEqual(started,['windup','boss']);
 a.previewSound('laser',.1,()=>{});a.previewSound('windup',.1,()=>{});a.stopPreview();
 assert.deepEqual(stopped,['windup','laser','windup']);
 a.play('laser');assert.equal(started.length,4);
 a.setMutedSounds([]);a.play('laser');assert.equal(started.length,5);
});
test('projectile sizing uses visible raster height and a solid head, including enemy fire',async()=>{
 const {data,info}=await sharp('public/assets/game/release/v10-munitions.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([info.width,info.height],[512,512]);
 for(const [key,index] of Object.entries(projectileCell)){
  if(key==='laser'||key==='lightning')continue;
  const art=projectileArt[key];
  let first=128,last=0;
  const alpha=(x,y)=>data[((Math.floor(index/4)*128+y)*512+(index%4)*128+x)*4+3];
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   if(alpha(x,y)>=124){first=Math.min(first,y);last=Math.max(last,y);break;}
  }
  assert.equal(last-first+1,art.ink,key);
  assert.ok(art.height>=12&&art.height<=32,key);
  if(key!=='boomerang')assert.ok(alpha(art.head,64)>150,key);
 }
 assert.ok(projectileArt.hostile.height>projectileArt.pea.height);
 assert.ok(projectileArt.melon.height>projectileArt.cabbage.height);
 assert.ok(pickupSize.heal>pickupSize.coin&&pickupSize.coin>pickupSize.sun);
 assert.ok(plantedSize.squash>plantedSize.potato);
});

test('foreground impact marks stay inside the locked damage circle and vanish on impact',async()=>{
 const {enemyTelegraph}=await import('../src/game/telegraphs.ts');
 const {impactRadius}=await import('../src/game/attack-geometry.ts');
 for(const enemy of [{boss:true},{boss:false,elite:'guard'}]){
  const arcs=[],widths=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},arc(...args){arcs.push(args)},stroke(){widths.push(this.lineWidth)}};
  const e={...enemy,aimX:140,aimY:170,attack:.5,attackDuration:1.2};
  enemyTelegraph(ctx,e,3,true);
  assert.equal(arcs.length,4);
  for(const [x,y,r,start,end]of arcs){
   assert.deepEqual([x,y],[e.aimX,e.aimY]);
   assert.equal(r+Math.max(...widths)/2,impactRadius(e));
   assert.ok(end-start<.4);
  }
  e.attack=e.boss?.28:.12;
  enemyTelegraph(ctx,e,4,true);
  assert.equal(arcs.length,4);
 }
});
