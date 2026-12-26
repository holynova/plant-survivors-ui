import {useRef, useState} from 'react';
import {CheckIcon} from '@radix-ui/react-icons';
import {GameScroll} from './GameScroll';
import {Sign, Wallet, type GameArt} from './ForgeUI';
import {plants, plantIds} from './game/plants';
import {upgrades, cost, purchase, equipFrame, exchangeGems, frames, type GardenSave} from './game/progression';

const upgradeArt:Record<keyof typeof upgrades,string>={vigor:'walnut',magnetism:'magnet',fortune:'bag'};

export function GardenShop({save,onSave,onUnlock,Art,back,initialTab}:{initialTab:"plants"|"upgrades";save:GardenSave;onSave:(s:GardenSave)=>void;onUnlock:(id:string)=>void;Art:GameArt;back:()=>void}){
  const [tab,setTab]=useState<'plants'|'upgrades'|'frames'>(initialTab);
  const [confirm,setConfirm]=useState('');
  // Keep a purchase in place until the player leaves the shop.
  const [shelf]=useState(()=>[...plantIds].sort((a,b)=>Number(save.plants.includes(a))-Number(save.plants.includes(b))));
  const [notice,setNotice]=useState('');
  const scroll=useRef<HTMLElement>(null);
  const buyUpgrade=(id:string)=>{
    const next=purchase(save,id);
    if(next===save)return;
    onSave(next);
    setNotice(`${upgrades[id as keyof typeof upgrades].name}升至 Lv.${next.upgrades[id]}`);
  };
  return <div className="page garden-shop forge-shop">
    <div className="forge-shop-header"><Sign back={back}>{tab==='plants'?'种子商店':tab==='frames'?'钻石商店':'永久成长'}</Sign><Wallet Art={Art} save={save}/></div>
    <div className="guide-tabs shop-tabs">
      <button aria-pressed={tab==='plants'} onClick={()=>{setTab('plants');setNotice('');setConfirm('');scroll.current?.scrollTo(0,0)}}>植物种子</button>
      <button aria-pressed={tab==='upgrades'} onClick={()=>{setTab('upgrades');setNotice('');setConfirm('');scroll.current?.scrollTo(0,0)}}>永久成长</button>
      <button aria-pressed={tab==='frames'} onClick={()=>{setTab('frames');setNotice('');setConfirm('');scroll.current?.scrollTo(0,0)}}>钻石商店</button>
    </div>
    <GameScroll ref={scroll} className="shop-scroll">
      <div className="forge-shop-list">
        {tab==='frames'?<>
          <h2 className="forge-section-title">战斗卡框 · 仅改变外观</h2>
          {frames.map(frame=>{
            const owned=save.frames.includes(frame.id),using=save.frame===frame.id;
            return <article key={frame.id} className="forge-shop-row" data-frame={frame.id}>
              <span className="frame-preview"><Art id="pea"/></span>
              <div className="forge-shop-copy"><h2>{frame.name}</h2><small>{owned?'永久拥有':'解锁后立即装备'}</small></div>
              {using?<span className="forge-owned">已装备</span>:<button className="forge-price" disabled={!owned&&save.gems<frame.price}
                aria-label={owned?'装备'+frame.name:'解锁'+frame.name+'，'+frame.price+' 钻石'}
                onClick={()=>{
                  if(!owned&&confirm!==frame.id){setConfirm(frame.id);setNotice('再次点击确认花费 '+frame.price+' 钻石');return}
                  onSave(equipFrame(save,frame.id));setConfirm('');setNotice('已装备 · '+frame.name);
                }}>{owned?'装备':confirm===frame.id?'确认购买':<span><Art id="ground-gem"/>{frame.price}</span>}</button>}
            </article>;
          })}
          <article className="forge-shop-row">
            <Art id="ground-coin"/><div className="forge-shop-copy"><h2>兑换 45 金币</h2><small>每次花费 3 钻石</small></div>
            <button className="forge-price" disabled={save.gems<3} onClick={()=>{
              if(confirm!=='exchange'){setConfirm('exchange');setNotice('再次点击确认花费 3 钻石');return}
              onSave(exchangeGems(save));setConfirm('');setNotice('已兑换 45 金币');
            }}>{confirm==='exchange'?'确认兑换':'兑换'}</button>
          </article>
        </>:(tab==='plants'?shelf:Object.keys(upgrades)).map(id=>{
          const plant=tab==='plants'?plants[id]:undefined;
          const upgrade=upgrades[id as keyof typeof upgrades];
          const price=cost(save,id);
          const level=save.upgrades[id]||0;
          const affordable=save.coins>=price.coins&&save.gems>=price.gems;
          const label=plant?.name||upgrade.name;
          return <article className="forge-shop-row" key={id}>
            <Art id={plant?id:upgradeArt[id as keyof typeof upgrades]}/>
            <div className="forge-shop-copy"><h2>{label}</h2><small>{plant?plant.role:`Lv.${level} / ${upgrade.max}`}</small>{!plant&&<p>{upgrade.description}</p>}</div>
            {price.owned?<span className="forge-owned"><CheckIcon/>{plant?'已拥有':'已满级'}</span>:
            <button className="forge-price" disabled={!plant&&!affordable} onClick={()=>plant?onUnlock(id):buyUpgrade(id)}
              aria-label={`${plant?'解锁':'升级'}${label}，${price.coins} 金币${price.gems?`，${price.gems} 钻石`:''}${affordable?'':'，余额不足'}`}>
              <span><Art id="ground-coin"/>{price.coins}{price.gems>0&&<><Art id="ground-gem"/>{price.gems}</>}</span>
              {!affordable&&<small>余额不足</small>}
            </button>}
          </article>;
        })}
      </div>
    </GameScroll>
    <p className="shop-notice" role="status">{notice||(tab==='plants'?`已解锁 ${plantIds.filter(id=>save.plants.includes(id)).length}/${plantIds.length} 株植物`:tab==='frames'?'卡框可随时切换，不影响战斗数值':'永久强化会在下一次远征生效')}</p>
  </div>;
}
