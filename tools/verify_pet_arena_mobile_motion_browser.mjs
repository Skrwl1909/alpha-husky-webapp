/** Actual Arena UI and exact app Lite bootstrap; only fixture state/history/replay reads. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.PET_ARENA_PLAYWRIGHT_MODULE??'playwright');
const root=process.env.PET_ARENA_QA_ROOT??fileURLToPath(new URL('../',import.meta.url));
const baseRef=process.env.PET_ARENA_BASE_REF;
if(baseRef)assert.match(baseRef,/^[a-f0-9]{7,40}$/);
const local=path=>readFile(resolve(root,path));
const load=(path,baseline)=>baseline
  ? execFileSync('git',['show',baseRef+':'+path],{cwd:root,maxBuffer:16*1024*1024})
  : local(path);
const boot=html=>[...String(html).matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function shouldUsePerfLite()'))?.[1];
const perf=boot(await local('index.html')), baselinePerf=baseRef&&boot(await load('index.html',true));
assert(perf,'actual application Lite bootstrap is required');
const doc=(base,mode)=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link id="petArenaStyles" rel="stylesheet" href="/css/pet_arena.css?${base}"><body><script>${base==='base'?baselinePerf:perf}</script><button id="open">Open Pet Arena</button><script src="/js/pet_sprite.js"></script><script src="/js/arena.js?${base}"></script><script>
const id='1234567890abcdef1234567890abcdef', mode='${mode}';
const row={battle:id,role:'attack',unranked:false,winner:'attacker'};
const attacker={species: ['nonatlas','base-nonatlas'].includes(mode)?'rustfang':'husky_alpha',archetype:'feral',level:8,maxHp:40};
const defender={species: 'icywolf_alpha',archetype:'mystic',level:10,maxHp:30};
const event=(who,dmg,playerHp,enemyHp,more={})=>({who,dmg,playerHp,enemyHp,playerHpMax:40,enemyHpMax:30,...more});
const receipt={...row,result:{winner:'attacker',reason:'ko',combatants:{attacker,defender},steps:[event('enemy',8,32,30),event('player',0,32,30,{dodged:true}),event('player',30,32,0,{crit:true})]}};
window.calls=[];
Arena.init({apiPost:async (path,body)=>{
 calls.push(path);
 if(path.endsWith('/state'))return {ok:true,pets:[{...attacker,id:'test'}],passives:[],selectedPetId:'test',equippedPetId:'test',freeLeft:1,available:true,rankingAvailable:true};
 if(path.endsWith('/defense'))return {ok:true,mode:'automatic',defense:null};
 if(path.endsWith('/history'))return {ok:true,history:[row]};
 if(path.endsWith('/replay'))return {ok:true,...receipt};
 throw Error('Fixture refused non-read path '+path)
}});
if(mode==='manual-lite')document.documentElement.classList.add('ah-perf-lite');
document.querySelector('#open').onclick=()=>Arena.open();
</script>`;
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost'),p=u.pathname,q=u.searchParams;
 try {
 if(p==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(doc(q.has('baseline')?'base':'local',q.get('mode')));}
 assert(/^\/(?:js\/(?:arena|pet_sprite)\.js|css\/pet_arena\.css|images\/[a-z0-9_./-]+\.webp)$/.test(p)&&!p.split('/').includes('..'));
 res.setHeader('content-type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'image/webp');
 res.end(await load(p.slice(1),q.has('base')));

 }catch{res.statusCode=404;res.end();}
}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
for(const [mode,baseline,width,mobile,prefers] of [['baseline',true,390,true,false],['base-nonatlas',true,390,true,false],['touch-320',false,320,true,false],['touch-390',false,390,true,false],['nonatlas',false,390,true,false],['touch-430',false,430,true,false],['reduced',false,390,true,true],['manual-lite',false,920,false,false],['standard',false,920,false,false]].filter(([,baseline])=>!baseline||baseRef)){
 const page=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,reducedMotion:prefers?'reduce':'no-preference'});
 const errors=[],atlases=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/motion-v2/'))atlases.push(r.url().split('/').at(-1));});
 await page.route('https://**/*',r=>r.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/?mode='+mode+(baseline?'&baseline':''));
 await page.getByRole('button',{name:'Open Pet Arena'}).click();
 await page.getByRole('button',{name:'Battle History',exact:true}).click();
 const replay=page.getByRole('button',{name:'Watch replay',exact:true});
 await replay.waitFor({timeout:4500});
 await page.evaluate(()=>{
  window.framesSeen=[];
  function snap(){
   const nodes=[...document.querySelectorAll('[data-actor] .pa-art')];
   if(nodes.length===2)framesSeen.push(nodes.map(n=>{
    const ct=getComputedStyle(n), phase=n.closest('[data-actor]').dataset.phase;
    return {phase,dx:ct.transform==='none'?0:new DOMMatrixReadOnly(ct.transform).m41,t:parseFloat(ct.translate)||0,visible:!!(n.querySelector('img')?.naturalWidth||n.querySelector('canvas')?.getClientRects().length)};
   }));
   if(!document.querySelector('[data-pa-result][data-outcome]'))requestAnimationFrame(snap);
  }
  requestAnimationFrame(snap);
 });
 await replay.click();
 const staticCase=baseline||prefers||mode==='manual-lite';
 if(staticCase){
  for(let i=0;i<3;i++)await page.locator('[data-pa-battle-action=step]').click();
 }
 await page.locator('[data-pa-result][data-outcome=victory]').waitFor({timeout:6500});
 const r=await page.evaluate(()=>{
  const peak=(s,phase)=>Math.max(0,...framesSeen.filter(f=>f[s].phase===phase&&f[s].visible).map(f=>Math.abs(f[s].dx)));
  const phases=[0,1].map(s=>Object.fromEntries(['attack','hurt','dodge'].map(x=>[x,peak(s,x)])));
  let recovery=[0,1].map(s=>framesSeen.some((f,i)=>Math.abs(f[s].dx)<.25&&framesSeen.slice(0,i).some(prev=>Math.abs(prev[s].dx)>5)));
  return {lite:document.documentElement.classList.contains('ah-perf-lite'),coarse:matchMedia('(pointer: coarse)').matches,phases,recovery,
    travel:framesSeen.some(f=>f.some(x=>Math.abs(x.t)>5)),calls,
    log:[...document.querySelectorAll('[data-pa-log] li')].map(e=>e.textContent),hp:[...document.querySelectorAll('[data-pa-hp]')].map(e=>e.textContent)};
 });
 console.log(mode,JSON.stringify({atlases,r,errors}));
 assert.deepEqual(errors,[]);assert.deepEqual(r.hp,['32 / 40 HP','0 / 30 HP']);assert.equal(r.log.length,3);assert(r.calls.every(x=>['state','defense','history','replay'].includes(x.split('/').at(-1))));
 if(mobile||mode==='manual-lite'){assert(r.lite);assert.deepEqual(atlases,[]);}
 if(staticCase){assert(r.phases.every(p=>Object.values(p).every(v=>v===0)));assert(!r.travel);}
 else if(mobile){assert(r.phases.every(p=>p.attack>=9),JSON.stringify(r.phases));assert(r.phases[0].hurt>=4&&r.phases[1].hurt>=4&&r.phases[1].dodge>=5);assert(r.recovery.every(Boolean));}
 if(mode==='standard'){assert.equal(atlases.length,2);assert(r.travel);}
 await page.close();
}
} finally {await browser.close();await new Promise(r=>server.close(r));}
