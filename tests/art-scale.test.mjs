import assert from 'node:assert/strict';import {test} from 'node:test';import sharp from 'sharp';
import {terrainPatch,enemyArt,enemyFrameSize,heroFrameSize} from '../src/game/art-scale.ts';
async function visible(id){const {data,info}=await sharp('public/assets/game/animations/'+id+'-idle.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});let first=info.height,last=-1;for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>50){first=Math.min(first,y);last=y;break}return (last-first+1)/info.height;}
test('all idle silhouettes match the chosen world heights without counting alpha padding',async()=>{for(const [id,size] of Object.entries(heroFrameSize)){assert.ok(Math.abs(size*await visible(id)-78)<3,id)}for(const [id,[target]]of Object.entries(enemyArt)){assert.ok(Math.abs(enemyFrameSize(id)*await visible(id==='door'?'zombie':id)-target)<2,id)}});
test('roof shingles remain smaller than feet-to-head height, elites remain larger than adults',()=>{const [w,h]=terrainPatch[2];assert.ok(w/8<78*.4&&h/10<78*.25);assert.ok(enemyFrameSize('zombie',true)>1.3*enemyFrameSize('zombie'));});

test('painted props have transparent gutters and grounded feet in every runtime cell',async()=>{
 const {data,info}=await sharp('public/assets/game/release/orchard-props.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([info.width,info.height],[512,512]);
 for(let i=0;i<16;i++){
  let foot=-1;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const a=data[((Math.floor(i/4)*128+y)*512+(i%4)*128+x)*4+3];
   if(a<48)continue;
   assert.ok(x>3&&x<124&&y>=4,'atlas bleed at '+i);
   foot=y;
  }
  assert.ok(foot>=114&&foot<=115,'base anchor at '+i);
 }
});
