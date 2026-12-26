import {useEffect,useMemo,useRef,useState} from 'react';
import {CheckIcon,ChevronDownIcon,PlayIcon,SpeakerLoudIcon,StopIcon} from '@radix-ui/react-icons';
import type {GameAudio} from './game/audio';
import {revisedSounds,soundGroups,soundIds} from './game/sound-library';
import './sound-review.css';

type Props={
 audio:GameAudio;
 base:string;
 muted:string[];
 onChange:(ids:string[])=>void;
 onClose:()=>void;
};
type Filter='all'|'revised'|'muted';

export function SoundReview({audio,base,muted,onChange,onClose}:Props){
 const [filter,setFilter]=useState<Filter>('all'),[group,setGroup]=useState('');
 const [current,setCurrent]=useState(''),[volume,setVolume]=useState(35),[error,setError]=useState(false);
 const list=useRef<HTMLDivElement>(null),request=useRef(0);
 const profiles=useMemo(()=>Object.fromEntries(soundIds.map(id=>[id,audio.soundProfile(id)])),[audio]);
 const groups=Object.entries(soundGroups).filter(([name])=>!group||group===name);
 const filters=[['all','全部',soundIds.length],['revised','已调整',revisedSounds.size],['muted','已关闭',muted.length]] as const;
 function stop(){
  request.current++;audio.stopPreview();setCurrent('');
 }
 useEffect(()=>{
  const hide=()=>{if(document.hidden)stop()};
  const dismiss=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};
  window.addEventListener('keydown',dismiss);document.addEventListener('visibilitychange',hide);
  return ()=>{
   window.removeEventListener('keydown',dismiss);document.removeEventListener('visibilitychange',hide);
  };
 },[onClose]);
 useEffect(()=>()=>{request.current++;audio.stopPreview()},[audio]);
 async function play(id:string){
  stop();
  if(current===id)return;
  const token=request.current;
  setCurrent(id);setError(false);
  try{
   await audio.unlock(base);
   if(request.current!==token)return;
   if(!audio.previewSound(id,volume/100*.65,()=>setCurrent('')))throw Error('audio unavailable');
  }catch{if(request.current===token){setCurrent('');setError(true)}}
 }
 function changeFilter(value:Filter,category=''){
  stop();setGroup(category);setFilter(value);list.current?.scrollTo(0,0);
 }
 return <section className="sound-review" role="dialog" aria-modal="true" aria-label="音效试听">
  <div className="sound-desk">
   <header>
    <div className="sound-title">
     <h1>音效试听</h1>
     <button className="sound-done" onClick={onClose}><CheckIcon/>完成</button>
    </div>
    <p>点左侧单独试听。关掉右侧开关，游戏中就不再播放。</p>
    <div className="sound-tools">
     <label className="sound-group">
      <select aria-label="按场景筛选" value={group} onChange={e=>changeFilter('all',e.target.value)}>
       <option value="">全部场景</option>
       {Object.keys(soundGroups).map(name=><option key={name}>{name}</option>)}
      </select><ChevronDownIcon/>
     </label>
     <label className="sound-volume"><SpeakerLoudIcon/>试听
      <input type="range" min="0" max="100" value={volume} aria-label="试听音量" onChange={e=>{
       const v=Number(e.target.value);setVolume(v);audio.previewVolume(v/100*.65);
      }}/><output>{volume}%</output>
     </label>
    </div>
    <div className="sound-filters">
     {filters.map(([value,label,count])=><button key={value} aria-pressed={filter===value} onClick={()=>changeFilter(value)}>{label} <b>{count}</b></button>)}
    </div>
    {error&&<p role="alert">音效暂时未能播放，请再试一次。</p>}
   </header>
   <div className="sound-list" ref={list}>
    {filter==='muted'&&!muted.length&&<p className="sound-empty">还没有单独关闭的音效</p>}
    {groups.map(([name,items])=>{
     const entries=Object.entries(items).filter(([id])=>filter==='all'||(filter==='muted'?muted.includes(id):revisedSounds.has(id)));
     if(!entries.length)return null;
     return <section key={name}>
      <h2>{name}<small>{entries.length}</small></h2>
      {entries.map(([id,label])=>{
       const playing=id===current,disabled=muted.includes(id),profile=profiles[id];
       return <div className="sound-row" key={id} data-playing={playing} data-id={id}>
        <button className="sound-play" aria-label={(playing?'停止':'试听')+label} onClick={()=>void play(id)}>
         <span className="sound-play-icon">{playing?<StopIcon/>:<PlayIcon/>}</span>
         <span className="sound-name">{label}</span>
         <span className="sound-wave" aria-hidden>{profile?.peaks.map((h,i)=><i key={i} style={{height:Math.max(h,2)}}/>)}</span>
         <small>{profile?.seconds.toFixed(2)}s</small>
        </button>
        <button className="sound-switch" role="switch" aria-label={label+'游戏音效'} aria-checked={!disabled}
         onClick={()=>{stop();onChange(disabled?muted.filter(k=>k!==id):[...muted,id])}}><span/></button>
       </div>;
      })}
     </section>;
    })}
   </div>
  </div>
 </section>;
}
