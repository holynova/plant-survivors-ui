import {audioWeights,audioBytes} from './audio-manifest.ts';
import type {CombatEvent,Run} from './simulation';

export const score = {
 camp:'营地 · 温室早茶', garden:'后院 · 豌豆快步', pool:'泳池 · 月光水纹',
 roof:'屋顶 · 追风舞曲', elite:'精英 · 林间伏击', boss:'首领 · 巨兽进行曲',
};
export type MusicTheme=keyof typeof score;

export function battleTheme(s:Pick<Run,'stage'|'enemies'>):MusicTheme{
 if(s.enemies.some(e=>e.boss))return 'boss';
 if(s.enemies.some(e=>e.elite))return 'elite';
 return s.stage===1?'pool':s.stage===2?'roof':'garden';
}

const warnings=new Set(['hurt','boss','elite','rage','chargeWarning','windup','summon','enemyShot','swipe','slam']);
const milestones=new Set(['level','evolution','victory','heal','treasure']);
const varied=new Set(['pea','ice','boomerang','kernel','cabbage','hit','armor','death','step','pickup','coin','swipe','splash']);
const spacing:Record<string,number>={
 step:.25,hit:.09,armor:.13,death:.15,pickup:.105,coin:.14,gem:.18,arc:.18,swipe:.23,
 windup:.36,enemyShot:.32,chargeWarning:.36,summon:.48,rage:.55,slam:.32,burst:.19,click:.055,
};
function priority(name:string){
 if(name==='defeat')return 5;
 if(name==='hurt')return 4;
 if(name==='boss'||name==='chargeWarning'||name==='windup')return 3;
 if(warnings.has(name)||milestones.has(name))return 2;
 return name==='click'||name==='upgrade'||name==='shuffle'?1:0;
}

// The impact happens after launch for traps, returning blades and thrown crops.
export function eventCue(e:CombatEvent):string|undefined{
 switch(e.type){
  case 'shoot':return e.kind;
  case 'pickup':return e.kind==='coin'||e.kind==='gem'?e.kind:e.kind==='heal'?undefined:'pickup';
  case 'heal':return e.value>0?'heal':undefined;
  case 'hit':return e.impact==='burn'||e.value<1?undefined:e.impact==='armor'?'armor':'hit';
  case 'reaction':return e.kind==='arc'?'chain':e.kind;
  case 'boss':return e.kind==='elite'||e.kind==='rage'?e.kind:'boss';
  case 'treasure':return e.kind==='boss'?'victory':'treasure';
  case 'burst':
   if(e.kind==='bonk')return; // Its launch already contains the punch.
   if(e.kind==='dirt'||e.kind==='squash')return 'smash';
   return ['cherry','potato','coconut'].includes(e.kind)?'burst':'splash';
  case 'pulse':return e.kind==='lightning'?'pulse':undefined;
  default:return e.type;
 }
}

type Voice={name:string;gain:GainNode;volume:number;priority:number;warning:boolean};
export class GameAudio {
 private context:AudioContext|null=null;
 private output:DynamicsCompressorNode|null=null;
 private captureNode:MediaStreamAudioDestinationNode|null=null;
 private buffers=new Map<string,AudioBuffer>();
 private loading:Promise<void>|null=null;
 private progress?: (done:number,total:number)=>void;
 get running(){return this.context?.state==='running';}
 private music:AudioBufferSourceNode|null=null;
 private musicGain:GainNode|null=null;
 private musicOffset=0;
 private musicTrack='garden-loop';
 private musicStartedAt=0;
 private savedTrack:{track:string;offset:number}|null=null;
 private last=new Map<string,number>();
 private active=new Map<AudioBufferSourceNode,Voice>();
 private muted=new Set<string>();
 private solo:{source:AudioBufferSourceNode;gain:GainNode}|null=null;
 private lastHit=-10;
 private duckUntil=0;
 private hurtCount=0;
 private variation=0;
 private mix={enabled:true,effects:.7,warnings:.7};
 musicVolume=.7;
 musicEnabled=true;
 ready=false;

 get enabled(){return this.mix.enabled;}
 set enabled(value:boolean){this.mix.enabled=value;this.refreshVoices();}
 get effectsVolume(){return this.mix.effects;}
 set effectsVolume(value:number){this.mix.effects=value;this.refreshVoices();}
 get warningVolume(){return this.mix.warnings;}
 set warningVolume(value:number){this.mix.warnings=value;this.refreshVoices();}

 diagnostics(){return {ready:this.ready,state:this.context?.state,voices:this.active.size,music:!!this.music,
  musicTrack:this.musicTrack,musicOffset:this.musicOffset,musicPosition:this.position(),enabled:this.enabled,
  hurtPlayed:this.hurtCount,loaded:this.buffers.size};}
 capture(){
  if(!this.context||!this.output)return null;
  if(!this.captureNode){
   this.captureNode=this.context.createMediaStreamDestination();
   this.output.connect(this.captureNode);
  }
  return this.captureNode.stream;
 }

