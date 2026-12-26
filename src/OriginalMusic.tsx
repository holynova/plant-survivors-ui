import {useState} from 'react';
import {PlayIcon,StopIcon} from '@radix-ui/react-icons';
import {score,type MusicTheme} from './game/audio';
const official='https://laurashigihara.bandcamp.com/album/plants-vs-zombies-soundtrack';
export function OriginalMusic({open,onClose,original,onOriginal,music,onMusic,audition,onAudition}:{audition:MusicTheme|null;onAudition:(theme:MusicTheme|null)=>void;open:boolean;onClose:()=>void;original:boolean;onOriginal:(v:boolean)=>void;music:boolean;onMusic:(v:boolean)=>void}){
 const [loaded,setLoaded]=useState(false),[started,setStarted]=useState(false),[failed,setFailed]=useState(false),[track,setTrack]=useState('1452202230');
 function choose(mode:'score'|'original'|'off'){
  onAudition(null);
  onOriginal(mode==='original');
  onMusic(mode!=='off');
  setStarted(false);
  setFailed(false);
  setLoaded(false);
 }
 return <div className={`original-music ${open?'is-open':''}`} aria-hidden={!open}>
  <section className="paper" role="dialog" aria-modal="true" aria-label="花园音乐盒">
   <h2>花园音乐盒</h2>
   <div className="music-options">
    <button aria-pressed={!original&&music} onClick={()=>choose('score')}>原创配乐</button>
    <button aria-pressed={original} onClick={()=>choose('original')}>原版原声</button>
    <button aria-pressed={!original&&!music} onClick={()=>choose('off')}>关闭音乐</button>
   </div>
   {!original&&music&&<>
    <p className="music-help">点选曲目试听，返回后随场景自动切换。</p>
    <div className="music-options score-picker">
     {(Object.keys(score) as MusicTheme[]).map(id=><button key={id} aria-pressed={audition===id}
      onClick={()=>onAudition(audition===id?null:id)}>
      {audition===id?<StopIcon/>:<PlayIcon/>}{score[id]}
     </button>)}
    </div>
   </>}
   {original&&<><p className="music-help">Laura Shigihara 官方播放器需要联网。请在播放器中手动播放或暂停，音乐会在返回游戏后继续。</p><select aria-label="原版音乐曲目" value={track} onChange={e=>{setTrack(e.target.value);setLoaded(false);setFailed(false)}}><option value="1452202230">Grasswalk · 白天后院</option><option value="1581399329">Moongrains · 月光花园</option><option value="1600368924">Graze the Roof · 屋顶</option><option value="1672141447">Brainiac Maniac · 首领</option></select>{!started?<button className="cream-button" onClick={()=>setStarted(true)}>载入官方原声播放器</button>:<><iframe title="植物大战僵尸官方原声播放器" key={track} src={`https://bandcamp.com/EmbeddedPlayer/album=1420100316/size=large/bgcol=fff5d6/linkcol=557b32/artwork=small/tracklist=true/track=${track}/transparent=true/`} onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)} allow="autoplay"/><small>{failed?'播放器暂不可用，可打开官方原声页':loaded?'可在曲目表选择 Grasswalk 等原版曲目':'正在连接官方原声…'}</small></>}<a href={official} target="_blank" rel="noreferrer">作者官方原声页 ↗</a></>}
   <button className="cream-button" onClick={onClose}>返回游戏</button>
  </section>
 </div>;
}
