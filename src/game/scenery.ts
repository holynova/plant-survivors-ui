import {poolGeometry} from './expedition.ts';

const propSizes=[55,85,45,40,62,137,62,146,93,64,48,184];
const nightDecor=[4,6,7,6]; // Only the actual crossing should look like a bridge.
export type Prop={x:number;y:number;index:number;size:number};
type View={stage:number;worldWidth:number;worldHeight:number;cameraX:number;cameraY:number;width:number;height:number};

/** Cell-local deterministic dressing; camera movement never changes world placement. */
export function nearbyProps(s:View):Prop[]{
  const result:Prop[]=[],cell=340;
  const basin=s.stage===1?poolGeometry(s):null;
  for(let gx=Math.floor((s.cameraX-180)/cell);gx<=Math.floor((s.cameraX+s.width+180)/cell);gx++){
    for(let gy=Math.floor((s.cameraY-180)/cell);gy<=Math.floor((s.cameraY+s.height+180)/cell);gy++){
      const n=((gx*73856093)^(gy*19349663))>>>0,x=gx*cell+80+n%160,y=gy*cell+80+(n>>>8)%160;
      if(x<80||y<80||x>s.worldWidth-80||y>s.worldHeight-80||Math.hypot(x-s.worldWidth/2,y-s.worldHeight/2)<130)continue;
      const variant=(n>>>16)%4,index=basin?nightDecor[variant]:s.stage*4+variant;
      const size=propSizes[index];
      if(basin&&Math.abs(x-basin.x)<basin.halfWidth+size/2+25&&Math.abs(y-basin.y)<basin.halfHeight+size+15)continue;
      result.push({x,y,index,size});
    }
  }
  return result;
}
