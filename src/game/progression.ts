import {plants,basePlants} from './plants.ts';
export const frames=[
 {id:'garden',name:'温室绿',price:0},
 {id:'frost',name:'霜蓝晶叶',price:12},
 {id:'bloom',name:'紫藤花语',price:20},
 {id:'solar',name:'日耀琥珀',price:30},
];
export function equipFrame(save:GardenSave,id:string):GardenSave{
 const frame=frames.find(f=>f.id===id);
 if(!frame||save.frame===id)return save;
 const owned=save.frames.includes(id);
 if(!owned&&save.gems<frame.price)return save;
 return {...save,frame:id,frames:owned?save.frames:[...save.frames,id],gems:save.gems-(owned?0:frame.price)};
}
export function exchangeGems(save:GardenSave):GardenSave{
 return save.gems>=3?{...save,gems:save.gems-3,coins:save.coins+45}:save;
}
export type GardenSave={version:2;frames:string[];frame:string;coins:number;gems:number;seeds:number;unlocked:number;best:number;plants:string[];upgrades:Record<string,number>;bank:{id:string;coins:number;gems:number};settled:string[]};
const number=(v:unknown,max=1e8)=>Math.min(max,Math.max(0,Math.floor(Number(v)||0)));
export const upgrades={vigor:{name:'厚实围裙',description:'每级永久生命 +8',max:5,coins:55,gems:0},magnetism:{name:'拾取手套',description:'每级永久拾取范围 +8',max:5,coins:45,gems:0},fortune:{name:'幸运钱袋',description:'每级金币掉落收益 +10%',max:3,coins:80,gems:1}};
export function parseSave(input:unknown):GardenSave{const d=input&&typeof input==='object'?input as Record<string,unknown>:{};const u=(d.upgrades||{}) as Record<string,unknown>,bank=(d.bank||{}) as Record<string,unknown>;const owned=frames.filter(f=>!f.price||(Array.isArray(d.frames)&&d.frames.includes(f.id))).map(f=>f.id);
 return {version:2,frames:owned,frame:typeof d.frame==='string'&&owned.includes(d.frame)?d.frame:'garden',coins:number(d.coins??d.seeds),gems:number(d.gems),seeds:number(d.seeds),unlocked:number(d.unlocked,2),best:number(d.best),plants:[...new Set([...basePlants,...(Array.isArray(d.plants)?d.plants.filter((id):id is string=>typeof id==='string'&&!!plants[id]):[])])],upgrades:Object.fromEntries(Object.entries(upgrades).map(([id,v])=>[id,number(u[id],v.max)])),bank:{id:typeof bank.id==='string'?bank.id:'',coins:number(bank.coins),gems:number(bank.gems)},settled:Array.isArray(d.settled)?d.settled.filter((s):s is string=>typeof s==='string').slice(-40):[]};}
export function bankLoot(save:GardenSave,run:{runId:string;coins:number;gems:number}){if(save.settled.includes(run.runId))return save;const same=save.bank.id===run.runId,coins=number(run.coins),gems=number(run.gems);return {...save,coins:save.coins+Math.max(0,coins-(same?save.bank.coins:0)),gems:save.gems+Math.max(0,gems-(same?save.bank.gems:0)),bank:{id:run.runId,coins:Math.max(coins,same?save.bank.coins:0),gems:Math.max(gems,same?save.bank.gems:0)}};}
export function recordMilestone(save:GardenSave,run:{runId:string;bossKills:number;stage:number;kills:number}){
 if(!run.bossKills||save.settled.includes(run.runId))return save;
 return {...save,unlocked:Math.max(save.unlocked,Math.min(2,run.stage+1)),best:Math.max(save.best,run.kills)};
}
export function settleRun(save:GardenSave,run:{runId:string;coins:number;gems:number;kills:number;stage:number;status:string;bossKills?:number}){if(save.settled.includes(run.runId))return save;const next=bankLoot(save,run);return {...next,best:Math.max(next.best,run.kills),unlocked:(run.status==='won'||(run.bossKills||0)>0)?Math.max(next.unlocked,Math.min(2,run.stage+1)):next.unlocked,settled:[...next.settled,run.runId].slice(-40)};}
export function cost(save:GardenSave,id:string){if(plants[id])return {coins:plants[id].coins,gems:plants[id].gems,owned:save.plants.includes(id)};const u=upgrades[id as keyof typeof upgrades];const level=save.upgrades[id]||0;return u?{coins:u.coins*(level+1),gems:u.gems*(level+1),owned:level>=u.max}:{coins:Infinity,gems:Infinity,owned:true};}
export function purchase(save:GardenSave,id:string):GardenSave{const c=cost(save,id);if(c.owned||save.coins<c.coins||save.gems<c.gems)return save;return {...save,coins:save.coins-c.coins,gems:save.gems-c.gems,plants:plants[id]?[...save.plants,id]:save.plants,upgrades:plants[id]?save.upgrades:{...save.upgrades,[id]:(save.upgrades[id]||0)+1}};}
