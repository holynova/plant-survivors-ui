import fs from 'node:fs/promises';import path from 'node:path';
const root=path.resolve('dist/client'),prefix='/plant-survivors-ui/';let checked=0;
async function check(from,uri){if(!uri||uri.startsWith('#')||/^(https?:|data:|mailto:)/.test(uri))return;const clean=decodeURIComponent(uri.split(/[?#]/)[0]);if(clean.startsWith('/')&&!clean.startsWith(prefix))throw Error(`Unprefixed production asset in ${from}: ${uri}`);const file=clean.startsWith(prefix)?path.join(root,clean.slice(prefix.length)):path.resolve(root,path.dirname(from),clean);if(!file.startsWith(root+path.sep)&&file!==root)throw Error(`Reference escapes production root: ${uri}`);try{const stat=await fs.stat(file);if(stat.isDirectory())await fs.access(path.join(file,'index.html'));checked++;}catch{throw Error(`Missing release reference in ${from}: ${uri}`)}}
for(const page of ['index.html','qa/index.html','qa/v09/index.html','qa/v10/index.html','qa/precision.html','qa/camp.html','qa/full-bleed.html','qa/combat.html']){const html=(await fs.readFile(path.join(root,page),'utf8')).replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/g,'$1</script>');for(const m of html.matchAll(/(?:src|href)="([^"#]+)"/g))await check(page,m[1]);}
for(const name of await fs.readdir(path.join(root,'assets')))if(name.endsWith('.css')){const css=await fs.readFile(path.join(root,'assets',name),'utf8');for(const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g))await check('assets/'+name,m[1]);}
const manifest=JSON.parse(await fs.readFile('src/game/asset-manifest.json'));for(const item of manifest){const file=path.join(root,'assets/game',item.path);if((await fs.stat(file)).size!==item.bytes)throw Error(`Runtime image missing or stale: ${item.path}`)}
const {audioWeights}=await import('../src/game/audio-manifest.ts');
for(const [file,bytes] of Object.entries(audioWeights)){
 const asset=path.join(root,'assets/game/audio',file);
 if((await fs.stat(asset)).size!==bytes)throw Error('Missing or stale audio: '+file);
}
for(const name of await fs.readdir(path.join(root,'assets'))){
 if(!/\.(js|css)$/.test(name))continue;
 const code=await fs.readFile(path.join(root,'assets',name),'utf8');
 if(code.includes(prefix+prefix.slice(1))||/(?<!\/plant-survivors-ui)\/assets\/game\//.test(code))throw Error('Incorrect game asset prefix in '+name);
}
const pkg=JSON.parse(await fs.readFile('package.json'));const html=await fs.readFile(path.join(root,'index.html'),'utf8');if(!html.includes(`name="application-version" content="v${pkg.version}"`))throw Error('Stale application-version metadata');
console.log(`Release references checked: ${checked}; runtime images: ${manifest.length}; audio files: ${Object.keys(audioWeights).length}; version: ${pkg.version}`);
