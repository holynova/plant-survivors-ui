import {reactionBuild,reactions,reactionDescription} from './game/reactions';
import {DEPARTURE_KEY,readDeparture,changeStarter,departurePool,type Departure} from './game/departure';
import {BattleHud} from './BattleHud';
import {RunPause} from './RunPause';
import {bossIds} from './game/bosses';
import {awakeningText} from './game/awakening';
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
import {SimulationClock,parsePreferences,encodeCheckpoint,decodeCheckpoint,CHECKPOINT_KEY,PREFERENCES_KEY} from './game/runtime';
import {versionLabel} from './game/version';
import {createRun,step,select,replacePassive,reroll,hasAlternatives,names,descriptions,clock,cooldownState,resizeArena,type Run} from './game/simulation';
import './prototype.css';
import './forge.css';
import './combat-ui.css';
import './forge-art.css';
import {DoubleArrowRightIcon, MixerHorizontalIcon, PlayIcon, ReloadIcon, SpeakerLoudIcon} from '@radix-ui/react-icons';
import {Camp, ExpeditionMap, Gold, HeroSelect, PlantLoadout, Sign, Tutorial, stages} from './ForgeUI';
import {renderBattle} from './game/renderer';
import {GameAudio,battleTheme,type MusicTheme} from './game/audio';
import {heroes} from './game/catalog';
import {FieldGuide} from './FieldGuide';
import {GameScroll} from './GameScroll';
import {GardenShop} from './GardenShop';
import {parseSave,bankLoot,recordMilestone,settleRun,purchase,cost} from './game/progression';
import {activePlants,plants} from './game/plants';
import {evolutionRecipe,recipeText,suggestUpgrade,upgradePreview} from './game/evolutions';
import {stageStories,tutorialText} from './game/expedition';
import {newEnemyIds} from './game/enemies';
import {audioBytes} from './game/audio-manifest';
import {preloadImages,imageCount} from './game/loading';
import {beginTouch,moveTouch,type TouchStick} from './game/touch';
import {OriginalMusic} from './OriginalMusic';
import {SoundReview} from './SoundReview';
import {MUTED_SOUNDS_KEY,parseMutedSounds} from './game/sound-library';
const base=window.location.pathname.startsWith('/plant-survivors-ui/')?'/plant-survivors-ui/':'/';
const asset=(id:string)=>`${base}assets/game/release/${id==='bag'?'bag-v2':id}.webp`;
function Art({id,className='',alt=''}:{id:string,className?:string,alt?:string}){if(id==='door')return <span className={`door-art ${className}`}><Art id="zombie"/><span>▥</span></span>;return <img className={`art ${className}`} src={['dave','flora','rusty','zombie','cone','bucket',...bossIds,...newEnemyIds].includes(id)?`${base}assets/game/animations/${id}-idle.webp`:asset(id)} alt={alt} draggable={false}/>}
function loadSave(){try{const tx=JSON.parse(localStorage.getItem('garden-transaction-v1')||'null');const save=parseSave(tx?.save||JSON.parse(localStorage.getItem('garden-save-v2')||localStorage.getItem('garden-save-v1')||'{}'));
 const prior=readCheckpoint();
 return prior?recordMilestone(save,prior):save;}catch{return parseSave({})}}
