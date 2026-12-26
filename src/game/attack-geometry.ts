// Shared by damage resolution and ground telegraphs. Units are world pixels.
const boomerangSpeed=250,boomerangTurn=.48;
// Include the target radius and a small allowance for enemies walking into the arc.
export const attackGeometry={boomerangSpeed,boomerangTurn,boomerangReach:boomerangSpeed*boomerangTurn+24,bossRadius:72,eliteRadius:50,normalRadius:32,chargeSpeed:280,chargeDuration:.72,chargeRadius:35,chargeWindup:.85,magnetRadius:235,laserLength:420,fireLength:330,fireHalfWidth:32,coneRadius:145,coneHalfAngle:Math.PI*.32};
export function impactRadius(e:{boss:boolean;elite?:string}){return e.boss?attackGeometry.bossRadius:e.elite?attackGeometry.eliteRadius:attackGeometry.normalRadius;}

// Preview and launch use the same locked aim, spread and projectile lifetime.
export const castTime=(kind:string)=>kind==='boss-mech'?.9:.65;
export function rangedVolley(e:{kind:string;x:number;y:number;aimX?:number;aimY?:number;enraged?:boolean}){
 const marsh=e.kind==='boss-marsh',mech=e.kind==='boss-mech',jet=e.kind==='jetpack';
 const radial=marsh&&e.enraged;
 const count=marsh?(radial?12:5):mech?(e.enraged?5:3):jet?2:1;
 const spacing=radial?2*Math.PI/count:mech?.14:.24;
 const aim=Math.atan2((e.aimY??e.y)-e.y,(e.aimX??e.x)-e.x);
 const speed=mech?220:jet?185:125;
 return {count,speed,life:4,angle:(i:number)=>radial?i*Math.PI*2/count:aim+(i-(count-1)/2)*spacing};
}
