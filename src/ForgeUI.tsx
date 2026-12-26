import {useState, type ComponentType, type ReactNode} from 'react';
import {ChevronLeftIcon, ChevronRightIcon, DoubleArrowRightIcon, LockClosedIcon, CheckIcon, PlusIcon, Cross2Icon, MixerHorizontalIcon, ReloadIcon, Pencil1Icon} from '@radix-ui/react-icons';
import {GameScroll} from './GameScroll';
import {heroIds, heroes, type HeroId} from './game/catalog';
import {activePlants, plants} from './game/plants';
import {changeStarter, editReserves, MAX_RESERVES, reservePairs, suggestReserves, type Departure} from './game/departure';
import {unlockAt,empowerAt} from './game/reactions';
import {awakeningText} from './game/awakening';
import {stageStories} from './game/expedition';
import type {GardenSave} from './game/progression';

export type GameArt = ComponentType<{id:string;className?:string;alt?:string}>;

export function Sign({children,back}:{children:ReactNode;back?:()=>void}){
  return <header className="sign">
    {back&&<button className="back" aria-label="返回" onClick={back}><ChevronLeftIcon/></button>}
    <h1>{children}</h1>
  </header>;
}

export function Gold({children,onClick,disabled=false}:{children:ReactNode;onClick:()=>void;disabled?:boolean}){
  return <button className="gold" onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Wallet({Art,save,className=''}:{Art:GameArt;save:Pick<GardenSave,'coins'|'gems'>;className?:string}){
  return <div className={`forge-wallet ${className}`}>
    <span aria-label={`金币 ${save.coins}`}><Art id="orchard-coin"/>{save.coins.toLocaleString('zh-CN')}</span>
    <span aria-label={`钻石 ${save.gems}`}><Art id="orchard-gem"/>{save.gems.toLocaleString('zh-CN')}</span>
  </div>;
}

export const stages = ['阳光后院','月光泳池','屋顶花园'];

const maps=['forge-map-day','forge-map-night','forge-map-roof'];
type RouteProps={Art:GameArt;plan:Departure;onMap:()=>void;onHero:()=>void};
function Route({Art,plan,onMap,onHero}:RouteProps){
 return <div className="route">
  <button className="route-map" onClick={onMap} aria-label={'更换地图，当前'+stages[plan.stage]}>
   <Art id={maps[plan.stage]}/><b>{stages[plan.stage]}</b><ChevronRightIcon/>
  </button>
  <button className="route-hero" onClick={onHero} aria-label={'更换主角，当前'+heroes[plan.hero].name}>
   <Art id={'portrait-'+plan.hero}/><b>{heroes[plan.hero].name}</b><ChevronRightIcon/>
  </button>
 </div>;
}

export function Camp({Art,save,plan,version,ready,resume,onResume,onMap,onHero,onPrepare,onStart,onPlants,onGuide,onGrowth,onTutorial,onSettings}:RouteProps&{
 save:GardenSave;version:string;ready:boolean;resume:string|null;onResume:()=>void;onPrepare:()=>void;onStart:()=>void;
 onPlants:()=>void;onGuide:()=>void;onGrowth:()=>void;onTutorial:()=>void;onSettings:()=>void;
}){
 const actions=[
  ['花园图鉴','图鉴','orchard-book',onGuide],['局外成长','成长','orchard-growth',onGrowth],
  ['解锁植物','商店','orchard-pot',onPlants],['教程','教程','orchard-map',onTutorial]
 ] as const;
 return <div className="page forge-camp">
  <div className="camp-top"><Wallet Art={Art} save={save}/><button className="camp-settings" aria-label="设置" onClick={onSettings}><Art id="orchard-gear"/></button></div>
  <h1 className="camp-logo"><Art id="logo-trim" alt="植物幸存者"/></h1>
  <Art id="forge-dave-standing" className="camp-dave" alt="温室管理员戴夫"/>
  <nav className="camp-rail" aria-label="营地菜单">{actions.map(([label,title,image,open])=>
   <button key={label} aria-label={label} onClick={open}><Art id={image}/><span>{title}</span></button>
  )}</nav>
  <div className="camp-actions">
   {resume&&<button className="continue-run" disabled={!ready} onClick={onResume}>继续远征 <span>{resume}</span><DoubleArrowRightIcon/></button>}
   <Route Art={Art} plan={plan} onMap={onMap} onHero={onHero}/>
   <div className="launch-line">
    <button className="choose-seed" onClick={onPrepare} aria-label={'选植物，当前首发'+plants[plan.starter].name}>
     <Art id={plan.starter}/><span><small>{plants[plan.starter].name}</small><b>选植物 <Pencil1Icon/></b></span>
    </button>
    <Gold disabled={!ready} onClick={onStart}>{resume?'新一局':'开始战斗'}<DoubleArrowRightIcon/></Gold>
   </div>
  </div>
  <div className="game-meta"><span>{version}</span><a href="https://github.com/holynova/plant-survivors-ui" target="_blank" rel="noreferrer">GitHub ↗</a></div>
 </div>;
}

const lessons = [
  ['pea','选择首发','营地点「选植物」，点一株就能换首发。开局只有它上场。备选植物会在升级时随机出现，一局最多同时使用六株主动植物。'],
  ['forge-map-day','移动与攻击','按住战场空白处，向想去的方向拖动。两只手都能操作，松手停下。植物会自动攻击。'],
  ['ground-sun','收集与升级','走近阳光获取经验。经验条满后，从三张卡中选一张。下方绿条显示植物的攻击冷却。'],
  ['gatling','武器质变','同一株武器升到 Lv.5 会改变攻击方式。满级主植物配上对应被动，还能进化。'],
  ['ground-heal','闪避与补给','离开敌人的地面警示区。受伤时捡回复果实，或在水井附近停留直到恢复。'],
  ['ice','元素联动','搭档合计 4 级激活，7 级强化。同类植物只取最高等级。暂停后打开「本局花园」查看搭配和实战伤害。'],
  ['boomerang','霜裂与蒸爆','寒冰射手或冰冻生菜先减速。再用回旋镖或菜问打出霜裂，或用火龙草、火爆辣椒、火焰豌豆引发蒸爆。豌豆搭配火炬树桩或进化后可点火。'],
  ['lightning','引雷','磁力菇先削甲，闪电芦苇或电能卷心菜再击中同一目标，电弧会跳向周围敌人。'],
  ['ground-coin','局外成长','精英立即送 8 阳光并刷新冷却，首领送 20 阳光。每局首次击败首领可强化在场植物。拾取金币与钻石，回营解锁新植物和外观。'],
] as const;
export function Tutorial({Art,back}:{Art:GameArt;back:()=>void}){
  return <div className="page forge-tutorial"><Sign back={back}>教程</Sign>
    <GameScroll><div className="tutorial-lessons">{lessons.map(([id,title,body])=>
      <article className="tutorial-lesson" key={title}><Art id={id}/><div><h2>{title}</h2><p>{body}</p></div></article>
    )}</div></GameScroll>
  </div>;
}

export function ExpeditionMap({Art,stage,unlocked,back,select}:{Art:GameArt;stage:number;unlocked:number;back:()=>void;select:(stage:number)=>void}){
 return <div className="page forge-map">
  <Sign back={back}>选择地图</Sign>
  <GameScroll className="forge-map-scroll"><div className="forge-map-list">
   {stages.map((name,index)=>{
    const locked=index>unlocked;
    return <button className="forge-map-tile" key={name} aria-pressed={stage===index} disabled={locked}
      aria-label={locked?name+'，击败'+stages[index-1]+'首领后解锁':name} onClick={()=>select(index)}>
     <Art id={maps[index]}/>
     <span className="map-index">0{index+1}</span>
     {stage===index&&<span className="check"><CheckIcon/>已选</span>}
     <span className="map-tile-caption"><b>{name}</b><small>{locked?<><LockClosedIcon/>击败{stages[index-1]}首领解锁</>:stageStories[index].mission}</small></span>
    </button>;
   })}
  </div></GameScroll>
  <p className="route-hint">{stageStories[stage].detail}</p>
 </div>;
}

const traits={dave:'站稳后额外减伤 25%',flora:'取水与修复更快',rusty:'移动充能，超频 3 秒'};
const abilities={dave:'减伤 20%',flora:'经验 +25%',rusty:'冷却 −20%'};
export function HeroSelect({Art,hero,select,back}:{Art:GameArt;hero:HeroId;select:(hero:HeroId)=>void;back:()=>void}){
 return <div className="page forge-heroes">
  <Sign back={back}>选择主角</Sign>
  <GameScroll className="forge-heroes-scroll"><div className="forge-hero-list">
   {heroIds.map(id=>{
    const data=heroes[id];
    return <button className="forge-hero-card" data-hero={id} aria-pressed={hero===id} key={id}
      aria-label={data.name+'，'+data.description} onClick={()=>select(id)}>
     <span className="forge-hero-portrait"><Art id={'portrait-'+id}/></span>
     <span className="forge-hero-copy">
      <small>{data.title}</small><b>{data.name}</b>
      <strong>生命 {data.hp} · {abilities[id]}</strong>
      <span>{traits[id]}</span>
     </span>
     {hero===id&&<span className="check"><CheckIcon/></span>}
    </button>;
   })}
  </div></GameScroll>
  <p className="route-hint">{heroes[hero].description}</p>
 </div>;
}

type LoadoutProps=RouteProps&{
 save:GardenSave;unlock:(id:string,origin:Departure)=>void;update:(value:Departure)=>void;back:()=>void;next:()=>void;
};

function SeedCard({id,Art,picked,locked,choose,label,swap=false}:{id:string;Art:GameArt;picked:boolean;locked?:boolean;choose:()=>void;label:string;swap?:boolean}){
 return <button className={'plant-card'+(locked?' plant-locked':'')} data-seed={id} aria-pressed={picked}
   aria-label={plants[id].name+'，'+label} onClick={choose}>
  <Art id={id}/><b>{plants[id].name}</b>
  {locked?<span className="seed-mark"><LockClosedIcon/></span>:picked?
   <span className="seed-mark">{swap?<ReloadIcon/>:<CheckIcon/>}</span>:null}
 </button>;
}

function Reserves({Art,plan,save,update,back}:Pick<LoadoutProps,'Art'|'plan'|'save'|'update'|'back'>){
 const [draft,setDraft]=useState(plan);
 const [incoming,setIncoming]=useState('');
 const pairs=reservePairs(draft,save.plants);
 const options=activePlants.filter(id=>save.plants.includes(id)&&id!==plan.starter);
 const full=draft.reserves.length===MAX_RESERVES;
 function choose(id:string){
  const selected=draft.reserves.includes(id);
  if(full&&!selected){setIncoming(id===incoming?'':id);return}
  setDraft(incoming?editReserves(draft,incoming,save.plants,id):editReserves(draft,id,save.plants));
  setIncoming('');
 }
 return <div className="page forge-reserves">
  <Sign back={back}>升级备选</Sign>
  <div className="fixed-seed"><Art id={draft.starter}/><div><b>{plants[draft.starter].name}</b><small>首发固定 · 升级时仍可强化</small></div><LockClosedIcon/></div>
  <div className="subhead"><h2>备选植物 <small>{draft.reserves.length} / {MAX_RESERVES}</small></h2>
   <button className="inline-action" onClick={()=>{setIncoming('');setDraft({...draft,reserves:suggestReserves(draft.starter,save.plants)})}}><ReloadIcon/>推荐搭配</button>
  </div>
  <div className="reserve-hint" role="status" data-swap={!!incoming}>{incoming?
   <><Art id={incoming}/><b>换入{plants[incoming].name}，请选择换下的一株</b><button onClick={()=>setIncoming('')} aria-label="取消替换"><Cross2Icon/></button></>:
   full?'备选已满，点其他植物可替换。':'勾选后，升级时可能抽到。再次点击可移除。'}</div>
  <GameScroll key={incoming||"roster"}><div className="starter-grid">
   {(incoming?draft.reserves:options).map(id=>{
    const picked=draft.reserves.includes(id);
    return <SeedCard key={id} Art={Art} id={id} choose={()=>choose(id)} picked={picked}
     label={incoming?'换下':picked?'移除':'加入备选'} swap={!!incoming}/>;
   })}
  </div>
  {!incoming&&pairs.length>0&&<section className="reserve-pairs">
   <h2>可组成的联动</h2>
   {pairs.map(({first,second,name})=><div key={name}>
    <Art id={first}/>{plants[first].name}<PlusIcon/><Art id={second}/>{second==='pea'?'火焰豌豆':plants[second].name}<b>{name}</b>
   </div>)}
   <small>两株上场后合计 {unlockAt} 级激活，{empowerAt} 级强化。{pairs.some(pair=>pair.second==='pea')&&'豌豆需先点火。'}</small>
  </section>}
  </GameScroll>
  <div className="forge-footer"><button className="cream-button" onClick={back}>取消</button>
   <Gold disabled={!!incoming} onClick={()=>{update(draft);back()}}>保存备选</Gold></div>
 </div>;
}

export function PlantLoadout({Art,plan,save,unlock,update,back,next,onMap,onHero}:LoadoutProps){
 // Browsing the cards should give the same roster as directly tapping the final choice.
 const [origin,setOrigin]=useState(plan);
 const select=(id:string)=>save.plants.includes(id)?update(changeStarter(origin,id,save.plants)):unlock(id,origin);
 const [editing,setEditing]=useState(false);
 const [filter,setFilter]=useState('全部');
 if(editing)return <Reserves Art={Art} plan={plan} save={save} update={next=>{setOrigin(next);update(next)}} back={()=>setEditing(false)}/>;
 const {starter,reserves}=plan, plant=plants[starter];
 const available=activePlants.filter(id=>save.plants.includes(id));
 const locked=activePlants.filter(id=>!save.plants.includes(id));
 const groups:Record<string,string[]>={
  '全部':available,'直射':['pea','ice','cactus','bamboo','laser','boomerang'],
  '投掷':['cabbage','melon','coconut','kernel','cabbagevolt'],
  '范围':['mushroom','starfruit','cherry','jalapeno','snapdragon','lightning'],
  '近身':['chomper','bonk','potato','magnet','squash','iceberg']
 };
 const visible=available.filter(id=>groups[filter].includes(id));
 return <div className="page forge-loadout">
  <Sign back={back}>选择首发</Sign>
  <div className="prepare-info">
   <Route Art={Art} plan={plan} onMap={onMap} onHero={onHero}/>
   <section className="starter-preview" aria-live="polite">
    <Art id={maps[plan.stage]} className="seed-landscape"/>
    <div className="seed-portrait"><Art key={starter} id={starter}/></div>
    <div className="seed-description"><span className="role">{plant.role}</span><h2>{plant.name}</h2>
     <p className="seed-mechanic">{plant.description}</p><p>基础间隔 {plant.interval} 秒</p><small>Lv.5 · {awakeningText(starter)}</small>
    </div>
   </section>
  </div>
  <div className="seed-library">
   <div className="subhead"><h2>我的植物 <small>{available.length} / {activePlants.length}</small></h2><span>点一株换首发</span></div>
   {available.length>8&&<div className="guide-tabs seed-filters">{Object.keys(groups).map(label=>
    <button key={label} aria-pressed={filter===label} onClick={()=>setFilter(label)}>{label}</button>)}</div>}
   <GameScroll key={filter} className="forge-loadout-scroll">
    <div className="starter-grid" data-count={visible.length}>
     {visible.map(id=><SeedCard key={id} id={id} Art={Art} picked={starter===id} label={starter===id?'当前首发':'设为首发'} choose={()=>select(id)}/>)}
    </div>
    {!visible.length&&<p className="help">还没有解锁这类植物</p>}
    {locked.length>0&&filter==='全部'&&<><h3 className="locked-head"><LockClosedIcon/>待解锁 · {locked.length}</h3>
     <div className="starter-grid">{locked.map(id=><SeedCard key={id} id={id} Art={Art} picked={false} locked label="未解锁，查看价格" choose={()=>select(id)}/>)}</div></>}
   </GameScroll>
  </div>
  <div className="prepare-actions">
   <button className="forge-loadout-summary" onClick={()=>setEditing(true)} aria-label={'调整升级备选，已选'+reserves.length+'株'}>
    <span><b>升级备选</b><small>{reserves.length} / {MAX_RESERVES} · 升级时抽取</small></span>
    <span className="forge-pool-strip">{reserves.slice(0,4).map(id=><Art key={id} id={id} alt={plants[id].name}/>)}{reserves.length>4?<b>+{reserves.length-4}</b>:!reserves.length?<PlusIcon/>:null}</span>
    <span className="edit-seeds"><MixerHorizontalIcon/>调整</span>
   </button>
   <div className="forge-footer prepare-footer"><Gold onClick={next}>开始战斗 <DoubleArrowRightIcon/></Gold></div>
  </div>
 </div>;
}