function readCheckpoint(){try{const tx=JSON.parse(localStorage.getItem('garden-transaction-v1')||'null');return decodeCheckpoint(tx?tx.checkpoint:localStorage.getItem(CHECKPOINT_KEY))}catch{return null}}
function stored(key:string){try{return localStorage.getItem(key)}catch{return null}}
function loadPreferences(){try{return parsePreferences(JSON.parse(stored(PREFERENCES_KEY)||'{}'),matchMedia('(prefers-reduced-motion: reduce)').matches)}catch{return parsePreferences({})}}
export default function Prototype(){
 const [unlock,setUnlock]=useState<{id:string;origin?:Departure}|null>(null);
 const [preferences,setPreferences]=useState(loadPreferences),[resume,setResume]=useState(readCheckpoint);
 const checkpointAt=useRef(-10),lastBoss=useRef(0),lastElite=useRef(0);
 const [audition,setAudition]=useState<MusicTheme|null>(null);
 const [reviewOpen,setReviewOpen]=useState(()=>new URLSearchParams(location.search).get('sounds')==='1');
 const [mutedSounds,setMutedSounds]=useState(()=>parseMutedSounds(stored(MUTED_SOUNDS_KEY)));
 const [audioLive,setAudioLive]=useState(false);
 const [visible,setVisible]=useState(!document.hidden);
 const [page,setPage]=useState(()=>new URLSearchParams(location.search).get('plants')==='1'?'prepare':'lobby'),[save,setSave]=useState(loadSave),[storageError,setStorageError]=useState(false),[revision,render]=useState(0),[sound,setSound]=useState(preferences.sound),[music,setMusic]=useState(preferences.music),[reduced,setReduced]=useState(preferences.reduced),[audioError,setAudioError]=useState(false),[ready,setReady]=useState(false),[assetError,setAssetError]=useState(false),[loading,setLoading]=useState({done:0,total:imageCount+audioBytes,label:'准备花园'}),[loadAttempt,setLoadAttempt]=useState(0),[touch,setTouch]=useState<TouchStick|null>(null),[musicPanel,setMusicPanel]=useState(false),[originalMusic,setOriginalMusic]=useState(preferences.original);
 useEffect(()=>{try{localStorage.setItem(PREFERENCES_KEY,JSON.stringify({...preferences,sound,music,reduced,original:originalMusic}))}catch{setStorageError(true)}},[preferences,sound,music,reduced,originalMusic]);
 const [plan,setPlan]=useState(()=>readDeparture(stored(DEPARTURE_KEY),save,preferences.pool));
 const [returnPage,setReturnPage]=useState('lobby');
 const [confirmNew,setConfirmNew]=useState(false);
 useEffect(()=>{
  const url=new URL(location.href);
  if(url.searchParams.get('plants')==='1'){
   url.searchParams.delete('plants');
   history.replaceState(history.state,'',url);
  }
 },[]);
 const activeResume=resume&&!save.settled.includes(resume.runId)?resume:null;
 useEffect(()=>{try{localStorage.setItem(DEPARTURE_KEY,JSON.stringify(plan))}catch{setStorageError(true)}},[plan]);
 function chooseRoute(screen:'map'|'heroes'){setReturnPage(page);setPage(screen)}
 const routeProps={Art,plan,onMap:()=>chooseRoute('map'),onHero:()=>chooseRoute('heroes')};
 function requestStart(){if(activeResume)setConfirmNew(true);else start()}
 const runtimeMetrics=useRef({frames:0,steps:0,overloadSeconds:0});
 const benchmarking=useRef(false);
 const touchRef=useRef<TouchStick|null>(null);
 const run=useRef<Run>(createRun()),canvas=useRef<HTMLCanvasElement>(null),images=useRef<Record<string,HTMLImageElement>>({}),input=useRef({x:0,y:0}),keys=useRef(new Set<string>()),settled=useRef(false),audio=useRef(new GameAudio()),lastEvent=useRef(0),ending=useRef(0);const s=run.current;const saveRef=useRef(save);void revision;
 const choosingReward=s.rewards.claim==='choosing';
 const suggestion=s.status==='upgrade'?suggestUpgrade(s):null;
 const canRefresh=s.status==='upgrade'&&hasAlternatives(s);
 useEffect(()=>{if(!import.meta.env.DEV)return;const api={benchmark:async(name:'normal'|'ceiling'|'extreme')=>{benchmarking.current=true;const {benchmark}=await import('./qa/stress');return benchmark(canvas.current!,images.current,name,state=>{run.current=state;render(n=>n+1)})},stopBenchmark:()=>{benchmarking.current=false},timing:()=>({...runtimeMetrics.current}),audio:()=>audio.current.diagnostics(),captureAudio:()=>audio.current.capture(),snapshot:()=>structuredClone(run.current),fixture:(patch:Partial<Run>)=>{Object.assign(run.current,patch);render(n=>n+1)}};Object.assign(window,{__gardenQA:api});return()=>{delete (window as unknown as Record<string,unknown>).__gardenQA}},[]);
 function persist(next:typeof save,active:Run|null=['battle','build','abandon'].includes(page)?run.current:readCheckpoint()){saveRef.current=next;setSave(next);try{localStorage.setItem('garden-transaction-v1',JSON.stringify({save:next,checkpoint:active&&['playing','paused','upgrade'].includes(active.status)?encodeCheckpoint(active):null}));localStorage.setItem('garden-save-v2',JSON.stringify(next));}catch{setStorageError(true);}}
 function checkpoint(){const state=run.current;if(!['playing','paused','upgrade'].includes(state.status))return;try{localStorage.setItem('garden-transaction-v1',JSON.stringify({save:saveRef.current,checkpoint:encodeCheckpoint(state)}));checkpointAt.current=state.time;}catch{setStorageError(true)}}
 function finish(state:Run){
  if(settled.current)return;
  settled.current=true;
  persist(settleRun(saveRef.current,state),null);
  try{localStorage.removeItem(CHECKPOINT_KEY)}catch{setStorageError(true)}
  setResume(null);
 }
 function retreat(){
  const state=run.current;
  state.status='retreated';
  finish(state);
  reset();setPage('result');
 }
 function playEvents(state:Run){
  if(state.eventId<=lastEvent.current)return;
  let first=state.events.length;
  while(first>0&&state.events[first-1].id>lastEvent.current)first--;
  audio.current.events(state.events.slice(first));
  lastEvent.current=state.eventId;
 }
 function continueRun(){if(!resume||saveRef.current.settled.includes(resume.runId))return;reset();run.current=resume;lastBoss.current=resume.bossKills;lastElite.current=resume.eliteKills;audio.current.syncHit(resume.hitAt);const bank=saveRef.current.bank;if(bank.id===resume.runId){resume.coins=Math.max(resume.coins,bank.coins);resume.gems=Math.max(resume.gems,bank.gems)}setPlan(readDeparture(JSON.stringify({starter:resume.starter,stage:resume.stage,hero:resume.hero,reserves:resume.allowedPlants}),saveRef.current,[]));settled.current=false;lastEvent.current=resume.eventId;ending.current=0;setPage('battle')}
 function start(){
  if(activeResume)persist(settleRun(saveRef.current,activeResume),null);
  reset();keys.current.clear();setConfirmNew(false);setResume(null);
  run.current=createRun(plan.starter,plan.stage,Date.now()>>>0,plan.hero,{
   unlockedPlants:departurePool(plan,saveRef.current.plants),
   upgrades:saveRef.current.upgrades,runId:crypto.randomUUID()
  });
  settled.current=false;lastBoss.current=0;lastElite.current=0;lastEvent.current=0;ending.current=0;input.current={x:0,y:0};
  checkpointAt.current=-10;checkpoint();setPage('battle');
 }
 function pause(){if(page!=='battle')return;reset();if(run.current.status==='playing'&&!run.current.evolutionNotice){run.current.status='paused';input.current={x:0,y:0};keys.current.clear();checkpoint();render(n=>n+1);}}
 function updateMuted(ids:string[]){
  setMutedSounds(ids);
  try{localStorage.setItem(MUTED_SOUNDS_KEY,JSON.stringify(ids))}catch{setStorageError(true)}
 }
 function closeReview(){
  setReviewOpen(false);
  const link=new URL(location.href);
  if(link.searchParams.has('sounds')){
   link.searchParams.delete('sounds');history.replaceState(history.state,'',link);
  }
 }
 useEffect(()=>{
  const sync=(e:StorageEvent)=>{if(e.key===MUTED_SOUNDS_KEY)setMutedSounds(parseMutedSounds(e.newValue))};
  window.addEventListener('storage',sync);
  return ()=>window.removeEventListener('storage',sync);
 },[]);
 useEffect(()=>audio.current.setMutedSounds(mutedSounds),[mutedSounds]);
 const enableAudio=()=>{
  const a=audio.current;
  if(!ready||a.running)return;
  void a.unlock(base).then(()=>{setAudioLive(true);setAudioError(false)}).catch(()=>setAudioError(true));
 };
 const theme=page==='battle'?battleTheme(s):'camp';
 const musicActive=page==='battle'?s.status==='playing'&&!s.evolutionNotice:!['result','build','abandon'].includes(page);
 useEffect(()=>{
  const a=audio.current;
  a.enabled=sound&&visible&&!reviewOpen;
  a.effectsVolume=preferences.effectsVolume;
  a.warningVolume=preferences.warningVolume;
  a.musicVolume=preferences.musicVolume;
  a.musicEnabled=music&&!originalMusic&&!reviewOpen;
  a.setMusic(audioLive&&visible&&(musicActive||!!audition),audition??theme,!!audition);
 },[audioLive,visible,reviewOpen,musicActive,theme,audition,sound,music,originalMusic,preferences]);
 useEffect(()=>()=>audio.current.dispose(),[]);
 useEffect(()=>{let active=true;setAssetError(false);let imageDone=0,audioDone=0;const update=(label:string)=>{if(active)setLoading({done:imageDone+audioDone,total:imageCount+audioBytes,label});};Promise.all([preloadImages(base,p=>{imageDone=p.done;update(p.label)}).then(result=>{images.current=result}),audio.current.preload(base,(done)=>{audioDone=done;update('加载音乐与战斗音效')}).catch(()=>{audioDone=audioBytes;if(active)setAudioError(true);update('音效暂不可用，可静音开始')})]).then(()=>{if(active)setReady(true)}).catch(()=>{if(active)setAssetError(true)});return()=>{active=false}},[loadAttempt]);
 useEffect(()=>{const down=(e:KeyboardEvent)=>{
  if(e.key==='Escape'&&!e.repeat){
   if(reviewOpen)return;
   if(musicPanel){setAudition(null);setMusicPanel(false);return}
   if(unlock){setUnlock(null);return}
   if(confirmNew){setConfirmNew(false);return}
   if(page!=='battle'){
    (document.querySelector<HTMLButtonElement>('.reserve-hint button')??document.querySelector<HTMLButtonElement>('.page .back'))?.click();
    return;
   }
   if(run.current.status==='paused'){run.current.status='playing';render(n=>n+1);return}
  }
  if(page!=='battle'||run.current.status!=='playing'||run.current.evolutionNotice)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D'].includes(e.key)){e.preventDefault();keys.current.add(e.key.toLowerCase())}if(e.key==='Escape'&&!e.repeat)pause()};const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase());const blur=()=>{keys.current.clear();input.current={x:0,y:0};pause()};const hidden=()=>{setVisible(!document.hidden);if(document.hidden)blur()};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',hidden);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hidden)}},[page,reviewOpen,musicPanel,unlock,confirmNew]);
 useEffect(()=>{if(page!=='battle'||!ready)return;let raf=0,last=0,ui=0;const timer=new SimulationClock();let previous={x:run.current.x,y:run.current.y,cameraX:run.current.cameraX,cameraY:run.current.cameraY};
 const paint=()=>{const ctx=canvas.current?.getContext('2d'),state=run.current;const view=state.status==='playing'&&!state.evolutionNotice?{...state,x:previous.x+(state.x-previous.x)*timer.alpha,y:previous.y+(state.y-previous.y)*timer.alpha,cameraX:previous.cameraX+(state.cameraX-previous.cameraX)*timer.alpha,cameraY:previous.cameraY+(state.cameraY-previous.cameraY)*timer.alpha}:state;if(ctx)renderBattle(ctx,view,images.current,ending.current,reduced)};
 if(!benchmarking.current&&(run.current.status==='paused'||run.current.status==='upgrade'||run.current.evolutionNotice)){keys.current.clear();reset();paint();checkpoint();return;}
 const draw=(now:number)=>{if(benchmarking.current){last=now;raf=requestAnimationFrame(draw);return;}const state=run.current,dt=last?Math.max(0,(now-last)/1000):0;last=now;const k=keys.current;
 const steps=timer.advance(dt,h=>{previous={x:state.x,y:state.y,cameraX:state.cameraX,cameraY:state.cameraY};step(state,h,{x:input.current.x+(k.has('d')||k.has('arrowright')?1:0)-(k.has('a')||k.has('arrowleft')?1:0),y:input.current.y+(k.has('s')||k.has('arrowdown')?1:0)-(k.has('w')||k.has('arrowup')?1:0)});return state.status==='playing'&&!state.evolutionNotice});if(import.meta.env.DEV){runtimeMetrics.current.frames++;runtimeMetrics.current.steps+=steps;runtimeMetrics.current.overloadSeconds+=timer.overloadSeconds;timer.overloadSeconds=0;}
 audio.current.playerHurt(state.hitAt);
 playEvents(state);
 if(state.moving&&state.status==='playing'&&!state.evolutionNotice)audio.current.play('step',.06);
 const bank=saveRef.current.bank;
 const newBoss=state.bossKills>lastBoss.current;
 const newElite=state.eliteKills>lastElite.current;
 const terminal=['won','lost'].includes(state.status);
 if(terminal)finish(state);
 else if(newBoss||((state.coins||state.gems)&&(bank.id!==state.runId||bank.coins!==state.coins||bank.gems!==state.gems))){
  const banked=bankLoot(saveRef.current,state);
  persist(newBoss?recordMilestone(banked,state):banked,state);
 }else if(newElite||state.status==='upgrade'||state.evolutionNotice)checkpoint();
 lastBoss.current=state.bossKills;lastElite.current=state.eliteKills;
 if(state.time-checkpointAt.current>=2)checkpoint();if(terminal)ending.current+=Math.min(dt,.1);paint();
 if(terminal&&ending.current>.95){reset();setPage('result');return;}
 if(now-ui>80||state.status!=='playing'||state.evolutionNotice){render(n=>n+1);ui=now;}if(state.status==='upgrade'||state.status==='paused'||state.evolutionNotice)return;raf=requestAnimationFrame(draw)};raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf)},[page,ready,reduced,s.status,s.evolutionNotice]);
 useEffect(()=>{const onExit=()=>{if(page==='battle'||page==='build')checkpoint()};window.addEventListener('pagehide',onExit);return()=>window.removeEventListener('pagehide',onExit)},[page]);
 useEffect(()=>{if(page!=='battle'||!canvas.current)return;const element=canvas.current;let landscape:boolean|undefined;
  const fit=()=>{const rect=element.getBoundingClientRect();if(!rect.width||!rect.height)return;const ratio=rect.width/rect.height,isLandscape=ratio>1;
   if(landscape!==undefined&&landscape!==isLandscape)pause();landscape=isLandscape;
   resizeArena(run.current,ratio>1?390*ratio:390,ratio>1?390:390/ratio);
   const dpr=Math.min(window.devicePixelRatio||1,2);const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);if(element.width!==w||element.height!==h){element.width=w;element.height=h;const ctx=element.getContext('2d');if(ctx)renderBattle(ctx,run.current,images.current,ending.current,reduced);}
  };const observer=new ResizeObserver(fit);observer.observe(element);fit();return()=>observer.disconnect();
 },[page]);
 function drag(e:PointerEvent<HTMLDivElement>){
  if(s.status!=='playing'||s.evolutionNotice||(e.target as Element).closest('button,a,input,select,summary,.modal-shade'))return;
  if(e.type==='pointerdown'){if(touchRef.current)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);touchRef.current=beginTouch(e.pointerId,e.clientX,e.clientY);setTouch(touchRef.current);return;}
  if(touchRef.current?.id!==e.pointerId)return;const next=moveTouch(touchRef.current,e.clientX,e.clientY);touchRef.current=next;input.current={x:next.x,y:next.y};setTouch(next);
 }
 const reset=(e?:PointerEvent<HTMLDivElement>)=>{if(e&&touchRef.current&&e.pointerId!==touchRef.current.id)return;input.current={x:0,y:0};touchRef.current=null;setTouch(null);};
 const restoreDefaults=()=>{
  const defaults=parsePreferences({},matchMedia('(prefers-reduced-motion: reduce)').matches);
  setPreferences(p=>({...p,effectsVolume:defaults.effectsVolume,musicVolume:defaults.musicVolume,warningVolume:defaults.warningVolume}));
  setReduced(defaults.reduced);
  setSound(defaults.sound);
  setMusic(defaults.music);
  setOriginalMusic(defaults.original);
  updateMuted([]);
 };
 const volumeControl=(key:'effectsVolume'|'musicVolume'|'warningVolume',label:string)=><label className="forge-volume" key={key}>
  <span><SpeakerLoudIcon/>{label}</span>
  <input style={{'--volume':`${preferences[key]*100}%`} as CSSProperties} aria-label={label} type="range" min="0" max="1" step="0.05" value={preferences[key]} onChange={event=>setPreferences(p=>({...p,[key]:Number(event.target.value)}))}/>
 </label>;
 const settings=<div className="forge-settings">
  <div className="forge-settings-card"><h2>声音与画面</h2>
   {volumeControl('effectsVolume','音效')}
   {volumeControl('musicVolume','音乐')}
   <button className="forge-setting-row" role="switch" aria-checked={reduced} onClick={()=>setReduced(v=>!v)}>减少动态 <span>{reduced?'开启':'关闭'}</span></button>
  </div>

  <details className="forge-audio-options">
   <summary>更多音频设置</summary>
   {volumeControl('warningVolume','危险提示音量')}
   <button className="forge-setting-row" role="switch" aria-checked={sound} onClick={()=>setSound(v=>!v)}>战斗音效 <span>{sound?'开启':'关闭'}</span></button>
   <button className="cream-button forge-music-open" onClick={()=>setReviewOpen(true)}><SpeakerLoudIcon/>音效试听{mutedSounds.length>0&&` · 已关闭 ${mutedSounds.length}`}</button>
   <button className="cream-button forge-music-open" onClick={()=>setMusicPanel(true)}><MixerHorizontalIcon/>背景音乐</button>
  </details>
  <button className="cream-button forge-reset" onClick={restoreDefaults}><ReloadIcon/>恢复默认</button>
 </div>;
 const combos=page==='build'?reactionBuild(s):[];
 const battlePlantEntries=Object.entries(s.plants);
 return <div onPointerDownCapture={enableAudio} onKeyDownCapture={enableAudio} onClickCapture={event=>{
  enableAudio();
  const target=event.target as Element;
  if(!reviewOpen&&target.closest('button:not(:disabled),summary')&&!target.closest('.upgrade-shade'))audio.current.play('click',.23);
 }} className={`garden-app forge-ui ${reduced?'reduced':''}`}>{page==='lobby'&&<div className="camp-scenery" aria-hidden="true"><Art id="forge-workshop" className="camp-backdrop"/></div>}<main inert={!ready||reviewOpen||musicPanel||!!unlock||confirmNew} className={`game-frame view-${page}`}>
 {page==='lobby'&&<Camp {...routeProps} save={save} version={versionLabel} ready={ready}
   resume={activeResume?clock(activeResume.time):null}
   onResume={continueRun} onPrepare={()=>setPage('prepare')} onStart={requestStart}
   onPlants={()=>setPage('shop')} onTutorial={()=>setPage('tutorial')}
   onGuide={()=>setPage('atlas')} onGrowth={()=>setPage('growth')} onSettings={()=>setPage('settings')}/>}
 {page==='tutorial'&&<Tutorial Art={Art} back={()=>setPage('lobby')}/>}
 {page==='map'&&<ExpeditionMap Art={Art} stage={plan.stage} unlocked={save.unlocked} back={()=>setPage(returnPage)}
  select={stage=>{setPlan({...plan,stage});setPage(returnPage)}}/>}
 {page==='heroes'&&<HeroSelect Art={Art} hero={plan.hero} back={()=>setPage(returnPage)}
  select={hero=>{setPlan({...plan,hero});setPage(returnPage)}}/>}
 {page==='prepare'&&<PlantLoadout {...routeProps} save={save} unlock={(id,origin)=>setUnlock({id,origin})} update={setPlan} back={()=>setPage('lobby')} next={requestStart}/>}
 {page==='settings'&&<div className="page forge-settings-page"><Sign back={()=>setPage('lobby')}>游戏设置</Sign><GameScroll>{settings}</GameScroll></div>}
 {page==='battle'&&<div className={`arena live-arena hud-a ${Object.keys(s.plants).length<=6?'compact-dock':''} ${reduced?'reduced-motion':''}`} onPointerDown={drag} onPointerMove={drag} onPointerUp={reset} onPointerCancel={reset} onLostPointerCapture={reset}><canvas data-moving={s.moving} data-events={s.eventId} ref={canvas} width={390} height={680} aria-label="实时花园战场"/><div className="combat-controls" inert={s.status!=='playing'||s.evolutionNotice}><BattleHud Art={Art} run={s} reduced={reduced} onPause={pause}/>{touch&&<div className="joystick floating-stick" aria-hidden="true" style={{left:touch.originX-34,top:touch.originY-34}}><span style={{transform:`translate(${touch.x*22}px,${touch.y*22}px)`}}/></div>}{tutorialText(s)&&!touch&&<div className="touch-hint">{tutorialText(s)}</div>}<div data-frame={save.frame} className="weapon-dock minimal-dock">{Object.entries(s.plants).filter(([id])=>plants[id].interval>0).map(([id,level])=>{const cd=cooldownState(s,id);return <button key={id} className="plant-card" data-refreshed={s.time<s.rewards.until&&(s.rewards.highlight===id||s.rewards.highlight==="all")} data-awake={level>=5} aria-label={`${names[id]}，等级 ${level}，${level>=5?'已质变，':''}冷却 ${cd.remaining.toFixed(1)} 秒，查看本局花园`} onClick={()=>{pause();setPage('build')}}><Art id={id}/>{level>=5&&<i className="awakening-dot" aria-hidden="true"/>}<b className="dock-level">Lv.{level}</b><span className="cooldown-track" role="progressbar" aria-label={`${names[id]}充能`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cd.progress*100)}><i style={{width:`${cd.progress*100}%`}}/></span></button>})}</div></div>

 {s.status==='upgrade'&&<div className="modal-shade upgrade-shade"><section className="upgrade-content" role="dialog" aria-modal="true" key={choosingReward?'boss':'level'} aria-label={choosingReward?'首领奖励':'选择升级'}><Sign>{choosingReward?'首领奖励':'选择升级'}</Sign><p className="level-up">{choosingReward?'选择一株在场植物 · 免费升 1 级':s.rewards.claim==='queued'?'先完成升级 · 接下来领取首领奖励':'Lv.'+s.level+' · 选择一项强化'}</p>
  <div className="upgrade-list">{s.choices.map(id=>{
    const level=s.plants[id]||0, {summary,secondary,badge,changes,detail}=upgradePreview(s,id);
    const hint=suggestion?.id===id?suggestion.label:'';
    const caption=changes.length>1?'':badge==='立即进化'?badge:hint||badge;
    const description=[hint,detail].filter(Boolean).join(' · ');
    return <button className="upgrade-choice" data-suggested={!!hint} data-evolution={badge==='立即进化'} key={id} aria-label={names[id]+`，${level}级升至${level+1}级，`+description} title={description} onClick={()=>{if(select(s,id)){playEvents(s);checkpoint();reset();render(n=>n+1)}}}>
      <span className="upgrade-art"><Art id={id}/>{changes.length>0&&<b className="combo-change">{changes.map(label=><span key={label}>{label}</span>)}</b>}{caption&&<b>{caption}</b>}</span><span className="upgrade-copy"><strong>{names[id]} <em>Lv.{level} → {level+1}</em></strong><span>{summary}<small>{secondary}</small></span></span>
    </button>})}</div>{!choosingReward&&!s.evolved&&!s.plants.bag&&s.replacements>0&&Object.keys(s.plants).filter(id=>!plants[id].interval).length>=3&&<details className="replacement"><summary>被动槽已满 · 替换一件为弹药袋</summary>{Object.keys(s.plants).filter(id=>!plants[id].interval).map(id=><button key={id} onClick={()=>{if(replacePassive(s,id)){playEvents(s);checkpoint();render(n=>n+1)}}}>替换 {names[id]} Lv.{s.plants[id]}{id==='walnut'?'（上限 −'+25*s.plants[id]+'）':''}</button>)}</details>}{!choosingReward&&<Gold disabled={!s.rerolls||!canRefresh} onClick={()=>{if(reroll(s)){audio.current.play('shuffle');checkpoint();render(n=>n+1)}}}>
    {canRefresh?<><ReloadIcon/>换一批 · {s.rerolls}</>:'暂无其他选项'}
  </Gold>}</section></div>}
 {s.status==='paused'&&<RunPause run={s} base={base} onResume={()=>{s.status='playing';render(n=>n+1)}} onBuild={()=>setPage('build')} settings={<>{settings}<button className="forge-retreat" onClick={()=>setPage('abandon')}>结束本局</button></>}/>}
 {s.evolutionNotice&&s.status==='playing'&&<div className="modal-shade"><section className="game-modal forge-evolution" role="dialog" aria-modal="true" aria-label="武器质变">
  <h1>武器质变！</h1>
  <div className="forge-evolution-art"><Art id={s.starter}/><DoubleArrowRightIcon/><Art id={s.starter==='pea'?'gatling':s.starter}/></div>
  <section className="paper"><h2>{evolutionRecipe(s.starter).name} <span>Lv.5</span></h2><p>{evolutionRecipe(s.starter).effect}</p></section>
  <Gold onClick={()=>{s.evolutionNotice=false;checkpoint();render(n=>n+1)}}>继续战斗</Gold>
 </section></div>}
 </div>}
 {page==='build'&&<div className="page forge-build">
  <Sign back={()=>setPage('battle')}>本局花园</Sign>
  <GameScroll className="forge-build-scroll">
   <section className="paper forge-build-loadout"><h2>出战植物 · {battlePlantEntries.filter(([id])=>activePlants.includes(id)).length}/6</h2>
    <div className="forge-pool-strip">{battlePlantEntries.filter(([id])=>activePlants.includes(id)).map(([id])=><Art key={id} id={id} alt={names[id]}/>)}</div>
   </section>
   {combos.length>0&&<section className="paper build-combos">
    <h2>元素联动</h2>
    {combos.map(({id,recipe,progress,tier,stats})=><article key={id} data-tier={tier}>
     <header><b>{reactions[id].name}</b><strong>{progress}</strong></header>
     <div>{recipe}</div>
     <small>{reactionDescription(id,tier)} · 冷却 {reactions[id].cooldown} 秒</small>
     {!!(tier||stats.count)&&<div className="combo-results">{stats.count} 次触发 · 追加 {Math.round(stats.damage).toLocaleString('zh-CN')} 伤害</div>}
    </article>)}
    <small>两株合计 4 级激活，7 级强化。追加伤害已计入对应武器。</small>
   </section>}
   <section className="paper forge-build-items"><h2>武器与伤害</h2>
    {battlePlantEntries.sort(([a],[b])=>(s.damage[b]||0)-(s.damage[a]||0)).map(([id,level])=><div className="forge-build-item" key={id}>
     <Art id={id}/><div><b>{names[id]} · Lv.{level}</b><small>{plants[id].interval?awakeningText(id):descriptions[id]}</small></div><strong>{Math.round(s.damage[id]||0).toLocaleString('zh-CN')}</strong>
    </div>)}
   </section>
   <p className="help">{recipeText(s)}</p>
  </GameScroll>
  <div className="forge-footer"><Gold onClick={()=>{s.status='playing';setPage('battle')}}><PlayIcon/>返回战斗</Gold></div>
 </div>}
 {page==='abandon'&&<div className="page forge-abandon"><Sign back={()=>setPage('battle')}>结束远征？</Sign><section className="paper"><p>撤退后会结算本局，保留已获得的奖励。</p></section><div className="forge-footer"><Gold onClick={retreat}>确认撤退</Gold><button className="cream-button" onClick={()=>setPage('battle')}>继续本局</button></div></div>}
 {page==='result'&&<div className="page forge-result">
  <GameScroll className="forge-result-scroll">
   <div className="result-hero">
    <Art id={['forge-map-day','forge-map-night','forge-map-roof'][s.stage]} className="result-scene"/>
    <Art id={'portrait-'+s.hero} className="result-portrait"/>
    <div><span>{stages[s.stage]} · {heroes[s.hero].name}</span><h1 className="forge-result-title">远征结算</h1></div>
   </div>
   <div className="result-stats">
   <div className="forge-result-score"><span>生存时间</span><strong>{clock(s.time)}</strong></div>
   <div className="forge-result-kills"><span>本局击败</span><strong>{s.kills.toLocaleString('zh-CN')}</strong></div></div>
   <section className="forge-result-take" aria-label="本局收获">
    <h2>本局收获</h2>
    <div className="forge-result-reward">
     <div><Art id="orchard-coin"/><b>×{s.coins}</b><small>金币</small></div>
     <div><Art id="orchard-gem"/><b>×{s.gems}</b><small>钻石</small></div>
     <div><Art id="orchard-shield"/><b>×{s.bossKills}</b><small>击败首领</small></div>
    </div>
   </section>
   <p className="forge-result-progress">{s.status==='retreated'?'已主动撤退':s.lastDamage?'最后受到的攻击 · '+s.lastDamage:'远征结束'}</p>
   <button className="result-plan" onClick={()=>setPage('prepare')}><Art id={plan.starter}/><span>{plants[plan.starter].name} · 调整出战阵容</span><DoubleArrowRightIcon/></button>
   {s.landmarks.some(p=>p.done&&p.kind===(s.stage===0?'cache':'beacon'))&&<p className="forge-result-progress">{stageStories[s.stage].ending}</p>}
   {!!Object.keys(s.damage).length&&<details className="forge-damage"><summary>实际伤害统计</summary><div className="damage-list">{Object.entries(s.damage).sort((a,b)=>b[1]-a[1]).map(([id,n])=><div className="damage-row" key={id}><Art id={id}/><span>{names[id]}</span><meter value={n} max={Math.max(1,...Object.values(s.damage))}/><b>{Math.round(n)}</b></div>)}</div></details>}
  </GameScroll>
  <div className="forge-footer result-actions"><button className="cream-button" onClick={()=>setPage('lobby')}>返回营地</button><Gold onClick={start}><ReloadIcon/>再来一局</Gold></div>
 </div>}
 {page==='atlas'&&<FieldGuide Art={Art} save={save} back={()=>setPage('lobby')}/>}
 {(page==='growth'||page==='shop')&&<GardenShop initialTab={page==='growth'?'upgrades':'plants'} save={save} onSave={persist} Art={Art} onUnlock={id=>setUnlock({id})} back={()=>setPage('lobby')}/>}
 </main>
 {confirmNew&&activeResume&&<div className="modal-shade" role="dialog" aria-modal="true" aria-label="开启新一局">
  <section className="game-modal new-run">
   <h1>开启新一局？</h1>
   <p>{stages[activeResume.stage]} · {heroes[activeResume.hero].name} · 已生存 {clock(activeResume.time)}</p>
   <p>将结算上次远征，保留已获得的奖励和解锁进度。</p>
   <Gold onClick={start}>确认新开一局</Gold>
   <button autoFocus className="cream-button" onClick={()=>setConfirmNew(false)}>取消</button>
  </section>
 </div>}
 {unlock&&(()=>{
  const {id,origin}=unlock,price=cost(save,id),affordable=save.coins>=price.coins&&save.gems>=price.gems;
  return <div className="modal-shade unlock-shade" role="dialog" aria-modal="true" aria-label="解锁植物">
   <section className="game-modal forge-unlock">
    <button className="forge-unlock-close" aria-label="关闭解锁确认" onClick={()=>setUnlock(null)}>×</button>
    <Art id={id} className="modal-plant"/>
    <h1>解锁植物</h1>
    <section className="paper"><h2>{names[id]}</h2><p>{descriptions[id]}</p><small>Lv.5 质变 · {awakeningText(id)}</small></section>
    <p className="unlock-cost"><Art id="orchard-coin"/>{price.coins} 金币{price.gems>0&&<><Art id="orchard-gem"/>{price.gems} 钻石</>}</p>
    <small>余额 · {save.coins} 金币 / {save.gems} 钻石</small>
    <Gold disabled={!affordable} onClick={()=>{
     const next=purchase(saveRef.current,id);
     if(next===saveRef.current)return;
     audio.current.play('treasure');
     persist(next);
     if(origin)setPlan(changeStarter(origin,id,next.plants));
     setUnlock(null);
    }}>{affordable?(origin?'解锁并选择':'解锁植物'):'金币或钻石不足'}</Gold>
    <button className="cream-button" onClick={()=>setUnlock(null)}>取消</button>
   </section>
  </div>;
 })()}
 {!ready&&<div className="loading-screen forge-loading" role="status">
   <Art id="forge-loading" className="forge-loading-backdrop"/><div className="loading-safe"><div className="loading-composition"><Art id="logo-trim" className="forge-loading-logo" alt="植物幸存者"/><Art id="forge-dave-standing" className="forge-loading-dave"/>
   <section className="forge-loading-content">
    <h1>{assetError?'素材加载失败':'正在载入…'}</h1>
    <div className="loading-track" role="progressbar" aria-label="资源加载进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(loading.done/loading.total*100)}><i style={{width:`${loading.done/loading.total*100}%`}}/><b>{Math.round(loading.done/loading.total*100)}%</b></div>
    <small>{assetError?'检查网络连接后重试':loading.label}</small>
    {assetError&&<Gold onClick={()=>setLoadAttempt(v=>v+1)}>重新加载</Gold>}
   </section>
 </div></div></div>}
 {ready&&reviewOpen&&<SoundReview audio={audio.current} base={base} muted={mutedSounds} onChange={updateMuted} onClose={closeReview}/>}
 <OriginalMusic open={musicPanel} audition={audition} onAudition={setAudition} onClose={()=>{setAudition(null);setMusicPanel(false)}} original={originalMusic} onOriginal={setOriginalMusic} music={music} onMusic={setMusic}/>{audioError&&<div className="audio-note" role="status">音频未能加载，仍可静音游玩</div>}{storageError&&<div className="toast">浏览器无法保存进度，本次奖励仍保留在当前页面。</div>}</div>;
}