 async preload(base:string,onProgress?:(done:number,total:number)=>void){
  if(onProgress)this.progress=onProgress;
  if(this.loading)return this.loading;
  // Decode before the first user gesture. Cap PCM memory independently of device output rate.
  const decoder=new OfflineAudioContext(2,1,32000);
  let done=0;
  onProgress?.(0,audioBytes);
  this.loading=Promise.all(Object.entries(audioWeights).map(async ([file,weight])=>{
   const name=file.slice(0,file.lastIndexOf('.'));
   if(!this.buffers.has(name)){
    const r=await fetch(base+'assets/game/audio/'+file,{signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw new Error('Audio '+file+' '+r.status);
    this.buffers.set(name,await decoder.decodeAudioData(await r.arrayBuffer()));
   }
   done+=weight;
   this.progress?.(done,audioBytes);
  })).then(()=>{this.ready=true;}).catch(error=>{this.loading=null;throw error;});
  return this.loading;
 }
 async unlock(base:string){
  if(!this.context){
   const c=this.context=new AudioContext({latencyHint:'interactive'});
   const bus=this.output=c.createDynamicsCompressor();
   bus.threshold.value=-6;
   bus.knee.value=5;
   bus.ratio.value=12;
   bus.attack.value=.003;
   bus.release.value=.15;
   bus.connect(c.destination);
  }
  if(this.context.state!=='running')await this.context.resume();
  if(!this.ready)await this.preload(base);
 }

 setMutedSounds(ids:string[]){
  this.muted=new Set(ids);
  for(const [source,voice] of this.active)if(this.muted.has(voice.name))source.stop();
 }
 soundProfile(name:string){
  const buffer=this.buffers.get(name);
  if(!buffer)return;
  const samples=buffer.getChannelData(0);
  const peaks=Array.from({length:26},(_,i)=>{
   const end=Math.floor((i+1)*samples.length/26);
   let peak=0;
   for(let n=Math.floor(i*samples.length/26);n<end;n++)peak=Math.max(peak,Math.abs(samples[n]));
   return Math.round(Math.sqrt(peak)*26);
  });
  return {seconds:buffer.duration,peaks};
 }
 // Deliberate solo auditions can play a disabled cue without changing the game mix.
 previewSound(name:string,volume:number,ended:()=>void){
  this.stopPreview();
  const c=this.context,buffer=this.buffers.get(name);
  if(!c||!buffer||!this.output||c.state!=='running')return false;
  const source=c.createBufferSource(),gain=c.createGain();
  this.solo={source,gain};
  source.buffer=buffer;
  gain.gain.value=volume;
  source.connect(gain);gain.connect(this.output);
  source.onended=()=>{
   source.disconnect();gain.disconnect();
   if(this.solo?.source===source){this.solo=null;ended();}
  };
  source.start();
  return true;
 }
 previewVolume(value:number){
  if(this.solo&&this.context)this.solo.gain.gain.setTargetAtTime(value,this.context.currentTime,.012);
 }
 stopPreview(){
  const old=this.solo;
  this.solo=null;
  if(old&&this.context){
   const now=this.context.currentTime;
   old.gain.gain.setTargetAtTime(0,now,.004);
   old.source.stop(now+.02);
  }
 }
 private reserve(rank:number){
  if(this.active.size<(rank?14:11))return true;
  if(!rank)return false;
  let candidate:AudioBufferSourceNode|undefined,lowest=rank;
  for(const [source,voice] of this.active){
   if(voice.priority<lowest){candidate=source;lowest=voice.priority;}
  }
  if(!candidate)return false;
  const voice=this.active.get(candidate)!;
  this.active.delete(candidate);
  candidate.stop();
  candidate.disconnect();
  voice.gain.disconnect();
  return true;
 }
 private setGain(voice:Voice,now:number){
  const volume=this.enabled?voice.volume*(voice.warning?this.warningVolume:this.effectsVolume):0;
  const gain=voice.gain.gain;
  gain.cancelScheduledValues(now);
  const duck=voice.priority<2&&now<this.duckUntil;
  gain.setTargetAtTime(duck?volume*.25:volume,now,.005);
  if(duck)gain.setTargetAtTime(volume,this.duckUntil,.06);
 }
 private refreshVoices(){
  if(!this.context)return;
  for(const voice of this.active.values())this.setGain(voice,this.context.currentTime);
 }
 syncHit(hitAt:number){this.lastHit=hitAt;}
 playerHurt(hitAt:number){
  if(hitAt===this.lastHit)return;
  this.lastHit=hitAt;
  if(hitAt>=0)this.play('hurt',.77);
 }
 play(name:string,volume=.35){
  const c=this.context,buffer=this.buffers.get(name),warning=warnings.has(name);
  if(this.muted.has(name)||!this.enabled||!c||c.state!=='running'||!buffer||!(warning?this.warningVolume:this.effectsVolume))return;
  const now=c.currentTime,rank=priority(name);
  if(now-(this.last.get(name)??-10)<(spacing[name]??.09)||!this.reserve(rank))return;
  this.last.set(name,now);
  if(name==='hurt'||name==='chargeWarning'||name==='victory'){
   if(name==='hurt')this.hurtCount++;
   this.duckUntil=Math.max(this.duckUntil,now+(name==='victory'?.6:.26));
   this.refreshVoices();
   this.updateMusicVolume();
  }
  const source=c.createBufferSource(),gain=c.createGain();
  source.buffer=buffer;
  if(varied.has(name)&&source.playbackRate){
   // Cosmetic variation must never advance the simulation's seeded RNG.
   source.playbackRate.value=[1,1.035,.971,1.014,.958][this.variation++%5];
  }
  const voice={name,gain,priority:rank,volume,warning};
  gain.gain.value=volume*(warning?this.warningVolume:this.effectsVolume)*(rank<2&&now<this.duckUntil?.25:1);
  if(rank<2&&now<this.duckUntil)this.setGain(voice,now);
  source.connect(gain);
  gain.connect(this.output??c.destination);
  this.active.set(source,voice);
  source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();};
  source.start();
 }
 events(events:CombatEvent[]){
  const evolving=events.some(e=>e.type==='evolution');
  for(const e of events){
   if(e.type==='hurt'){this.playerHurt(e.time);continue;}
   if(evolving&&e.type==='upgrade')continue;
   const name=eventCue(e);
   if(!name)continue;
   const level=e.type==='shoot'?.25:name==='hit'?.17:name==='death'?.18:name==='pickup'?.2:
    name==='swipe'?.24:warnings.has(name)?.46:milestones.has(name)||name==='defeat'?.52:.29;
   this.play(name,level);
  }
 }

 private position(){
  if(!this.music)return this.musicOffset;
  return (this.musicOffset+this.context!.currentTime-this.musicStartedAt)%this.music.buffer!.duration;
 }
 private updateMusicVolume(){
  if(!this.musicGain||!this.context)return;
  const now=this.context.currentTime,g=this.musicGain.gain,target=this.musicVolume*.43;
  g.cancelScheduledValues?.(now);
  if(now<this.duckUntil){
   g.setTargetAtTime(target*.42,now,.02);
   g.setTargetAtTime(target,this.duckUntil,.12);
  }else g.setTargetAtTime(target,now,.09);
 }
 private stopMusic(fade:number){
  const old=this.music,gain=this.musicGain;
  if(!old||!gain)return;
  const now=this.context!.currentTime;
  this.musicOffset=this.position();
  gain.gain.cancelScheduledValues?.(now);
  gain.gain.setTargetAtTime(0,now,fade/5);
  old.onended=()=>{old.disconnect();gain.disconnect();};
  old.stop(now+fade);
  this.music=null;
  this.musicGain=null;
 }
 setMusic(active:boolean,theme:MusicTheme='garden',preview=false){
  const c=this.context;
  if(!c)return;
  const track=theme+'-loop',playing=active&&this.musicEnabled;
  if(preview&&!this.savedTrack){
   this.stopMusic(.12);
   this.savedTrack={track:this.musicTrack,offset:this.musicOffset};
   this.musicOffset=0;
  }else if(!preview&&this.savedTrack){
   this.stopMusic(.12);
   this.musicTrack=this.savedTrack.track;
   this.musicOffset=this.savedTrack.offset;
   this.savedTrack=null;
  }
  if(!playing){this.stopMusic(.05);return;}
  const buffer=this.buffers.get(track);
  if(!buffer)return;
  if(this.music&&this.musicTrack===track){this.updateMusicVolume();return;}
  const previous=this.music?.buffer;
  this.stopMusic(.32);
  if(track!==this.musicTrack){
   this.musicOffset=previous&&!preview?this.musicOffset/previous.duration*buffer.duration:0;
   this.musicTrack=track;
  }
  const source=this.music=c.createBufferSource(),gain=this.musicGain=c.createGain();
  source.buffer=buffer;
  source.loop=true;
  gain.gain.value=0;
  source.connect(gain);
  gain.connect(this.output??c.destination);
  this.updateMusicVolume();
  this.musicStartedAt=c.currentTime;
  source.start(0,this.musicOffset);
 }
 dispose(){
  this.stopPreview();
  this.stopMusic(.01);
  for(const [source,voice] of this.active){source.stop();source.disconnect();voice.gain.disconnect();}
  this.active.clear();
  this.captureNode?.stream.getTracks().forEach(track=>track.stop());
  this.captureNode=null;
  this.output=null;
  void this.context?.close();
  this.context=null;
 }
}
