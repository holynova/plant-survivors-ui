import {activePlants,names} from './plants.ts';
import {audioWeights} from './audio-manifest.ts';

export const soundGroups:Record<string,Record<string,string>>={
 '敌人和预警':{
  windup:'敌人蓄力',rage:'敌人狂怒',summon:'召唤援军',boss:'首领登场',elite:'精英登场',
  chargeWarning:'冲锋预警',enemyShot:'敌方发射',swipe:'近身挥击',slam:'重击落地',hurt:'主角受伤',
 },
 '植物发射':Object.fromEntries(activePlants.map(id=>[id,names[id]])),
 '命中和连锁':{
  hit:'普通命中',armor:'护盾挡击',death:'敌人倒下',return:'回旋镖返程',bite:'吞咬',arc:'电弧跳跃',pulse:'能量脉冲',
  burst:'爆炸',splash:'果蔬溅射',smash:'砸地',shatter:'霜裂',steam:'蒸爆',chain:'引雷',
 },
 '拾取和成长':{
  pickup:'收集阳光',coin:'拾取金币',gem:'拾取钻石',treasure:'开启宝箱',heal:'恢复生命',level:'升级提示',upgrade:'选择强化',evolution:'武器进化',
 },
 '操作和结算':{step:'移动脚步',click:'按钮点击',shuffle:'刷新选卡',victory:'击败首领',defeat:'本局结束'},
};
export const revisedSounds=new Set([
 'windup','rage','summon','boss','laser','magnet','chain','enemyShot','treasure','coin','gem',
 'cherry','steam','ice','shatter','iceberg','evolution','arc','swipe',
 'armor','pulse','boomerang','return','starfruit','snapdragon','jalapeno',
]);
export const soundIds=Object.keys(audioWeights).filter(file=>file.endsWith('.wav')).map(file=>file.slice(0,-4));
export const MUTED_SOUNDS_KEY='garden-muted-sounds-v1';
export function parseMutedSounds(raw:string|null):string[]{
 try{
  const ids=JSON.parse(raw??'[]');
  return Array.isArray(ids)?soundIds.filter(id=>ids.includes(id)):[];
 }catch{return [];}
}
