import tokens from '../design/tokens.json' with {type:'json'};
/** Generated raster atlases; Canvas only positions/composites painted frames. */
export function artCell(c:CanvasRenderingContext2D,img:HTMLImageElement|undefined,index:number,cols:number,rows:number,x:number,y:number,w:number,h=w,angle=0,alpha=1){if(!img)return;const tw=img.width/cols,th=img.height/rows;c.save();c.translate(x,y);if(angle)c.rotate(angle);c.globalAlpha*=alpha;c.drawImage(img,index%cols*tw,Math.floor(index/cols)*th,tw,th,-w/2,-h/2,w,h);c.restore();}
export const projectileCell:Record<string,number>={pea:0,ice:1,fire:2,boomerang:3,mushroom:4,starfruit:5,cactus:6,bamboo:7,cabbage:8,kernel:9,melon:10,coconut:11,cabbagevolt:8,butter:12,laser:13,lightning:14,hostile:15};
export function effectRow(kind:string){return ['ice','iceberg'].includes(kind)?1:['cherry','jalapeno','snapdragon','potato','coconut','slam','dirt'].includes(kind)?2:['mushroom','lightning','cabbagevolt','magnet','wizard'].includes(kind)?3:0;}
export function rasterBurst(c:CanvasRenderingContext2D,img:HTMLImageElement|undefined,kind:string,age:number,x:number,y:number,size:number,alpha=1){if(age<0||age>.6)return;artCell(c,img,effectRow(kind)*4+Math.min(3,Math.floor(age/.6*4)),4,4,x,y,size,size,0,alpha*(1-age*.7));}

// Prepare a single high-contrast sheet per loaded atlas. Only the opaque body
// grows a contour, so faint trails do not turn into rectangular silhouettes.
const flightSheets=new WeakMap<HTMLImageElement,HTMLCanvasElement>();
export function flightSheet(img:HTMLImageElement){
 let sheet=flightSheets.get(img);
 if(sheet)return sheet;
 sheet=document.createElement('canvas');
 sheet.width=img.width;sheet.height=img.height;
 const c=sheet.getContext('2d')!;
 const mask=document.createElement('canvas');
 mask.width=img.width;mask.height=img.height;
 const m=mask.getContext('2d',{willReadFrequently:true})!;
 m.drawImage(img,0,0);
 const pixels=m.getImageData(0,0,img.width,img.height);
 for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>155?255:0;
 m.putImageData(pixels,0,0);
 m.globalCompositeOperation='source-in';
 for(const [radius,tint] of [[4,tokens.colors['forge-inset']],[1.55,tokens.colors['sun-light']]] as const){
  m.fillStyle=tint;m.fillRect(0,0,img.width,img.height);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   c.drawImage(mask,Math.cos(a)*radius,Math.sin(a)*radius);
  }
 }
 c.drawImage(img,0,0);
 c.drawImage(img,0,0);
 flightSheets.set(img,sheet);
 return sheet;
}
