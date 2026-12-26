import {activePlants} from './plants.ts';
import {heroIds,type HeroId} from './catalog.ts';
import {reactions} from './reactions.ts';
import type {GardenSave} from './progression.ts';

export const DEPARTURE_KEY='garden-departure-v1';
export const MAX_RESERVES=7;
export type Departure={hero:HeroId;stage:number;starter:string;reserves:string[]};

export function readDeparture(raw:string|null,save:GardenSave,legacyPool:string[]):Departure{
 let data:Partial<Departure>={};
 try{const parsed=JSON.parse(raw||'null');if(parsed&&typeof parsed==='object')data=parsed}catch{/* Ignore a damaged loadout, keeping progression. */}
 const owned=activePlants.filter(id=>save.plants.includes(id));
 const starter=data.starter&&owned.includes(data.starter)?data.starter:'pea';
 const source=Array.isArray(data.reserves)?data.reserves:legacyPool.length?legacyPool:owned;
 const reserves=[...new Set(source)].filter(id=>id!==starter&&owned.includes(id)).slice(0,MAX_RESERVES);
 const stage=typeof data.stage==='number'&&Number.isInteger(data.stage)&&data.stage>=0&&data.stage<=save.unlocked?data.stage:0;
 return {stage,hero:data.hero&&heroIds.includes(data.hero)?data.hero:'dave',starter,reserves};
}

export function changeStarter(d:Departure,id:string,owned:string[]):Departure{
 if(id===d.starter||!activePlants.includes(id)||!owned.includes(id))return d;
 // A reserve and the starter trade positions. An outside pick only replaces the starter.
 const reserves=d.reserves.map(item=>item===id?d.starter:item);
 return {...d,starter:id,reserves};
}

export function editReserves(d:Departure,id:string,owned:string[],outgoing?:string):Departure{
 if(!activePlants.includes(id)||!owned.includes(id)||id===d.starter)return d;
 if(outgoing){
  if(d.reserves.includes(id)||!d.reserves.includes(outgoing))return d;
  return {...d,reserves:d.reserves.map(item=>item===outgoing?id:item)};
 }
 if(d.reserves.includes(id))return {...d,reserves:d.reserves.filter(item=>item!==id)};
 return d.reserves.length<MAX_RESERVES?{...d,reserves:[...d.reserves,id]}:d;
}

export function suggestReserves(starter:string,owned:string[]){
 const matches=Object.values(reactions).flatMap(rule=>
  rule.setup.includes(starter)?rule.finish:rule.finish.includes(starter)?rule.setup:[]);
 const order=[...matches,'ice','boomerang','pea','mushroom','cabbage',...activePlants];
 return [...new Set(order)].filter(id=>id!==starter&&owned.includes(id)).slice(0,5);
}

export function departurePool(d:Departure,owned:string[]){
 return [...owned.filter(id=>!activePlants.includes(id)),...d.reserves,d.starter];
}

export function reservePairs(d:Departure,owned:string[]){
 const roster=[d.starter,...d.reserves];
 return Object.values(reactions).flatMap(rule=>{
  const first=roster.find(id=>rule.setup.includes(id));
  // Peas need fire from either the starter evolution or a torchwood upgrade.
  const second=roster.find(id=>rule.finish.includes(id)&&(id!=='pea'||d.starter==='pea'||owned.includes('torchwood')));
  return first&&second?[{first,second,name:rule.name}]:[];
 });
}
