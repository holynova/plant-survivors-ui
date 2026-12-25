// Rebuild the shipping atlas and repeating surfaces from the original painted sheets.
import sharp from 'sharp';
import {writeFile} from 'node:fs/promises';
const source = name => 'assets/source-orchard/' + name + '.png';
const target = name => 'public/assets/game/release/orchard-' + name + '.webp';
const clear = {r:0,g:0,b:0,alpha:0};
const icons = ['book','growth','pot','map','gear','heart','coin','gem','shield'];

async function cut(sheet, xs, ys, index, size) {
  const col=index%(xs.length-1), row=Math.floor(index/(xs.length-1));
  const left=xs[col], top=ys[row], width=xs[col+1]-left, height=ys[row+1]-top;
  const raw={width,height,channels:4};
  const pixels=await sharp(source(sheet)).extract({left,top,width,height}).raw().toBuffer();
  let l=width,r=0,t=height,b=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const a=(y*width+x)*4+3;
    if(pixels[a]<16)pixels[a]=0;
    if(pixels[a]<48)continue;
    l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y);
  }
  return sharp(pixels,{raw}).extract({left:l,top:t,width:r-l+1,height:b-t+1})
    .resize(size,size,{fit:'inside'}).png().toBuffer({resolveWithObject:true});
}
for(const [i,id] of icons.entries()){
  const {data}=await cut('icons',[0,410,833,1254],[0,419,816,1254],i,116);
  await sharp(data).resize(120,120,{fit:'contain',background:clear,withoutEnlargement:true})
    .webp({quality:91,alphaQuality:100}).toFile(target(id));
}

const layers=[], metadata=[];
for(let i=0;i<16;i++){
  // The greenhouse finial and beacon extend slightly into adjacent rows.
  const xs=[0,317,615,914,1254], ys=[0,308, i%4===3?602:619,i%4===2?916:926,1254];
  const {data,info:{width,height}}=await cut('props',xs,ys,i,112);
  layers.push({input:data,left:128*(i%4)+Math.round((128-width)/2),top:128*Math.floor(i/4)+116-height});
  metadata.push({anchor:116/128,width:width/128,height:height/128});
}
await sharp({create:{width:512,height:512,channels:4,background:clear}}).composite(layers)
  .webp({quality:91,alphaQuality:100}).toFile(target('props'));
await writeFile('src/game/orchard-anchors.json',JSON.stringify(metadata,null,2)+'\n');

// Overlap the opposite edges in both axes. The corners receive all four samples.
// A roof period spans eight columns and ten courses of shingles.
const surfaces=[
  ['grass',448,550,550,[78,134,47],.67],
  ['night',448,550,550,[24,63,64],.63],
  ['roof',384,546,548,[113,65,47],.54],
  ['pond',320,550,550,[16,97,110],.79],
];
function blend(offset,overlap){
  const t=Math.min(1,offset/overlap);
  return t*t*(3-2*t);
}
for(const [i,[name,size,width,height,shade,contrast]] of surfaces.entries()){
  const side=619, left=(i%2)*627+4, top=Math.floor(i/2)*627+4;
  const pixels=await sharp(source('terrain')).extract({left,top,width:side,height:side}).raw().toBuffer();
  const out=Buffer.alloc(width*height*3);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const fx=blend(x,side-width), fy=blend(y,side-height);
    const sample=(u,v,k)=>pixels[(v*side+u)*3+k];
    const row=(v,k)=>fx===1?sample(x,v,k):fx*sample(x,v,k)+(1-fx)*sample(x+width,v,k);
    for(let k=0;k<3;k++){
      const value=fy===1?row(y,k):fy*row(y,k)+(1-fy)*row(y+height,k);
      out[(y*width+x)*3+k]=Math.round(value*contrast+shade[k]*(1-contrast));
    }
  }
  await sharp(out,{raw:{width,height,channels:3}}).resize(size,size,{fit:'fill'})
    .webp({quality:83}).toFile(target(name));
}
