import{execFileSync,spawnSync}from'node:child_process';import{resolve}from'node:path';import{mkdir}from'node:fs/promises';
const dir=resolve(process.env.GARDEN_QA_REPORT||'docs/reports/mobile'),url=process.env.GARDEN_QA_URL||'http://127.0.0.1:5204/';await mkdir(dir,{recursive:true});
const ego=code=>{
 const task=spawnSync('ego-browser',['nodejs'],{input:code,encoding:'utf8',timeout:90000,maxBuffer:2e6});
 const output=[task.stdout,task.stderr].filter(Boolean).join('\n');
 if(task.error||task.status!==0)throw Error(output||task.error?.message);
 return output;
};
let space=Number(process.env.GARDEN_QA_SPACE),owned=!space;if(owned){const out=ego(`console.log('SPACE_ID='+(await createTaskSpace('Garden performance regression')).spaceId)`);space=Number(out.match(/SPACE_ID=(\d+)/)?.[1]);}
let label=JSON.stringify(process.env.GARDEN_QA_PAGE||'p1');
try{
 if(owned){
  const result=ego(`const t=await useTaskSpace(${space});const p=await t.newPage();await p.goto(${JSON.stringify(url)});console.log('LABEL='+p.label)`);
  label=JSON.stringify(result.match(/LABEL=(p\d+)/)[1]);
 }
 for(const rate of [1,4])for(const name of ['normal','ceiling','extreme'])console.log(ego(`
const p=(await taskSpace(${space})).page(${label});await p.cdp('Emulation.setCPUThrottlingRate',{rate:1});await p.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await p.goto(${JSON.stringify(url)});await p.waitForFunction(()=>!document.querySelector('.loading-screen'),undefined,{timeout:25000});await p.click('.camp-actions .gold');if(await p.evaluate(()=>!!document.querySelector('.new-run')))await p.click('.new-run .gold');await p.waitForSelector('canvas');await p.cdp('Emulation.setCPUThrottlingRate',{rate:${rate}});
await p.evaluate(name=>{window.__benchResult=null;window.__gardenQA.benchmark(name).then(r=>window.__benchResult=r)},${JSON.stringify(name)});await p.waitForFunction(()=>window.__benchResult,undefined,{timeout:25000});const r=await p.evaluate(()=>window.__benchResult);r.cpuRate=${rate};const fs=await import('node:fs/promises'),file=${JSON.stringify(dir+'/optimized'+(rate===4?'-4x':'')+'.json')};let rows=[];try{rows=JSON.parse(await fs.readFile(file,'utf8'))}catch{}rows=rows.filter(x=>x.name!==r.name);rows.push(r);await fs.writeFile(file,JSON.stringify(rows,null,2));await p.cdp('Emulation.setCPUThrottlingRate',{rate:1});${rate===1?`await p.screenshot({path:${JSON.stringify(dir+'/stress-'+name+'.png')}});`:''}console.log({name:r.name,cpu:r.cpuRate,samples:r.samples,work:r.work,frame:r.frame});
`));}finally{if(!owned)ego(`const p=(await taskSpace(${space})).page(${label});await p.cdp('Emulation.setCPUThrottlingRate',{rate:1});`);if(owned)ego(`await (await taskSpace(${space})).finish({keep:[]});`);}
if(!process.env.GARDEN_QA_REPORT)execFileSync(process.execPath,['scripts/mobile-report.mjs'],{stdio:'inherit'});
const {readFile}=await import('node:fs/promises');const all=[...JSON.parse(await readFile(dir+'/optimized.json','utf8')),...JSON.parse(await readFile(dir+'/optimized-4x.json','utf8'))];if(all.some(r=>!r.valid||r.work.p95>33.3)){console.error('Performance limits exceeded or sampling incomplete; inspect report.');process.exitCode=1;}
