import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';

const assets = 'images/pet_arena/motion-v2';
const content = new URL('.',import.meta.url);
const tape = JSON.parse(await readFile(new URL('replay-fixture.json',content),'utf8'));
const manifest = JSON.parse(await readFile(new URL('manifest.json',content),'utf8'));
const budget = [0,0];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
for(const [key,entry] of Object.entries(manifest)) {
 const a=await readFile(`${assets}/${key}-1.webp`);
 assert.equal(sha(a),entry.atlas_sha256);
 assert.equal(sha(await readFile(`images/pet_progression/v1/${key}.webp`)),entry.source_sha256);
 assert.equal(a.length,entry.bytes); budget[0]+=a.length;
 budget[1]+=entry.texture[0]*entry.texture[1]*4;
}
assert.ok(budget[0]<600_000); assert.ok(budget[1]<12_000_000);
const baseline = '666dc6d23d2bb3ab17a914cc8dfc5daa39554184';
const paths = ['js/boot_loaders.js','js/arena.js','css/pet_arena.css','js/pet_sprite.js'];
const old = Object.fromEntries(paths.map(path=>[path,execFileSync('git',['show',baseline+':'+path])]));
const here = resolve('.');
const writes=[], atlasHits = [];
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui,sans-serif;background:#17273a;color:white}</style><div id="app"><button id="open">Open Arena</button></div>
<script src="/js/boot_loaders.js"></script><script>
window.AHBootLoaders.init({apiPost: async (path,body) => {
 const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return r.json();
}});
document.querySelector("#open").onclick=async()=>{await window.ensureArenaLoaded();await window.Arena.open()};
</script>`;
const model = {ok:true,pets:[{...tape.player,id:'fixture-pet'}],selectedPetId:'fixture-pet',equippedPetId:'fixture-pet',freeLeft:0,passives:[],lastBattle:tape};
const types={'.js':'application/javascript','.css':'text/css','.webp':'image/webp'};
const start = tag => new Promise((ok,fail)=>{
 const server = createServer(async (req,res)=>{
   const path = new URL(req.url,'http://localhost').pathname.slice(1);
   if(path==='') return res.writeHead(200,{'content-type':'text/html'}).end(html);
   if(path==='webapp/pet-arena/state') {
     // Synthetic negative identity case only. HP, accepted tape and receipt do not change.
     let response = model;
     if(tag==='mixed') response={...model,lastBattle:{...tape,opponent:{...tape.opponent,species:'default_alpha',
       pet_key:'default_alpha',icon:'/images/pet_progression/v1/default_alpha.webp'}}};
     return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(response));
   }
   if(path.startsWith('webapp/')) {writes.push(path);return res.writeHead(500).end('{}');}
   if(path.startsWith(assets+'/')) {atlasHits.push([tag,path]);if(tag==='failure')return res.writeHead(404).end();}
   const full=resolve(here,path);
   if(!full.startsWith(here+'/'))return res.writeHead(404).end();
   try {const b=tag==='before'&&old[path]||await readFile(full);res.writeHead(200,{'content-type':types[extname(path)]||'application/octet-stream'}).end(b);}
   catch {res.writeHead(404).end();}
 });
 server.on('error',fail);
 server.listen(0,'127.0.0.1',()=>ok(server));
});
const out=process.env.COMPANION_MOTION_REVIEW;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PET_ARENA_CHROMIUM,args:['--no-sandbox']});
const results={};
try {
 for(const [tag,width] of [['before',390],['after',390],['reduced',320],['lite',430],['failure',360],['mixed',390]]) {
   const server=await start(tag);
   const page=await browser.newPage({viewport:{width,height:844}, reducedMotion:tag==='reduced'?'reduce':'no-preference',hasTouch:true,isMobile:true});
   try {
     page.setDefaultTimeout(7000);
     if(tag==='lite') await page.addInitScript(()=>new MutationObserver((_,ob)=>{
       if(document.documentElement){document.documentElement.classList.add('ah-perf-lite');ob.disconnect();}
     }).observe(document,{childList:true,subtree:true}));
     await page.goto('http://127.0.0.1:'+server.address().port);
     await page.getByRole('button',{name:'Open Arena'}).tap();
     assert.equal(atlasHits.filter(([k])=>k===tag).length,0,'lobby must not request either atlas');
     await page.getByRole('button',{name:'Watch last duel'}).tap();
     if(!['reduced','lite'].includes(tag)) await page.getByRole('button',{name:'Pause'}).tap();
     const rigs=page.locator('[data-pet-timed-clips]'), art=page.locator('.pa-actor .pa-art');
     const images=page.locator('.pa-actor .pa-art img:visible');
     if(tag==='after') {
       await page.waitForFunction(()=>[...document.querySelectorAll('[data-pet-timed-clips]')].filter(node=>node.__petSprite.ready).length===2);
       assert.ok((await rigs.evaluateAll(a=>a.map(n=>getComputedStyle(n.parentElement).animationName))).every(n=>n==='none'));
       await page.waitForTimeout(300);
       const one=await rigs.first().locator('canvas').evaluate(c=>c.toDataURL());
       await page.waitForTimeout(170);
       assert.notEqual(await rigs.first().locator('canvas').evaluate(c=>c.toDataURL()),one,'idle advances actual canvas');
     } else if(tag==='mixed') {
       assert.equal(await rigs.count(),1,'nonpilot opponent retains canonical static art');
       assert.equal(await page.locator('[data-actor=opponent] .pa-art img').count(),1);
     } else if(tag==='failure') {
       await page.waitForFunction(()=>[...document.querySelectorAll('[data-pet-timed-clips]')].filter(node=>node.__petSprite.failed).length===2);
       assert.equal(await images.count(),2);
     } else {
       assert.equal(await rigs.count(),0);
       assert.equal(await images.count(),2);
     }
     const prior=[];
     let contact=null;
     const verifiedClips=new Set();
     for(let i=0;i<tape.events.length;i++) {
       if(i||['reduced','lite'].includes(tag)) await page.getByRole('button',{name:'Next event'}).tap();
       const event=tape.events[i];
       const hp=await page.locator('[data-side] progress').evaluateAll(a=>a.map(v=>v.value));
       assert.deepEqual(hp,[event.playerHp,event.opponentHp]);
       prior.push({hp,log:await page.locator('[data-pa-log] li').last().textContent()});
       if(tag==='mixed') assert.equal(await page.locator('[data-actor=opponent]').getAttribute('data-confirmed-passive'),null);
       if(out&&['before','after'].includes(tag)&&[0,2,3].includes(i)) {
         await page.waitForTimeout(175);
         await page.screenshot({path:`${out}/${tag}-event-${i+1}.png`});
       }
     }

     const result=await page.locator('[data-pa-result]').textContent();
     assert.match(result,/Defeat/);
     await page.getByRole('button',{name:'Replay duel'}).tap();
     await page.getByRole('button',{name:'Skip to result'}).tap();
     assert.equal(await page.locator('[data-pa-result]').textContent(),result);
     assert.deepEqual(await page.locator('[data-pa-log] li').allTextContents(),prior.map(x=>x.log));
     if(tag==='after') {
       await page.emulateMedia({reducedMotion:'reduce'});
       await page.waitForFunction(()=>[...document.querySelectorAll('[data-pet-timed-clips] canvas')].every(node=>getComputedStyle(node).display==='none'));
       await page.emulateMedia({reducedMotion:'no-preference'});
     }
     if(tag==='after') {
       await page.evaluate(()=>{
         window.rcMotionVerified=[];
         window.rcContactFrames=[];
         const draw=CanvasRenderingContext2D.prototype.drawImage;
         CanvasRenderingContext2D.prototype.drawImage = function (...args) {
           const actor=this.canvas.closest("[data-pet-timed-clips]")?.closest("[data-actor]");
           const step=parseInt(document.querySelector('[data-pa-event-count]')?.textContent,10);
           if(actor && step && args.length===9 && args[2]>=192) {
             const record={step,side:actor.dataset.actor,row:args[2]/192,frame:args[1]/192};
             if(!window.rcContactFrames.some(a=>a.step===record.step && a.side===record.side && a.row===record.row && a.frame===record.frame)) {
               window.rcContactFrames.push({...record,time:performance.now()});
             }
           }
           return draw.apply(this,args);
         };
         new MutationObserver(()=>{
           const count=document.querySelector('[data-pa-event-count]')?.textContent;
           const step=parseInt(count,10);
           if(!step || document.querySelector('[data-pa-battle-action=replay]') || window.rcMotionVerified.some(a=>a.step===step))return;
           const actors=[...document.querySelectorAll('.pa-actor')];
           window.rcMotionVerified.push({step,
             floor:document.querySelector('.pa-arena-view').getBoundingClientRect().top,
             phases:[...document.querySelectorAll('[data-pet-timed-clips]')].map(a=>a.__petSprite.state),
             passives:actors.map(a=>a.dataset.confirmedPassive||null)});
         }).observe(document.querySelector('#petArenaModal'),{subtree:true,childList:true,characterData:true});
       });
     }
     if(tag==='after'||out&&tag==='before') {
       if(out) await mkdir(`${out}/${tag}`,{recursive:true});
       await page.getByRole('button',{name:'Replay duel'}).tap();
       const t0=Date.now();
       if(out) for(let frame=0;frame<60;frame++) {
         await new Promise(r=>setTimeout(r,Math.max(0,t0+frame*100-Date.now())));
         await page.screenshot({path:`${out}/${tag}/${String(frame).padStart(3,'0')}.jpg`,type:'jpeg',quality:85});
       }
       await page.getByRole('button',{name:'Replay duel'}).waitFor();
       assert.equal(await page.locator('[data-pa-result]').textContent(),result);
       if(tag==='after') {
         const motion=await page.evaluate(()=>window.rcMotionVerified);
         assert.equal(motion.length,tape.events.length);
         for(const {step,phases,passives} of motion) {
           const event=tape.events[step-1];
           assert.deepEqual(phases,event.actor==='player'?['attack',event.dodge?'dodge':'hurt']:[event.dodge?'dodge':'hurt','attack']);
           phases.forEach(p=>verifiedClips.add(p));
           for(const effect of (event.effects||[]).filter(x=>['blood_rage','void_howl'].includes(x.key))) {
             assert.equal(passives[effect.side==='player'?0:1],effect.key);
           }
         }
         assert.equal(verifiedClips.size,3);
         const floors=motion.map(x=>x.floor);assert.ok(Math.max(...floors)-Math.min(...floors)<=1,'no floor jump with changing passive icon count: '+floors.join(', '));
         // The existing replay event and HP advance immediately. Only the pose
         // waits behind the attack windup; no extra scheduler runs.
         const frames=await page.evaluate(()=>window.rcContactFrames);
         const check=(step,row,frame)=>frames.find(x=>x.step===step&&x.row===row&&x.frame===frame);
         const biteContact=check(1,1,5), recoilAtContact=check(1,2,1);
         const preparing=check(1,1,1), evadeBeforeContact=check(3,3,3), missedContact=check(3,1,5);
         assert.ok(preparing && biteContact && recoilAtContact && evadeBeforeContact && missedContact);
         assert.ok(recoilAtContact.time-preparing.time >= 95,'target does not recoil during the attack windup');
         assert.ok(Math.abs(recoilAtContact.time-biteContact.time)<=55,'visible recoil and contact within one frame at 24 fps plus one paint delay');
         assert.ok(evadeBeforeContact.time<missedContact.time,'recorded evasion still leads the miss');
         contact={firstContact:biteContact.time-preparing.time,visibleOffset:recoilAtContact.time-biteContact.time,
           evadeLead:missedContact.time-evadeBeforeContact.time};
       }
     }
     results[tag]={prior,result,width,artCount:await art.count(),contact,verifiedClips:[...verifiedClips]};
   } finally { await page.close(); await new Promise(r=>server.close(r)); }
 }
 for(const row of Object.values(results)) { assert.deepEqual(row.prior,results.before.prior);assert.equal(row.result,results.before.result); }
 assert.deepEqual(writes,[]);
 for(const tag of ['before','reduced','lite']) assert.equal(atlasHits.filter(([k])=>k===tag).length,0);
 assert.equal(new Set(atlasHits.filter(([k])=>k==='after').map(([,path])=>path)).size,2);
 assert.equal(new Set(atlasHits.filter(([k])=>k==='mixed').map(([,path])=>path)).size,1);
 if(out) await writeFile(`${out}/proof.json`,JSON.stringify({results,atlasHits,writes,budget},null,2));
 console.log('PASS 10 pinned-engine replay events; 320–430px; exact HP/log/receipt parity; attack/hurt/dodge canvas, confirmed passives, static/Lite/reduced/404 fallback; no mutation calls.');
} finally {await browser.close();}
