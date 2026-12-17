import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PET_ARENA_PLAYWRIGHT_MODULE??'playwright');
const originals=process.env.ORIGINALS??process.cwd();
const app=process.env.CANDIDATE??'.';
const portrait='/images/pet_motion/v2/icywolf-master-1.webp';
const alpha='/images/pet_progression/v1/icywolf_alpha.webp';
const html=`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><script src="/js/pet_sprite.js"></script><script src="/js/adopt.js" defer></script><script src="/js/mypets.js" defer></script><script src="/js/arena.js" defer></script><button id=open>Arena fixture</button>`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 try{
  if(path==='/')return res.end(html);
  assert.match(path,/^\/(?:js\/(?:arena|mypets|pet_sprite|adopt)\.js|css\/(?:pet_arena|mypets)\.css|images\/[a-z0-9_./-]+\.webp)$/);assert(!path.includes('..'));
  res.setHeader('content-type',path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'image/webp');
  let bytes;try{bytes=await readFile(app+path)}catch{bytes=await readFile(originals+path)}
  res.end(bytes);
 }catch{res.statusCode=404;res.end()}
}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 for(const [identity,expect,fail] of [[{type:'icywolf',pet_key:'icywolf'},portrait,false],[{type:'icywolf_pet'},portrait,false],[{species:'icywolf',type:'icywolf_alpha'},'/old.png',false],[{type:'icywolf_alpha'},alpha,false],[{name:'Icy Wolf'},'/old.png',false],[{type:'icywolf'},'/old.png',true]]){
  const page=await browser.newPage({viewport:{width:390,height:844}}), hits=[];
  await page.route('**/old.png',r=>r.fulfill({contentType:'image/webp',path:originals+alpha}));
  if(fail) await page.route('**'+portrait,r=>r.abort());
  page.on('request',r=>hits.push(new URL(r.url()).pathname));
  const row={id:'p',pet_id:'p',name:'Icy Wolf',level:10,img:expect===alpha?origin+alpha:origin+'/old.png',...identity};
  if(expect===portrait) Object.assign(row,{spriteSheetUrl:origin+'/legacy.webp',sprite:{frameW:192,frameH:192,cols:8,rows:{idle:0}}});
  await page.exposeFunction('api',async url=>{ if(url==='/webapp/pets/state')return {ok:true,pets:{activePetId:'p',pets:{p:row}}}; if(url==='/webapp/player/title/state')return {ok:true}; throw Error(url) });
  await page.goto(origin); await page.evaluate(()=>{MyPets.init({apiPost:window.api});return MyPets.open()});
  const img=page.locator('.den-hero .den-art img');await img.waitFor();
  await img.evaluate((e,path)=>new Promise((resolve,reject)=>{const t=setInterval(()=>{if(e.naturalWidth&&new URL(e.src).pathname===path){clearInterval(t);clearTimeout(end);resolve()}},20);const end=setTimeout(()=>{clearInterval(t);reject(Error('unexpected '+e.src))},4000)}),expect);
  assert(!hits.includes('/legacy.webp')); console.log('DEN',identity,expect);await page.close();
 }
 for (const [type, expected, fail] of [['icywolf',portrait,false],['icywolf_alpha','/old.png',false],['icywolf','/old.png',true]]) {
  const page=await browser.newPage({viewport:{width:390,height:844}}), hits=[];
  await page.route('**/old.png',r=>r.fulfill({contentType:'image/webp',path:originals+alpha}));
  if(fail) await page.route('**'+portrait,r=>r.abort());
  page.on('request',r=>hits.push(new URL(r.url()).pathname));
  const offer={petType:type,name:'Catalog companion',img:origin+'/old.png'};
  if(type==='icywolf') Object.assign(offer,{spriteSheetUrl:origin+'/legacy.webp',sprite:{frameW:192,frameH:192,cols:8,rows:{idle:0}}});
  await page.exposeFunction('api',async url=>{assert.equal(url,'/webapp/adopt/state');return {ok:true,offers:{bones:[offer]}}});
  await page.goto(origin); await page.evaluate(()=>{Adopt.init({apiPost:window.api});return Adopt.open()});
  const card=page.getByRole('button',{name:/View Catalog companion/});
  await card.click();
  const art=page.locator('.adopt-detail-art img');
  await art.waitFor();
  await art.evaluate((e,path)=>new Promise((resolve,reject)=>{const t=setInterval(()=>{if(e.naturalWidth&&new URL(e.src).pathname===path){clearInterval(t);clearTimeout(end);resolve()}},20);const end=setTimeout(()=>{clearInterval(t);reject(Error('unexpected '+e.src))},4000)}),expected);
  assert(!hits.includes('/legacy.webp')); console.log('ADOPTION',type,expected);await page.close();
 }
 for(const [species,wanted] of [['icywolf',portrait],['icywolf_pet',portrait],['icywolf_alpha',alpha],['unknown_species',null]]){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const seen=[];
  page.on('request',r=>seen.push(new URL(r.url()).pathname));
  await page.route('https://**/*',r=>r.abort());
  await page.goto(origin);
  await page.evaluate(species=>{
   const id='1234567890abcdef1234567890abcdef';
   const row={battle:id,role:'attack',unranked:false,winner:'attacker'};
   const attacker={species:'husky_alpha',archetype:'feral',level:8,maxHp:40};
   const defender={species,archetype:'mystic',level:10,maxHp:30};
   const step={who:'player',dmg:30,playerHp:40,enemyHp:0,playerHpMax:40,enemyHpMax:30};
   const receipt={...row,result:{winner:'attacker',reason:'ko',combatants:{attacker,defender},steps:[step]}};
   const rival={rival:'a'.repeat(32),revision:'b'.repeat(32),species,archetype:'mystic',level:10,stats:{}};
   window.calls=[];
   Arena.init({apiPost:async(path)=>{
    calls.push(path);
    if(path.endsWith('/state'))return {ok:true,pets:[{...attacker,id:'test'}],passives:[],selectedPetId:'test',equippedPetId:'test',freeLeft:1,available:true,rankingAvailable:true};
    if(path.endsWith('/defense'))return {ok:true,mode:'automatic',defense:null};
    if(path.endsWith('/discover'))return {ok:true,rivals:[rival],partial:false,nextCursor:null};
    if(path.endsWith('/preview'))return {ok:true,...rival,attackerRevision:'e'.repeat(64),ranked:{available:true,expiresAt:Math.floor(Date.now()/1000)+30,ticket:'c'.repeat(80)}};
    if(path.endsWith('/history'))return {ok:true,history:[row]};
    if(path.endsWith('/replay'))return {ok:true,...receipt};
    throw Error('refused write '+path)
   }});
   return Arena.open();
  },species);
  await page.getByRole('button',{name:'Find opponent',exact:true}).click();
  await page.getByRole('button',{name:'Browse anonymous companions',exact:true}).click();
  await page.getByRole('button',{name:'Check ranked challenge',exact:true}).click();
  const preview=page.locator('section').filter({has:page.locator('[data-pa-challenge-preview]')}).locator('[data-pa-challenge-art]');
  if(wanted){
    const image=preview.locator('img'); await image.waitFor();
    assert.equal(new URL(await image.getAttribute('src'),origin).pathname,wanted);
  } else await preview.locator('.pa-art-fallback').waitFor();
  assert.equal(await page.getByRole('button',{name:'Start ranked battle',exact:true}).count(),1);
  await page.getByRole('button',{name:'Battle History',exact:true}).click();
  await page.getByRole('button',{name:'Watch replay',exact:true}).click();
  const art=page.locator('[data-actor=opponent] .pa-art');
  if(wanted){const img=art.locator('img');await img.waitFor();assert.equal(new URL(await img.getAttribute('src'),origin).pathname,wanted);assert(await img.evaluate(e=>e.decode().then(()=>e.naturalWidth>0)));}
  else await art.locator('.pa-art-fallback').waitFor();
  await page.locator('[data-pa-battle-action=step]').click();
  await page.locator('[data-pa-result][data-outcome=victory]').waitFor();
  assert.deepEqual(await page.locator('[data-pa-hp]').allTextContents(),['40 / 40 HP','0 / 30 HP']);
  assert(!seen.some(p=>p.includes('/motion-v2/')));
  assert((await page.evaluate(()=>calls)).every(p=>['state','defense','discover','preview','history','replay'].includes(p.split('/').at(-1))));
  console.log('ARENA PREVIEW/HISTORY/REPLAY',species,wanted); await page.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
