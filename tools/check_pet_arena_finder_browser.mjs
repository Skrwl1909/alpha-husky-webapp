import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const reference=process.env.ARENA_DECISION_BASELINE === "1";
const evidence=process.env.ARENA_DECISION_EVIDENCE;
if(evidence) await mkdir(evidence,{recursive:true});
const file=path=>reference?execFileSync('git',['show','9a75d314:'+path]):readFile(path);
const source=await file('js/arena.js');
const css=await file('css/pet_arena.css');
const app=createServer(async(q,r)=>{
 if(q.url.startsWith('/i.js'))return r.setHeader('Content-Type','text/javascript').end(source);
 if(q.url.startsWith('/css/'))return r.setHeader('Content-Type','text/css').end(css);
 if(q.url==='/')return r.setHeader('Content-Type','text/html; charset=utf-8').end('<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:14px system-ui,sans-serif}</style><button id="open">Open Arena</button><script src="/i.js"></script><script src="/js/pet_sprite.js"></script><script>Arena.init({apiPost:async(p,b)=>{const r=await fetch(p,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b??{})});const o=await r.json();if(!r.ok)throw new Error(o.error);return o;}});open.onclick=()=>Arena.open();</script>'.replace('open.onclick','document.getElementById("open").onclick'));
 const path=new URL(q.url,"http://localhost").pathname;
 if(path==="/js/pet_sprite.js"|| /^\/images\/(?:pet_arena|arena_ranking|pet_progression|pet_motion)\/[\w./-]+\.webp$/.test(path)&&!path.includes("..")){
  try{return r.setHeader("Content-Type",path.endsWith(".js")?"text/javascript; charset=utf-8":"image/webp").end(await readFile("."+path));}
  catch{}
 }
 r.statusCode=404;r.end();
});
await new Promise(r=>app.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+app.address().port;
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {})});
const id='a'.repeat(32),rev='b'.repeat(32),ticket='c'.repeat(80), battle='d'.repeat(32), ar='e'.repeat(64);
const rival={rival:id,revision:rev,species:'rustfang',archetype:'feral',level:5,stats:{}};
const p='/webapp/pet-arena/';
const payload={battle,role:'attack',unranked:false,rankChange:{before:30,after:40,delta:10},reward:{status:'none'},masteryGrant:{badgeKey:'ARENA_ROOKIE'},result:{winner:'attacker',reason:'ko',combatants:{attacker:{species:'husky_alpha',archetype:'feral',level:5,maxHp:15},defender:{species:'rustfang',archetype:'feral',level:5,maxHp:12}},steps:[{who:'player',dmg:12,playerHp:15,enemyHp:0,playerHpMax:15,enemyHpMax:12}]}};
const mutations=new Set(['queue','async/start','async/ranked-start','async/register','async/withdraw']);
const writes=log=>log.filter(x=>mutations.has(x.action));
async function open(kind,width){
 const log=[];let accepted=false;let queue=null;
 const page=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  let u=new URL(route.request().url());if(u.origin!==url)return route.abort();
  if(!u.pathname.startsWith(p))return route.continue();
  const action=u.pathname.slice(p.length),body=route.request().postDataJSON()??{};log.push({action,body});
  const pet={icon:"/images/pet_progression/v1/husky_alpha.webp",id:'pet',name:'QA companion',species:'husky_alpha',archetype:'feral',level:5};
  const model=()=>({pets:[pet],passives:[],selectedPetId:'pet',equippedPetId:'pet',freeLeft:2,available:true,canQueue:true,rankingAvailable:true,queue});
  let dto;
  if(action==='state')dto=model();
  else if(action==='queue'){queue={id:'live',petId:'pet',canLeave:true};dto=model();}
  else if(action==='async/defense'){
   if(kind==='missing')return route.fulfill({status:404,json:{ok:false,error:'NOT_FOUND'}});
   dto=kind==='legacy'?{defense:null}:{mode:'automatic',defense:{species:'husky_alpha',archetype:'feral',level:5,stats:{}}};
  }else if(action==='async/discover')dto={rivals:kind==="no-rivals"?[]:[rival],partial:false,nextCursor:null};
  else if(action==='async/history')dto={history:accepted?[{battle,role:'attack',unranked:false,winner:'attacker'}]:[]};
  else if(action==='async/replay')dto=payload;
  else if(action==='async/preview'){
   const archetype=kind==="advantage"?"trickster":kind==="disadvantage"?"mystic":rival.archetype;
   dto={...rival,...(kind==="disadvantage"?{species:"icywolf_alpha",stats:{strength:0,agility:5,defense:6,vitality:4,luck:3,intelligence:8,privateField:"do not render"}}:{}),archetype,attackerRevision:ar};
   if(body.mode==='ranked')dto.ranked=(['off','cap','pair'].includes(kind)||(kind==='stale-cap'&&log.filter(row=>row.action==='async/preview').length===1))?{available:false,reason:['cap','stale-cap'].includes(kind)?'ASYNC_START_ACCOUNT_LIMIT':kind==='pair'?'ASYNC_RANK_REPEAT_LIMIT':'RANKED_OFF'}:{available:true,expiresAt:Math.floor(Date.now()/1000)+30,ticket};
   if(kind==='pair'&&body.mode==='ranked')dto.ranked.rematch={remaining:0,limit:5,serverNow:1700000000,resetAt:1700000001,availableAt:1700000001};
  }else if(action==='async/ranked-start'){
   assert.equal(body.rankedTicket,ticket);assert.ok(body.run_id);
   if(kind==='start-race')return route.fulfill({status:409,json:{error:'ASYNC_RANK_PAIR_COOLDOWN'}});
   if(kind==='retry'&&!accepted){accepted=true;return route.fulfill({status:503,json:{error:'SETTLEMENT_PENDING'}});}
   accepted=true;dto=payload;
  }
  else if(action==='ranking'&&kind==='rows')dto={rows:[
   {name:'@First',position:1,points:50,wins:4,losses:0,you:false},
   {name:'@Second',position:2,points:40,wins:3,losses:1,you:false},
   {name:'@Owner',position:3,points:30,wins:2,losses:1,you:true,challengeSelector:'9'.repeat(96)},
   {name:'@LongRivalNameWithNoSoftBreaks',position:4,points:20,wins:2,losses:0,you:false,challengeSelector:'8'.repeat(96)}
 ],self:null};
 else if(action==='ranking')dto={rows:[{name:'@VerifiedOpponent',position:1,points:20,wins:2,losses:0,you:false,challengeSelector:kind==='no-selector'?undefined:'d'.repeat(96)}],self:null};
  else throw Error(action);
  return route.fulfill({json:{ok:true,...dto}});
 });
 const probe=page.waitForResponse(r=>r.url().endsWith('/async/defense'));
 await page.goto(url); await page.getByRole('button',{name:'Open Arena'}).click();await probe;
 const d=page.getByRole('dialog',{name:'Pet Arena'});const b=n=>d.getByRole('button',{name:n,exact:true});
 await b('Find opponent').click();assert.equal(writes(log).length,0);
 return {page,d,b,log,errors};
}
try{
 if(reference || evidence){
  const shot=await open('disadvantage',390);
  const capture=async name=>{
   await shot.d.evaluate(async el=>{await document.fonts.ready;await Promise.all(Array.from(el.querySelectorAll("img")).map(img=>img.decode().catch(()=>{})));});
   if(evidence)await shot.page.screenshot({path:evidence+"/"+(reference?"before":"after")+"-"+name+".png"});
  };
  await capture("mode-selection");
  await shot.b('Browse anonymous companions').click();await shot.b('Check ranked challenge').click();
  await shot.b('Start ranked battle').waitFor();
  await capture("opponent-preview");
  assert.deepEqual(writes(shot.log),[]);
  await shot.page.close();
 }
 if(!reference) {
 for(const [i,width] of [320,390,430,1280].entries()){
  const kind=["advantage","disadvantage","on","disadvantage"][i];
  const t=await open(kind,width);
  await t.d.getByRole("heading",{name:"Ranked challenge",exact:true}).waitFor();
  assert.match(await t.d.locator(".pa-fr-find").innerText(),/Ranked and practice share the companion challenge limit/);
  assert.equal(await t.d.locator(".pa-fr-find .pa-primary").count(),1);
  await t.b('Browse anonymous companions').click();await t.b('Check ranked challenge').click();
  await t.b('Start ranked battle').waitFor();
  const peek=t.d.locator(".pa-fr-showdown");
  assert.equal(await peek.locator(".pa-decision-role").count(),2);
  for(const img of await peek.locator(".pa-decision-role img").all())
   assert.equal(await img.evaluate(async node=>{await node.decode();return node.naturalWidth}),256);
  const expected=kind==="advantage"?/Advantage vs Trickster · \+10% attack power/:kind==="disadvantage"?/Disadvantage vs Mystic · −10% attack power/:/Same archetype · No attack power modifier/;
  assert.match(await peek.locator(".pa-decision-matchup").innerText(),expected);
  if(kind==="disadvantage"){
   await peek.getByText("Rival combat stats",{exact:true}).click();
   assert.deepEqual(await peek.locator(".pa-decision-stats dd").allTextContents(),["0","5","6","4","3","8"]);
   assert.doesNotMatch(await peek.innerText(),/privateField|do not render/);
  }else await peek.getByText("Rival stats unavailable.",{exact:true}).waitFor();
  assert.equal(await peek.locator(".pa-owner-avatar").count(),0);
  assert(await t.d.locator("[data-pa-scroll]").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert((await t.b('Start ranked battle').boundingBox()).height>=44);
  await t.b('Choose a different opponent').click();
  await t.b('Check ranked challenge').waitFor();
  assert.deepEqual(writes(t.log),[]);assert.deepEqual(t.errors,[]);
  console.log('PASS decision clarity',width,kind);await t.page.close();
 }
 const emptyDiscovery=await open('no-rivals',390);
 await emptyDiscovery.b('Browse anonymous companions').click();
 await emptyDiscovery.d.getByText('No companions are available right now.',{exact:true}).waitFor();
 assert.deepEqual(writes(emptyDiscovery.log),[]);await emptyDiscovery.page.close();
 }
 if(!reference) {
 const good=await open('on',320);
 assert.equal(await good.d.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
 await good.d.getByText('Your equipped companion can defend automatically while you’re away',{exact:false}).waitFor({timeout:2500}).catch(async err=>{console.error(await good.d.innerText(),good.log);throw err});
 await good.b('Browse anonymous companions').click();
 await good.b('Check ranked challenge').click();
 await good.b('Start ranked battle').waitFor();
 assert.deepEqual(good.log.find(x=>x.action==='async/preview').body,{rival:id,mode:'ranked'});
 assert.equal(await good.b('Start battle').count(),0);assert.equal(writes(good.log).length,0);
 await good.b('Start ranked battle').click();await good.b('Skip to result').click();
 await good.d.locator('[data-pa-mastery-granted]').waitFor();
 await good.b('Back to ranked companions').click();await good.b('Check ranked challenge').waitFor();
 assert.equal(writes(good.log).length,1);
 assert.deepEqual(good.errors,[]);
 const retry=await open('retry',390);
 await retry.b('Browse anonymous companions').click();await retry.b('Check ranked challenge').click();
 await retry.b('Start ranked battle').click();await retry.b('Confirm ranked result').waitFor();
 await retry.b('Battle').click();await retry.b('Find opponent').click();await retry.b('Resume previous battle').click();
 await retry.b('Confirm ranked result').click();await retry.b('Skip to result').click();
 assert.deepEqual(writes(retry.log).map(x=>x.action),['async/ranked-start','async/ranked-start']);
 assert.deepEqual(writes(retry.log)[0].body,writes(retry.log)[1].body);
 const off=await open('off',390);
 await off.b('Browse anonymous companions').click();await off.b('Check ranked challenge').click();
 await off.d.getByText('Ranked companion battles are off right now',{exact:false}).waitFor();
 assert.equal(await off.b('Start ranked battle').count(),0);assert.equal(await off.b('Start battle').count(),0);
 assert.equal(writes(off.log).length,0);
 await off.b('Battle').click();await off.b('Find opponent').click();await off.b('Unranked practice').click();
 await off.b('Preview opponent').click();await off.b('Start practice').waitFor();
 assert.deepEqual(off.log.filter(x=>x.action==='async/preview').at(-1).body,{rival:id});
 assert.equal(writes(off.log).length,0);
 for(const kind of ['legacy','missing']){
  const old=await open(kind,430);
  assert.equal(await old.b('Browse anonymous companions').count(),0);
  assert.equal(await old.b('Companion Challenges').count(),kind==='legacy'?1:0);
  await old.b('Join live queue').click();await old.d.getByText('Searching for an opponent…').waitFor();
  assert.deepEqual(writes(old.log).map(x=>x.action),['queue']);
 }
 const rivals=await open('on',390);await rivals.b('Browse ranked rivals').click();await rivals.d.getByRole('list',{name:'Top three'}).getByText('@VerifiedOpponent',{exact:true}).waitFor();
 assert.equal(await rivals.d.getByText('@VerifiedOpponent',{exact:true}).count(),1);await rivals.d.getByRole('button',{name:'Preview challenge against @VerifiedOpponent'}).click();
 await rivals.b('Start ranked battle').waitFor();
 assert.deepEqual(rivals.log.find(x=>x.action==='async/preview').body,{rankSelector:'d'.repeat(96),mode:'ranked'});
 assert.equal(writes(rivals.log).length,0);

 const rows=await open('rows',320);
 await rows.b('Browse ranked rivals').click();
 const row=rows.b('Preview challenge against @LongRivalNameWithNoSoftBreaks');
 await row.waitFor();
 assert.equal(await rows.d.getByRole('button',{name:/Preview challenge against @Owner/}).count(),0);
 assert.equal(await row.locator('strong').getAttribute('title'),'@LongRivalNameWithNoSoftBreaks');
 assert((await row.boundingBox()).height>=44);
 await row.focus(); await row.press('Enter');
 await rows.b('Start ranked battle').waitFor();
 assert.deepEqual(rows.log.find(x=>x.action==='async/preview').body,{rankSelector:'8'.repeat(96),mode:'ranked'});
 assert.deepEqual(writes(rows.log),[]);
 const cap=await open('cap',390);
 await cap.b('Browse ranked rivals').click();await cap.d.getByRole('button',{name:'Preview challenge against @VerifiedOpponent'}).click();
 await cap.d.getByText('You’ve reached your companion battle limit.',{exact:false}).waitFor();
 assert.equal(await cap.b('Preview unranked practice').count(),0);
 await cap.b('Browse anonymous companions').click();
 await cap.d.getByText('Preview a rival to recheck.',{exact:false}).waitFor();
 assert.equal(writes(cap.log).length,0);
 const stale=await open('stale-cap',390);
 await stale.b('Browse ranked rivals').click();
 await stale.d.getByRole('button',{name:'Preview challenge against @VerifiedOpponent'}).click();
 await stale.d.getByText('You’ve reached your companion battle limit.',{exact:false}).waitFor();
 await stale.b('Refresh leaderboard').click();
 await stale.d.getByText('Last ranked check: You’ve reached your companion battle limit.',{exact:false}).waitFor();
 await stale.d.getByRole('button',{name:'Preview challenge against @VerifiedOpponent'}).click();
 await stale.b('Start ranked battle').waitFor();
 assert.equal(await stale.d.getByText('Last ranked check:',{exact:false}).count(),0);
 assert.deepEqual(writes(stale.log),[]);
 const pair=await open('pair',430);
 await pair.b('Browse ranked rivals').click();await pair.d.getByRole('button',{name:'Preview challenge against @VerifiedOpponent'}).click();
 await pair.d.getByText('You’ve reached the ranked battle limit against this rival.',{exact:false}).waitFor();
 assert.equal(await pair.b('Preview unranked practice').count(),1);
 assert.match(await pair.d.locator('[data-pa-rivalry-status]').innerText(),/last check: 0/);
 await pair.d.getByText('Check availability again.',{exact:true}).waitFor();
 assert.equal(await pair.b('Start ranked battle').count(),0);
 await pair.b('Browse anonymous companions').click();
 await pair.b('Check ranked challenge').waitFor();
 assert.equal(await pair.d.getByText('Preview a rival to recheck.',{exact:false}).count(),0);
 assert.equal(writes(pair.log).length,0);
 const race=await open('start-race',390);
 await race.b('Browse ranked rivals').click();
 await race.d.getByRole('button',{name:'Preview challenge against @VerifiedOpponent'}).click();
 await race.b('Start ranked battle').click();
 await race.d.getByText('This rival is still on ranked cooldown.',{exact:false}).waitFor();
 assert.deepEqual(writes(race.log).map(row=>row.action),['async/ranked-start']);
 assert.equal(await race.b('Confirm ranked result').count(),0);
 const empty=await open('no-selector',320);
 await empty.b('Browse ranked rivals').click();
 await empty.d.getByText('No ranked rival previews are available here right now.').waitFor();
 assert.equal(await empty.d.getByRole('button',{name:/Preview challenge against/}).count(),0);
 await empty.b('Browse anonymous companions').click();await empty.b('Check ranked challenge').click();
 assert.deepEqual(empty.log.find(x=>x.action==='async/preview').body,{rival:id,mode:'ranked'});
 assert.equal(writes(empty.log).length,0);
 console.log('PASS Chromium 320/390/430: chooser no writes; ranked direct and leaderboard exact selectors; positive preview before explicit ranked start; refusal no fallback start; practice explicitly chosen; legacy and missing backend retain explicit live; settled mastery and return preserved.');
 }
}finally{await browser.close();await new Promise(r=>app.close(r));}
