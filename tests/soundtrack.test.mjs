import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {GameAudio,battleTheme,eventCue,score} from '../src/game/audio.ts';
import {audioWeights,audioBytes} from '../src/game/audio-manifest.ts';
import {activePlants} from '../src/game/plants.ts';
import {parsePreferences} from '../src/game/runtime.ts';
import {createRun,spawnEnemy,hitEnemy} from '../src/game/simulation.ts';

const at=(type,kind='',value=1)=>({id:1,time:1,type,kind,value,x:0,y:0});

test('every shipped recording is in the real byte budget and every plant has a distinct launch',async()=>{
 const root=new URL('../public/assets/game/audio/',import.meta.url);
 const names=(await readdir(root)).filter(x=>!x.startsWith('.')).sort();
 assert.deepEqual(names,Object.keys(audioWeights).sort());
 let total=0;
 const recordings=new Set();
 for(const name of names){
  const bytes=await readFile(new URL(name,root));
  assert.equal(bytes.length,audioWeights[name],name);
  total+=bytes.length;
  if(name.endsWith('.wav')){
   assert.equal(bytes.toString('ascii',0,4),'RIFF');
   assert.equal(bytes.readUInt16LE(22),1);
   assert.equal(bytes.readUInt32LE(24),24000);
   const samples=new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2);
   assert.ok(samples.some(v=>Math.abs(v)>2000),name);
   assert.ok(samples.every(v=>Math.abs(v)<32767),name);
   recordings.add(bytes.subarray(44).toString('base64'));
  }
 }
 assert.equal(audioBytes,total);
 assert.equal(recordings.size,names.filter(x=>x.endsWith('.wav')).length);
 assert.deepEqual(names.filter(n=>n.endsWith('.mp3')),Object.keys(score).map(id=>id+'-loop.mp3').sort());
 for(const id of activePlants)assert.ok(names.includes(eventCue(at('shoot',id))+'.wav'),id);
});

test('maps are distinct and a boss takes priority over an elite',()=>{
 const run=createRun();
 for(const [i,theme] of ['garden','pool','roof'].entries()){
  run.stage=i;
  assert.equal(battleTheme(run),theme);
 }
 spawnEnemy(run,'cone',0,0,100,0,{elite:'runner'});
 assert.equal(battleTheme(run),'elite');
 spawnEnemy(run,'boss-trim',0,0,100,0,{boss:true});
 assert.equal(battleTheme(run),'boss');
});

test('the new score is the default and remembers mute and a deliberate manual player choice',()=>{
 assert.equal(parsePreferences({}).original,false);
 assert.equal(parsePreferences({original:true,music:false}).music,false);
 assert.equal(parsePreferences({original:true}).original,false);
 assert.equal(parsePreferences({...parsePreferences({}),original:true}).original,true);
});

test('impact sound follows shield absorption, armor bypass and burning damage',()=>{
 const run=createRun(),door=spawnEnemy(run,'door',0,0,500,0);
 hitEnemy(run,door,10,'pea');
 hitEnemy(run,door,10,'laser');
 hitEnemy(run,door,10,'torchwood',true);
 hitEnemy(run,door,90,'ice');
 hitEnemy(run,door,10,'ice');
 assert.deepEqual(run.events.filter(e=>e.type==='hit').map(eventCue),['armor','hit',undefined,'armor','hit']);
});

test('element reactions, timed traps, drops and danger cues use matching recorded clips',()=>{
 for(const [type,kind,clip] of [
  ['burst','squash','smash'],['burst','cherry','burst'],['burst','potato','burst'],['burst','melon','splash'],
  ['pickup','sun','pickup'],['pickup','coin','coin'],['pickup','gem','gem'],['treasure','boss','victory'],
  ['boss','elite','elite'],['boss','boss-trim','boss'],['boss','rage','rage'],['pulse','lightning','pulse'],
  ['reaction','arc','chain'],['reaction','steam','steam'],['reaction','shatter','shatter'],
  ...['bite','return','arc','heal','chargeWarning','windup','swipe','slam','enemyShot','summon','hurt','defeat','evolution','level'].map(k=>[k,'',k]),
 ]){
  assert.equal(eventCue(at(type,kind)),clip);
  assert.ok(audioWeights[clip+'.wav'],clip);
 }
 assert.equal(eventCue(at('pickup','heal')),undefined);
});

function player(){
 const starts=[],a=new GameAudio();
 const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(){}});
 const ctx={state:'running',currentTime:0,destination:{},createGain:()=>({gain:param(),connect(){},disconnect(){}}),
  createBufferSource:()=>({playbackRate:param(),connect(){},disconnect(){},start(at,offset){starts.push([this.buffer.name,offset]);},stop(){this.onended?.();}})};
 a.context=ctx;
 for(const file of Object.keys(audioWeights)){
  const name=file.split('.')[0];
  a.buffers.set(name,{name,duration:40});
 }
 return {a,ctx,starts};
}

test('danger and effects sliders are independent and the same damage cannot play twice',()=>{
 const {a,ctx,starts}=player();
 a.effectsVolume=0;
 a.events([at('level'),at('shoot','ice'),at('windup')]);
 a.playerHurt(1);
 ctx.currentTime+=.5;
 a.events([at('hurt')]);
 a.warningVolume=0;a.effectsVolume=1;
 a.events([at('boss'),at('evolution'),at('upgrade'),at('pickup','gem')]);
 assert.deepEqual(starts.map(x=>x[0]),['windup','hurt','evolution','gem']);
});

test('audition does not change the paused battle playhead or start a second song on resume',()=>{
 const {a,ctx,starts}=player();
 a.setMusic(true,'roof');
 ctx.currentTime=9.5;
 a.setMusic(false);
 a.setMusic(true,'elite',true);
 ctx.currentTime=12;
 a.setMusic(true,'boss',true);
 ctx.currentTime=20;
 a.setMusic(false,'roof');
 assert.equal(a.diagnostics().music,false);
 a.setMusic(true,'roof');a.setMusic(true,'roof');
 assert.deepEqual(starts,[['roof-loop',0],['elite-loop',0],['boss-loop',0],['roof-loop',9.5]]);
});
