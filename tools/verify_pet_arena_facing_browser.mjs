/** Arena native facing, playback and authoritative fixture reads. Cloud responses are intercepted; no real battles. */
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
const row={battle:id,role:'attack',unranked:mode==='mixed',winner:'attacker'};
const attacker={species: mode==='mixed'?'armadrone_alpha':mode==='atlases'?'husky_alpha':'fracture_sentinel',archetype:'feral',level:8,maxHp:40};
const defender={species: mode==='mixed'?'rustfang':mode==='atlases'?'icywolf_alpha':'icywolf',archetype:'mystic',level:10,maxHp:30};
const event=(who,dmg,playerHp,enemyHp,more={})=>({who,dmg,playerHp,enemyHp,playerHpMax:40,enemyHpMax:30,...more});
const settle=[event('enemy',8,32,30),event('player',0,32,30,{dodged:true}),event('player',30,32,0,{crit:true})];
const named=(pet,name)=>({...pet,name,image:pet.species==='fracture_sentinel'?'https://res.cloudinary.com/dnjwvxinh/image/upload/v1779700496/pets/fracture_sentinel_pet.png':undefined});
const receipt={...row,result:{winner:'attacker',reason:'ko',combatants:{attacker,defender},steps:settle}};
window.calls=[];
let livePoll=0;
Arena.init({apiPost:async (path,body)=>{
 calls.push(path);
 if(path.endsWith('/state')){
   const model={ok:true,pets:[{...attacker,id:'test'}],passives:[],selectedPetId:'test',equippedPetId:'test',freeLeft:1,available:true,rankingAvailable:true};
   if(mode==='live')return livePoll++===0?{...model,queue:{id:'q',petId:'test',practiceIn:20,wager:0}}:{...model,battle:{id,mode:'ranked',outcome:'victory',reason:'ko',player:named(attacker,'Fracture Sentinel'),opponent:named(defender,'Icy Wolf'),events:settle.map(e=>({actor:e.who==='enemy'?'opponent':'player',damage:e.dmg,critical:!!e.crit,dodge:!!e.dodged,playerHp:e.playerHp,opponentHp:e.enemyHp}))}};
   return model;
 }
 if(path.endsWith('/defense'))return {ok:true,mode:'automatic',defense:null};
 if(path.endsWith('/history'))return {ok:true,history:[row]};
 if(path==='/webapp/arena/replay')return {ok:true,data:{p1:named(defender,'Icy Wolf'),p2:named(attacker,'Fracture Sentinel'),p1_uid:'f',p2_uid:'p',winner_uid:'p',you_are_p1:false,winner_reason:'ko',steps:settle.map(e=>({...e,who:e.who==='player'?'enemy':'player',playerHp:e.enemyHp,enemyHp:e.playerHp}))}};
 if(path.endsWith('/replay'))return {ok:true,...receipt};
 throw Error('Fixture refused non-read path '+path)
}});
if(mode==='manual-lite')document.documentElement.classList.add('ah-perf-lite');
document.querySelector('#open').onclick=()=>Arena.open(mode==='legacy'?{battleId:id}:{});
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
const assertFacing = (frame, expected) => {
  assert.deepEqual(frame.facing,expected);
  assert.deepEqual(frame.wrap,[false,false]);
};
const snapshot = () => {
  const units=[...document.querySelectorAll('.pa-arena-view [data-actor]')];
  const mirror = node => getComputedStyle(node).transform!=='none' && new DOMMatrixReadOnly(getComputedStyle(node).transform).a<0;
  return {
    facing:units.map(a=>{const art=a.querySelector('.pa-art'), v=art.querySelector('canvas[style*="display: block"]')||art.querySelector('img'); return v && mirror(v);}),
    wrap:units.map(a=>mirror(a.querySelector('[data-pet-sprite]')||a)),
    nodes:units.map(a=>a.querySelector('.pa-art canvas[style*="display: block"]')?'canvas':a.querySelector('img')?.naturalWidth?'portrait':null),
    phase:units.map(a=>a.dataset.phase||null),
    role:units.map(a=>a.dataset.recordedRole||null),
    move:units.map(a=>{const s=getComputedStyle(a.querySelector('.pa-art'));return (s.transform==='none'?0:new DOMMatrixReadOnly(s.transform).m41)+(parseFloat(s.translate)||0);}),
    contact:document.querySelector('.pa-contact')?.dataset.side||null,
    cue:document.querySelector('[data-pa-strike-cue]')?.dataset.side||null,
    count:document.querySelector('[data-pa-event-count]')?.textContent||'',
  };
};
const cloud=process.env.PET_ARENA_FACING_CLOUD_DIR;
const capture=process.env.PET_ARENA_FACING_CAPTURE_DIR;
try {
  for(const [mode,width,mobile,baseline] of [
    ['ranked',390,true,true],['ranked',320,true,false],['ranked',390,true,false],['ranked',430,true,false],
    ['mixed',390,true,false],['legacy',390,true,false],['live',390,true,false],['atlases',920,false,false]
  ].filter(row=>(!row[3]||baseRef)&&(!capture||row[0]==='ranked'&&row[1]===390))){
    const page=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
    await page.route('https://**/*',async route=>{
      const p=new URL(route.request().url()).pathname;
      if(!p.includes('/pets/'))return route.abort();
      const name=p.split('/').at(-1);
      if(cloud && /^(fracture_sentinel_pet|armadrone_alpha)\.png$/.test(name)){
        const file=resolve(cloud,name==='armadrone_alpha.png'?'cloud/'+name:name); return route.fulfill({path:file,contentType:'image/png'});
      }
      // Offline CI uses a decoded placeholder only for CDN transport. Exact
      // source pixels are loaded for local visual review via the optional directory.
      return route.fulfill({body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><path d="M20 80h110v40H20z" fill="#ddd"/></svg>',contentType:'image/svg+xml'});
    });
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/?mode='+mode+(baseline?'&baseline':''));
    await page.getByRole('button',{name:'Open Pet Arena'}).click();
    if(mode!=='legacy'&&mode!=='live'){
      await page.getByRole('button',{name:'Battle History',exact:true}).click();
      await page.getByRole('button',{name:'Watch replay',exact:true}).click();
    }
    const combat=page.locator('.pa-arena-view');
    await combat.waitFor({timeout:8000});
    await page.waitForFunction(()=>[...document.querySelectorAll('.pa-actor .pa-art')].length===2&&[...document.querySelectorAll('.pa-actor .pa-art')].every(a=>[...a.querySelectorAll('img,canvas')].some(n=>n.naturalWidth||n instanceof HTMLCanvasElement&&n.getClientRects().length)));
    const expected=baseline?[false,true]:mode==='mixed'?[false,false]:[true,false];
    const frames=[];
    for(let i=0;i<78;i++){
      const f=await page.evaluate(snapshot);frames.push(f);
      if(capture&&mode==='ranked'&&width===390&&i<48)await page.screenshot({path:resolve(capture,(baseline?'before-':'after-')+String(i).padStart(3,'0')+'.png')});
      if(!capture&&f.phase.includes('defeat'))break;
      await page.waitForTimeout(45);
    }
    const result=await page.evaluate(()=>({hp:[...document.querySelectorAll('[data-pa-hp]')].map(n=>n.textContent), log:[...document.querySelectorAll('[data-pa-log] li')].map(n=>n.textContent),outcome:document.querySelector('[data-pa-result]').dataset.outcome,calls}));
    assert.deepEqual(errors,[]);
    assert.deepEqual(result.hp,['32 / 40 HP','0 / 30 HP']);
    assert.equal(result.outcome,'victory');
    assert.equal(result.log.length,3);
    assert.match(result.log[1],/dodged/);assert.match(result.log[2],/Critical/);
    assert(result.calls.every(x=>['state','defense','history','replay'].includes(x.split('/').at(-1))));
    assert(frames.some(f=>f.phase.includes('defeat')));
    if(!baseline){
      frames.filter(f=>f.nodes.every(Boolean)).forEach(f=>assertFacing(f,expected));
      assert(frames.some(f=>f.move[0]>5&&(mobile?f.phase[0]==='attack':['preparing','source'].includes(f.role[0]))));
      assert(frames.some(f=>f.move[1]<-5&&(mobile?f.phase[1]==='attack':['preparing','source'].includes(f.role[1]))));
      assert(frames.some(f=>f.cue==='player'));
      assert(frames.some(f=>f.cue==='opponent'));
      if(mobile)assert(frames.some(f=>f.phase[1]==='dodge'));
      else assert(frames.some(f=>f.nodes.every(node=>node==='canvas')&&f.contact==='opponent'));
      await page.waitForTimeout(480);
      assert((await page.evaluate(snapshot)).move.every(x=>Math.abs(x)<1));
    } else assert.deepEqual(frames.at(-1).facing,expected);
    console.log(mode,width,baseline?'BASE':'PASS',JSON.stringify(result));
    await page.close();
  }
} finally {await browser.close();await new Promise(r=>server.close(r));}
