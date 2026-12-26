// Runs on a staged or deployed build. Never injects a fixture or uses a personal save.
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {audioWeights} from '../src/game/audio-manifest.ts';

const url=new URL(process.argv[2]);
const version=JSON.parse(readFileSync('package.json')).version;
const images=JSON.parse(readFileSync('src/game/asset-manifest.json'));
const out=process.env.GARDEN_QA_REPORT||'.artifacts/reap/staged';
mkdirSync(out,{recursive:true});
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync(mac)?mac:undefined),
 proxy:process.env.GARDEN_PROXY?{server:process.env.GARDEN_PROXY}:undefined});
const errors=[],received=new Set();
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 p.setDefaultTimeout(10000);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('response',res=>{
  if(!res.url().startsWith(url.origin+'/'))return;
  if(!res.ok()&&res.status()!==304)errors.push(res.status()+' '+res.url());
  if(res.ok())received.add(new URL(res.url()).pathname);
 });
 // Playwright routing disables browser caching, which can cause 166 fresh
 // asset requests on every reload. Block analytics without changing HTTP cache.
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Network.enable');
 await cdp.send('Network.setBlockedURLs',{urls:['*://cloud.umami.is/*']});
 let cacheHits=0;
 cdp.on('Network.requestServedFromCache',()=>cacheHits++);
 const tap=q=>p.locator(q).tap();
 const ready=async()=>{
  await p.locator('.camp-actions .gold').waitFor({timeout:25000});
  await p.locator('.loading-screen').waitFor({state:'detached',timeout:25000});
 };
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:25000});await ready();
 assert.ok((await p.locator('.game-meta').innerText()).includes('v'+version));
 assert.equal(await p.evaluate(()=>!!window.__gardenQA),false);
 const missing=[...images.map(i=>i.path),...Object.keys(audioWeights).map(f=>'audio/'+f)]
  .filter(f=>!received.has(url.pathname+'assets/game/'+f));
 assert.deepEqual(missing,[]);
 await p.screenshot({path:out+'/camp.png',scale:'css'});
 await tap('.choose-seed');
 await tap('.prepare-footer button');
 await p.locator('canvas').waitFor();
 const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:480,id:1}]:[]});
 for(const [a,b] of [[72,125],[320,267]]){
  await touch('touchStart',a);await touch('touchMove',b);
  await p.waitForSelector('canvas[data-moving="true"]');
  await touch('touchEnd');
  await p.waitForSelector('canvas[data-moving="false"]');
 }
 assert.equal(await p.locator('.garden-app img').evaluateAll(list=>list.filter(img=>!img.naturalWidth).length),0);
 await p.screenshot({path:out+'/battle.png',scale:'css'});
 await tap('[aria-label="暂停战斗"]');await tap('.resume-run');
 await tap('[aria-label="暂停战斗"]');await p.locator('.pause-modal').waitFor();
 await p.reload({waitUntil:'domcontentloaded'});await ready();await tap('.continue-run');
 await p.locator('.pause-modal').waitFor();
 await tap('.pause-tabs button:last-child');await tap('.forge-retreat');await tap('.forge-abandon .gold');
 await p.getByText('已主动撤退',{exact:true}).waitFor();
 await p.goto(new URL('?sounds=1',url).href,{waitUntil:'domcontentloaded'});
 await p.locator('.sound-review').waitFor();await p.locator('.loading-screen').waitFor({state:'detached',timeout:25000});
 assert.equal(await p.locator('.sound-row').count(),59);
 const first=p.locator('.sound-switch').first();
 await first.tap();assert.equal(await first.getAttribute('aria-checked'),'false');
 await tap('.sound-done');
 assert.equal(await p.locator('.continue-run').count(),0);
 await tap('[aria-label="解锁植物"]');await tap('.shop-tabs button:nth-child(3)');
 assert.equal(await p.locator('.forge-shop-row[data-frame]').count(),4);
 assert.deepEqual(errors,[]);
 const report={url:url.href,version,images:images.length,audio:Object.keys(audioWeights).length,
  cacheHits,dualTouchMovement:true,pauseAndResume:true,savedCheckpoint:true,retreat:true,frames:true,soundSwitch:true,errors};
 writeFileSync(out+'/result.json',JSON.stringify(report,null,2));console.log(report);
} catch(e){console.error(errors.slice(0,10),received.size);throw e}
finally{await browser.close()}
