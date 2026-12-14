/** Real BattleScreen + real store/engine; isolated accepted-run fixtures, no server writes. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createServer} from 'vite';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const phase=process.env.P5_PHASE||'after',out=process.env.P5_OUT||`artifacts/battlefield-p5/${phase}`;mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:'node_modules/.vite-p5',optimizeDeps:{include:['react','react-dom/client','react/jsx-dev-runtime','lucide-react','zustand']},server:{host:'127.0.0.1',port:0},plugins:[{name:'p5-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url?.startsWith('/p5-fixture')){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#mount{height:100%}</style><div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>');return}next()})}}]});
await server.listen();const url=`http://127.0.0.1:${server.httpServer.address().port}/p5-fixture`;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const results=[],errors=[];let page;
async function load(w=390,h=844,query='',insets=false,reduced=false){if(page)await page.close();page=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'});page.on('pageerror',e=>{errors.push(String(e));console.error(e)});page.on('console',m=>{if(m.type()==='error')console.error(m.text())});await page.goto(url+'?'+query);await page.locator('.t-field').waitFor({state:'attached'});if(insets)await page.addStyleTag({content:'#tacticalOpsRoot{--ah-chrome-top:32px;--ah-safe-bottom:24px;--ah-safe-left:6px;--ah-safe-right:6px}'});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>fixture.geometry());await page.waitForTimeout(150);}
async function measure(label){return await page.evaluate(label=>{
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
 const field=document.querySelector('.t-field'),board=rect(field);
 const hits=[...document.querySelectorAll('.t-cell,.t-hit')].filter(e=>!e.disabled).map(e=>{const r=rect(e),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);return {label:e.getAttribute('aria-label'),...r,centerHit:hit===e||e.contains(hit),coveredBy:hit?.className};});
 const overlaps=[];for(let i=0;i<hits.length;i++)for(let j=i+1;j<hits.length;j++){const a=hits[i],b=hits[j];if(Math.min(a.x+a.width,b.x+b.width)>Math.max(a.x,b.x)+.1&&Math.min(a.y+a.height,b.y+b.height)>Math.max(a.y,b.y)+.1)overlaps.push([a.label,b.label]);}
 return {label,viewport:{width:innerWidth,height:innerHeight},board,dock:rect(document.querySelector('.t-dock')),hud:rect(document.querySelector('.t-top')),hits,overlaps,missedCenters:hits.filter(h=>!h.centerHit).length,text:[...document.querySelectorAll('.t-status-name,.t-status .t-hp-num,.t-obj-chip strong')].map(e=>({text:e.textContent,size:getComputedStyle(e).fontSize})),dockButtons:[...document.querySelectorAll('.t-dock button')].map(e=>({label:e.getAttribute('aria-label')||e.textContent,...rect(e)})),overflow:document.documentElement.scrollWidth>innerWidth};
},label)}
async function shot(name){await page.screenshot({path:`${out}/${name}.png`});}
async function frames(){return await page.evaluate(async()=>{const ds=[];let last=performance.now();for(let i=0;i<40;i++){const t=await new Promise(requestAnimationFrame);ds.push(t-last);last=t;}ds.shift();ds.sort((a,b)=>a-b);return {samples:ds.length,medianMs:ds[Math.floor(ds.length/2)],p95Ms:ds[Math.floor(ds.length*.95)],maxMs:ds.at(-1)}})}
try{
 if(!process.env.P5_ACCEPTANCE_ONLY){
 for(const [w,h,insets] of [[320,568,false],[360,780,false],[390,844,false],[430,932,false],[1280,800,false],[390,400,false],[390,700,true],[780,360,true]]){
  for(const [name,query] of [['v1','v1=1'],['hold','threat=1'],['intercept','scene=intercept&threat=2'],['recover','scene=recover']]){
   await load(w,h,query,insets);const name2=`${w}x${h}${insets?'-insets':''}-${name}`;const m=await measure(name2);results.push(m);if(phase==='after'&&m.dockButtons.some(b=>b.width<44||b.height<44))console.log('SMALL',name2,m.dockButtons.filter(b=>b.width<44||b.height<44));await shot(name2);
   if(phase==='after'){
    const {legal,marked}=await page.evaluate(()=>{
     const battle=fixture.store.getState().battle,{cols,rows}=fixture.grid();
     const legal=[];
     for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(fixture.engine.tryMove(battle,c,r).ok)legal.push(`${c},${r}`);
     const marked=[...document.querySelectorAll('.t-cell.move')].map(e=>e.getAttribute('aria-label').match(/\d+,\d+/)[0]);
     return {legal,marked};
    });
    assert.deepEqual(marked,legal,`${name2}: every move marker matches an accepted engine move`);
   }
  }
 }
 await load();results.push({label:'idle-frame-sample',timing:await frames()});
 await page.evaluate(()=>fixture.confirmedCast('alpha','alpha-strike','enemy'));results.push({label:'fx-frame-sample',timing:await frames()});await shot('390-confirmed-hit');
 await load(320,568,'threat=1',false,true);await shot('320-reduced-threat');
 // Input baseline: every existing control remains routed through the real store.
 await load();await page.locator('.t-act').first().click();
  assert.equal(await page.locator('.t-action-feedback').isVisible(), false, 'Target assist must not be covered by redundant aiming feedback');
  assert(await page.getByRole('group',{name:'Large legal target buttons'}).getByRole('button').count()>0);
  await shot('390-target');results.push(await measure('target-mode'));
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>fixture.store.getState().battle.mode),'selected');
 await page.locator('.t-status').click();await page.locator('.t-obj-chip').click();results.push(await measure('expanded-hud'));await shot('390-expanded-hud');
 }
 if(phase==='after') await verifiedAllyFactory();
 if(phase==='after'&&!process.env.P5_ALLY_FACTORY_ONLY) await acceptance();
 assert.deepEqual(errors,[]);writeFileSync(out+'/results.json',JSON.stringify({phase,browser:browser.version(),results,errors,limits:'Chromium headless touch emulation; deterministic engine fixtures, no physical-device or live-server evidence.'},null,2));console.log(`PASS P5 ${phase}: ${results.length} measured scenarios; ${out}`);
}finally{await browser.close();await server.close()}
async function acceptance(){
 const proof=[];
 const mode=()=>page.locator('.t-battle').getAttribute('data-decision');
 const exact=async()=>{const m=await measure('input-check');assert.equal(m.overlaps.length,0,'Disjoint pointer rectangles');assert.equal(m.missedCenters,0,'No covered live cell centers');assert(!m.overflow);return m;};
 for(const r of results.filter(r=>r.board)){assert.equal(r.overlaps.length,0,r.label);assert.equal(r.missedCenters,0,r.label);assert(!r.overflow,r.label);assert(r.dockButtons.every(b=>b.width>=44&&b.height>=44),'Dock controls >=44px: '+r.label+' '+JSON.stringify(r.dockButtons.filter(b=>b.width<44||b.height<44)));assert(r.text.every(t=>parseFloat(t.size)>=11),'Critical rail labels >=11px');}
 // Expanded cards retain the exact board/dock rectangle and remain open across a target/cancel.
 await load();const normal=await measure('normal');await page.locator('.t-status').click();await page.locator('.t-obj-chip').click();const expanded=await measure('details');assert.deepEqual(expanded.board,normal.board);assert.deepEqual(expanded.dock,normal.dock);
 await page.locator('.t-act').first().click();assert.equal(await page.locator('.t-status').getAttribute('aria-expanded'),'true');await page.getByRole('button',{name:'Cancel targeting'}).click();await page.locator('.t-status').click();await page.locator('.t-status').click();assert.equal(await page.locator('.t-status').getAttribute('aria-expanded'),'true');proof.push('Expanded HUD stable and retained; close/reopen/cancel');
 // V1 fails closed against stale telegraphs, never implying intent.
 await load(320,568,'v1=1');await page.evaluate(()=>fixture.store.setState({threats:[{id:'stale',rulesetVersion:'tactical-intent-vnext.0',enemyId:'enemy',impactTiles:[{c:2,r:3}],predictedEffect:'stale'}]}));assert.equal(await page.locator('.t-threat-tile').count(),0);assert.equal(await page.locator('.t-threat-tether').count(),0);assert.equal(await mode(),'READ');proof.push('V1 8x5: stale VNext threat hidden');
 // Engine cancellation removes one plan only; others survive busy/targeting until engine resolves them.
 await load(320,568,'threat=2');assert.equal(await mode(),'REACT');
 // Visual-only telegraph: each announced attack owns a source tether and unobstructed tile.
 assert.equal(await page.locator('.t-threat-tethers .t-threat-tether').count(),2,'One tether for each announced source');
 assert.equal(await page.locator('.t-threat-tile-v2').count(),await page.evaluate(()=>fixture.store.getState().threats.flatMap(t=>t.impactTiles).length));
 assert.equal(await page.locator('.t-threat-tile-v2 .t-threat-corner').count(),4*await page.locator('.t-threat-tile-v2').count());
 assert(await page.locator('.t-threat-tethers').evaluate(e=>getComputedStyle(e).pointerEvents==='none'));
 assert(await page.locator('.t-threat-tile-v2').first().evaluate(e=>{const s=getComputedStyle(e);return s.pointerEvents==='none'&&s.backgroundImage.includes('radial-gradient')&&!s.backgroundImage.includes('repeating-linear-gradient')}));
 const sourceLinks=await page.locator('.t-threat-tethers .t-threat-tether').evaluateAll(nodes=>nodes.map(n=>[n.querySelector('line')?.getAttribute('x1'),n.querySelector('line')?.getAttribute('x2')]));
 assert(sourceLinks.every(([a,b])=>a!==null&&b!==null),'All tethers use real projected endpoints');
assert.equal(await page.locator('.t-threat-source').count(),2);await page.locator('.t-act').first().click();assert(await page.locator('.is-legal-target').count());assert.equal(await mode(),'REACT');await exact();
 await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,units:b.units.map(u=>u.id==='enemy'?{...u,hp:0,defeated:true}:u)}});fixture.prune()});assert.equal(await page.locator('.t-threat-source').count(),1);const left=await page.evaluate(()=>fixture.store.getState().threats[0].id);await page.evaluate(()=>fixture.store.setState({busy:true}));assert.equal(await page.locator('.t-threat-source').count(),1);assert.equal(await page.locator('.is-legal-target').count(),0);await page.evaluate(()=>fixture.resolve());assert.equal(await page.evaluate(()=>fixture.store.getState().threats.some(t=>t.id===left)),false);proof.push('VNext multiple plans: target+hazard coexist, one engine-invalidated, one retained through busy then engine-resolved');
 // P2: read-only projector highlights precisely the living ally occupying a
 // server/engine-accepted impact tile, and removes the mark with the plan.
 await load(390,844,'threat=1');
 const projection=await page.evaluate(()=>{
   const s=fixture.store,b=s.getState().battle,t=s.getState().threats[0];
   const land=t.impactTiles[0],danger=new Set(t.impactTiles.map(c=>c.c+','+c.r));
   const safe=[];
   for(let row=0;row<7;row++)for(let col=0;col<10;col++)if(!danger.has(col+','+row))safe.push({c:col,r:row});
   if(safe.length<2)throw Error('P2 fixture needs safe cells');
   const units=b.units.map(u=>u.id==='alpha'?{...u,c:land.c,r:land.r}
     :u.id==='ally-02'?{...u,c:safe[0].c,r:safe[0].r}
     :u.id==='ally-03'?{...u,c:safe[1].c,r:safe[1].r}:u);
   s.setState({battle:{...b,units}});return {landing:land};
 });
 assert.equal(await page.locator('.t-token.is-confirmed-threat-target').count(),1,'Only the truly threatened ally is marked');
 assert.equal(await page.locator('.t-token.ally.is-confirmed-threat-target').count(),1,'Never highlight a hostile as a threatened ally');
 assert.equal(await page.locator('.t-unit-hit[data-unit-id="alpha"]').getAttribute('aria-label').then(v=>v.includes('Within a confirmed enemy attack area')),true);
 assert((await page.locator('.t-p2-threat-readout').innerText()).toUpperCase().includes('ALPHA'),'Live threat readout uses confirmed unit name');
 assert.equal(await page.locator('.t-p2-active-marker').count(),1,'One active marker');
 assert.equal(await page.locator('.t-p2-threat-marker').count(),1,'Only genuinely exposed allies get warning marker');
 assert(await page.locator('.t-p2-threat-marker').evaluate(el=>getComputedStyle(el).pointerEvents==='none'));
 assert(await page.locator('.t-p2-active-marker').evaluate(el=>getComputedStyle(el).pointerEvents==='none'));
 await shot('390-p2-exposed-ally');
 await page.evaluate(()=>fixture.store.setState({threats:[]}));
 assert.equal(await page.locator('.t-token.is-confirmed-threat-target').count(),0,'Cleared plan removes threat marker immediately');
 assert.equal(await page.locator('.t-p2-threat-readout').count(),0,'No invented danger after cancellation');
 assert.equal(await page.locator('.t-p2-active-marker').count(),1,'Actor focus remains when danger clears');
 await load(320,568,'v1=1');
 await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({threats:[{id:'stale',rulesetVersion:'tactical-intent-vnext.0',enemyId:'enemy',impactTiles:[{c:b.units[0].c,r:b.units[0].r}],predictedEffect:'stale'}]})});
 assert.equal(await page.locator('.t-p2-threat-marker').count(),0,'Legacy run cannot present stale VNext danger');
 await load(320,568,'threat=1',false,true);
 assert.equal(await page.locator('.t-threat-tile-v2').first().evaluate(e=>getComputedStyle(e).animationName),'none','No pulsating P2 threat');
 await page.emulateMedia({forcedColors:'active'});
 assert(await page.locator('.t-p2-active-marker').count(), 'P2 actor anchor survives forced colors');
 proof.push('P2 threat projection follows accepted intent and live tiles, clears immediately, no stale V1/false positives');
 // RECOVER keeps its actual signal/window semantics; no artificial readiness.
 await load(320,568,'scene=recover-jammed');const recover=page.getByRole('button',{name:/^Recover/});assert(await recover.isDisabled());const recoveryLabel=await recover.getAttribute('aria-label');assert(recoveryLabel.includes('Opens round 2'),'Exact next recovery window');assert(recoveryLabel.includes('distance 1; range 1'),'Actual recovery distance and range');await shot('320-recover-jammed');
 await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,round:2}})});assert(await recover.isEnabled());await recover.click();await page.waitForTimeout(50);assert(await page.evaluate(()=>fixture.store.getState().battle.objective.completed));proof.push('RECOVER jammed/open/legal activation');
 // Cooldown and genuine no-target feedback. No invalid/duplicate action can consume an action.
 await load(320,568);await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,units:b.units.map(u=>u.id==='alpha'?{...u,cooldowns:{'alpha-rend':2}}:u)}})});assert(await page.locator('.t-act').nth(1).isDisabled());assert((await page.locator('.t-act').nth(1).getAttribute('aria-label')).includes('CD 2'));
 await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,units:b.units.map(u=>u.team==='enemy'?{...u,c:7,r:u.id==='enemy'?0:u.id==='h3'?1:2}:u)}})});await page.locator('.t-act').first().click();assert((await page.locator('.t-command-cue').innerText()).includes('NO TARGET'));assert.equal(await page.locator('.is-legal-target').count(),0);await page.getByRole('button',{name:'Cancel targeting'}).click();
 await page.locator('.t-act').first().click();const hpBeforeInvalid=await page.evaluate(()=>fixture.store.getState().battle.units.map(u=>u.hp));await page.locator('.t-unit-hit[data-unit-id="ally-03"]').click({force:true});assert.deepEqual(await page.evaluate(()=>fixture.store.getState().battle.units.map(u=>u.hp)),hpBeforeInvalid);assert(!await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='alpha').hasActed));await page.getByRole('button',{name:'Cancel targeting'}).click();
 const before=await page.evaluate(()=>JSON.stringify(fixture.store.getState().battle));await page.evaluate(()=>fixture.store.getState().selectCell(-1,-1));assert.equal(await page.evaluate(()=>JSON.stringify(fixture.store.getState().battle)),before);proof.push('Cooldown, no target, cancel and invalid coordinate leave action intact');
 // Deterministic target transport for an inspectable READ → TARGET → REACT → RESOLVE capture.
 await load(390,844);await page.evaluate(()=>fixture.captureTransport());const sequence=[];
 async function beat(name){await shot('sequence-'+name);sequence.push({step:name,mode:await mode(),battle:await page.evaluate(()=>({turn:fixture.store.getState().battle.unitTurn,hp:fixture.store.getState().battle.units.map(u=>({id:u.id,hp:u.hp})),threats:fixture.store.getState().threats.map(t=>t.id)}))})}
 await beat('1-read');await page.locator('.t-act').first().click();await beat('2-target');await page.evaluate(()=>fixture.announce(1));await beat('3-react');
 const {legalTargets,markedTargets}=await page.evaluate(()=>{
  const battle=fixture.store.getState().battle;
  const legalTargets=battle.units.filter(u=>fixture.engine.trySkill(battle,battle.actionSkillId,u.id).ok).map(u=>u.id);
  const markedTargets=[...document.querySelectorAll('.t-unit-hit.is-legal-target')].map(e=>e.dataset.unitId);
  return {legalTargets:legalTargets.sort(),markedTargets:markedTargets.sort()};
 });
 assert.deepEqual(markedTargets,legalTargets,'target brackets match the engine while threats stay visible');
 // The optional large target path uses the same legal target ID as its cell.
 const large=page.getByRole('group',{name:'Large legal target buttons'}).getByRole('button').first();const lr=await large.boundingBox();assert(lr.width>=44&&lr.height>=44);await large.click();await page.evaluate(()=>fixture.resolveCapture());await beat('4-resolve');assert.equal(await mode(),'RESOLVE');assert((await page.locator('.t-command-cue').innerText()).includes('HIT'));await page.locator('.t-field').evaluate(e=>{const r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.x+2,clientY:r.y+2}))});assert(await page.evaluate(()=>fixture.store.getState().busy));
 writeFileSync(out+'/interaction-sequence.json',JSON.stringify({sequence,castEvents:await page.evaluate(()=>fixture.captureEvents),limits:'Real render/engine with isolated manual fixture transport, not live server or physical device.'},null,2));proof.push('Engine-confirmed READ → TARGET → REACT → RESOLVE capture and large target path');
 // Real production store native click path: one cast despite a second immediate click.
 await load(320,568);await page.locator('.t-act').first().click();const skill=await page.evaluate(()=>fixture.store.getState().battle.actionSkillId);const victim=page.locator('.t-unit-hit[data-unit-id="enemy"]');const hp=await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='enemy').hp);await victim.click();await victim.dispatchEvent('click',{detail:1});const hp2=await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='enemy').hp);assert(hp2<hp);assert(await page.evaluate(()=>fixture.store.getState().busy));assert.equal(await page.locator('.t-act:not(:disabled)').count(),0);proof.push('Actual production store target pointer, synchronous busy lock, duplicate touch rejected: '+skill);
 // Legal movement matches cell ID; a background miss preserves aim, then explicit cancel and skip.
 await load(320,568);const movement=page.locator('.t-cell.move').first();const label=await movement.getAttribute('aria-label');await movement.click();assert.equal(await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='alpha').hasMoved),true);const coords=label.match(/(\d+),(\d+)/).slice(1).map(Number);assert.deepEqual(await page.evaluate(()=>{const u=fixture.store.getState().battle.units.find(u=>u.id==='alpha');return[u.c,u.r]}),coords);await page.locator('.t-act').first().click();await page.locator('.t-field').evaluate(e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await page.evaluate(()=>fixture.store.getState().battle.mode),'targeting');const hasLegalTarget=await page.getByRole('group',{name:'Large legal target buttons'}).count()>0;await page.locator('.t-command-cue').getByText(hasLegalTarget?/Choose a highlighted target/:/No legal target here. Cancel aiming to reposition/).waitFor();await page.getByRole('button',{name:'Cancel targeting'}).click();assert.equal(await page.evaluate(()=>fixture.store.getState().battle.actionSkillId),null);const turnBefore=await page.evaluate(()=>fixture.store.getState().battle.unitTurn);await page.getByRole('button',{name:'Skip',exact:true}).click();assert(await page.evaluate(t=>fixture.store.getState().battle.unitTurn>t||fixture.store.getState().battle.units.find(u=>u.id==='alpha').hasActed,turnBefore));proof.push('Real movement coordinates, background miss preserves aim, explicit cancel, skip');
 // Legal interrupt only under the frozen Disruptor doctrine and ready in-range status skill.
 for(const doctrine of ['disruptor','pursuer']){
   await load(390,844,'threat=1');
   await page.evaluate(d=>{
     const s=fixture.store,b=s.getState().battle;
     s.setState({battle:{...b,activeId:'ally-02',units:b.units.map(u=>u.id==='ally-02'?{...u,c:3,r:4,growth:{heroId:u.id,discipline:d,ranks:{}}}:u)}});
   },doctrine);
   assert.equal((await page.locator('.t-command-cue').innerText()).includes('Interrupt available'),doctrine==='disruptor');
   assert.equal(await page.locator('.t-act[data-counter-ready="true"]').count(),Number(doctrine==='disruptor'));
   if(doctrine==='disruptor'){
      await page.locator('.t-act[data-counter-ready="true"]').click();
      assert.equal(await page.locator('.t-threat-source[data-counter-target="true"]').count(),1);
      const large=page.getByRole('group',{name:'Large legal target buttons'});
      assert.equal(await large.locator('button[data-counter-target="true"]').count(),1);
      assert(await large.getByRole('button').count()>1,'noncounter enemy remains a legal choice');
      const bb=await large.locator('button[data-counter-target="true"]').boundingBox();
      assert(bb.width>=44&&bb.height>=44);
      await shot('390-counterplay-target-choice');
      await page.getByRole('button',{name:'Cancel targeting'}).click();
      assert.equal(await page.locator('.t-threat-source[data-counter-target="true"]').count(),0);
   }
 }
 proof.push('Legal interrupt capability vs nonqualifying doctrine');
 // SHADOW actual heal and no-op heal both come from engine results.
 await load(320,568);
 await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,objective:{...b.objective,terminal:{c:4,r:2},radius:1,holderRadius:0},units:b.units.map(u=>u.id==='alpha'?{...u,c:4,r:2}:u.id==='enemy'?{...u,c:4,r:3}:u.id==='ally-02'?{...u,c:3,r:2}:u.id==='h3'?{...u,c:3,r:3}:u)}})});
 const holder=page.getByRole('button',{name:/Mission objective:/});
 await holder.tap();
 assert.match(await holder.getAttribute('aria-label'),/On the relay: (ALPHA|HOWLER)\./i);
 assert.match(await holder.getAttribute('aria-label'),/Remove enemies/);
 await shot('320-hold-current-carrier');
 proof.push('HOLD detail names the exact holder, excluding the adjacent reserve while contested');
 // Identical HOLD board, two legal player lines. No synthetic result or move.
 if(process.env.P5_SQUAD_ONLY || phase==='after'){
 const fork=[];
 for(const group of [false,true]){
  await load(390,844);
  await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,units:b.units.map(u=>u.id==='alpha'?{...u,c:5,r:4}:u)}})});
  const howl=page.getByRole('button',{name:/A3 HOWL/});
  await howl.locator('[data-squad-coverage="1"]').waitFor();
  if(group){await page.getByRole('button',{name:'Move to 3,4',exact:true}).tap();await howl.locator('[data-squad-coverage="3"]').waitFor();}
  await shot(group?'390-howl-grouped':'390-howl-solo');
  await howl.tap();
  await page.waitForFunction(()=>fixture.store.getState().battle.units.find(u=>u.id==='alpha').statuses.some(x=>x.type==='ATK_UP'));
  const statuses=await page.evaluate(()=>fixture.store.getState().battle.units.filter(u=>u.team==='ally').map(u=>[u.id,u.statuses.filter(x=>x.type==='ATK_UP'||x.type==='SPD_UP').map(x=>x.type)]));
  assert.deepEqual(statuses.map(([id,applied])=>[id,applied.length]),[['alpha',2],['ally-02',group?2:0],['ally-03',group?2:0]]);
  fork.push({group,statuses});
 }
 await load(320,568);await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,activeId:'ally-03'}})});
 const pack=page.getByRole('button',{name:/A3 PACK SUPPORT/});
 await pack.locator('[data-squad-coverage="3"]').waitFor();
 await shot('320-shadow-pack-coverage');
 await pack.tap();
 await page.waitForFunction(()=>fixture.store.getState().battle.units.filter(u=>u.team==='ally').every(u=>u.statuses.some(x=>x.type==='DEF_UP')));
 writeFileSync(`${out}/squad-fork.json`,JSON.stringify(fork,null,2));
 proof.push('HOLD: real move brings CNC and Shadow into Howl; Shadow Pack support covers all three on 320px');
 }
 await load();await page.evaluate(()=>fixture.confirmedCast('ally-03','u03-mend','alpha'));assert((await page.locator('.t-command-cue').innerText()).includes('HEAL'));await shot('390-shadow-heal');
 await load();await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,units:b.units.map(u=>({...u,hp:u.maxHp}))}});fixture.confirmedCast('ally-03','u03-mend','alpha')});assert(!(await page.locator('.t-command-cue').innerText()).includes('HEAL +'));proof.push('SHADOW positive restoration vs no-op heal, no false success');
 await load();await page.evaluate(async()=>{const {withTeammateSidegrades}=await import('/tactical-ops-src/data/shadowSidegrade.ts');const spawns=withTeammateSidegrades([{id:'alpha',defId:'alpha',c:1,r:1},{id:'ally-03',defId:'ally-03',c:1,r:2},{id:'enemy',defId:'hostile',c:2,r:1}],{shadowSidegrade:'B'});const b=fixture.engine.createBattle(null,spawns);fixture.store.setState({battle:{...b,activeId:'ally-03',mode:'selected'},busy:false});fixture.confirmedCast('ally-03',b.units.find(u=>u.id==='ally-03').skillIds[2]);});assert(await page.evaluate(()=>fixture.store.getState().battle.units.some(u=>u.statuses.some(s=>s.type==='GUARD'))));assert(!(await page.locator('.t-command-cue').innerText()).includes('prevented'));await shot('390-shadow-guard');proof.push('Real WARDEN GUARD status, neutral caption without unsupported prevention amount');
 // Defeated Alpha cannot steal current-actor status. Real PET definition + broken image fallback.
 await load();await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,activeId:'ally-03',units:b.units.map(u=>u.id==='alpha'?{...u,hp:0,defeated:true}:u)}})});assert((await page.locator('.t-status').getAttribute('aria-label')).includes('SHADOW'));assert(await page.getByText('THE PACK FIGHTS ON',{exact:true}).isVisible());
 const petArt="/images/pet_progression/v1/husky_alpha.webp";
 await page.route('**/missing-pet.png',r=>r.fulfill({status:404,body:''}));
 await page.evaluate(async art=>{
  const {tacticalPetDef}=await import('/tactical-ops-src/data/companion.ts');
  const pet=tacticalPetDef({id:'p5',name:'RELAY PET',img:art});
  const b=fixture.engine.createBattle(null,[{id:'pet:p5',defId:pet.defId,c:1,r:1,unitDef:pet},{id:'enemy',defId:'hostile',c:2,r:1}]);
  fixture.store.setState({battle:{...b,activeId:'pet:p5',mode:'selected'},busy:false})
 },petArt);
 const token=page.locator('.t-token[data-visual-unit="pet:p5"]');
 const tap=page.locator('.t-unit-hit[data-unit-id="pet:p5"]');
 await token.locator('img.body').evaluate(async el=>el.decode());
 assert.equal(await token.locator('.t-board-role-fallback').count(),0,"Real companion silhouette wins");
 const had=await tap.boundingBox(); assert.ok(had?.width&&had?.height);
 const swap=art=>page.evaluate(s=>{
  const st=fixture.store,b=st.getState().battle;
  st.setState({battle:{...b,units:b.units.map(u=>u.id==='pet:p5'?{...u,sprite:s,portrait:s}:u)}});
 },art);
 await swap('/missing-pet.png');
 await token.locator('.t-board-role-fallback').waitFor();
 assert((await page.locator('.t-status').getAttribute('aria-label')).includes('RELAY PET'));
 assert(await page.locator('.t-status-portrait-fallback').isVisible());
 assert.deepEqual(await tap.boundingBox(),had,"Fallback never changes the authoritative move / tap center");
 await shot('390-pet-fallback');
 await swap(petArt);await token.locator('img.body').evaluate(async el=>el.decode());
 assert.equal(await token.locator('.t-board-role-fallback').count(),0,"Different healthy source restores combat art");
 proof.push('Missing PVE companion stays on the board; healthy art and exact touch footprint preserved');
 // The three enemy roles remain distinguishable in a compact same-row group.
 await load(390,844);
 await page.evaluate(()=>{
  const st=fixture.store,b=st.getState().battle,labels={enemy:"SKIRMISHER",courier:"BULWARK",h3:"MARKSMAN"};
  const xs={enemy:3,courier:4,h3:5};
  st.setState({battle:{...b,units:b.units.map(u=>labels[u.id]?{...u,archetype:labels[u.id],c:xs[u.id],r:2}:u)}});
 });
 const labels=page.locator('.t-token.enemy .t-enemy-archetype');
 assert.equal(await labels.count(),3);
 const layout=await labels.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();
  return {x:r.x,y:r.y,rx:r.right,by:r.bottom,lane:n.dataset.raised,p:getComputedStyle(n).pointerEvents};
 }));
 assert(layout.filter(x=>x.lane==="true").length>=1);
 assert(layout.every(x=>x.p==="none"));
 for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
  const [a,b]=[layout[i],layout[j]];
  assert(!(Math.min(a.rx,b.rx)>Math.max(a.x,b.x)&&Math.min(a.by,b.by)>Math.max(a.y,b.y)),"Adjacent archetype captions must not overlap");
 }
 const activeTag=await page.locator(".t-token.ally.active>.t-p2-active-marker").boundingBox();
 assert(activeTag);
 assert(layout.every(r=>Math.min(r.rx,activeTag.x+activeTag.width)<=Math.max(r.x,activeTag.x)||
   Math.min(r.by,activeTag.y+activeTag.height)<=Math.max(r.y,activeTag.y)),"Role captions stay readable next to ACTIVE: "+JSON.stringify({layout,activeTag}));
 await exact();await shot("390-enemy-captions");
 proof.push("Adjacent HOUND captions stay readable, without pointer coverage");
 // A genuine last-resort missing hostile image does not remove the body cue.
 await page.route("**/missing-hound-board.webp",r=>r.fulfill({status:404,body:""}));
 const enemyTap=page.locator('.t-unit-hit[data-unit-id="enemy"]'), enemyBounds=await enemyTap.boundingBox();
 await page.evaluate(()=>{
   const st=fixture.store,b=st.getState().battle;
   st.setState({battle:{...b,units:b.units.map(u=>u.id==="enemy"?{...u,archetype:undefined,sprite:"/missing-hound-board.webp"}:u)}});
 });
 await page.locator('.t-token[data-visual-unit="enemy"] .t-board-role-fallback').waitFor();
 assert.deepEqual(await enemyTap.boundingBox(),enemyBounds,"Missing hostile art does not move its target");

 // Enemy/busy do not imply ally readiness. Reinforcement warning is not a spawn.
 await load();const allyDock=await page.locator('.t-dock').boundingBox();await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,activeId:'enemy'}})});assert.deepEqual(await page.locator('.t-dock').boundingBox(),allyDock,'Enemy/ally dock stays fixed');assert.equal(await mode(),'WAIT');assert.equal(await page.locator('.t-cell.move').count(),0);assert(await page.getByRole('button',{name:'Skip',exact:true}).isDisabled());
 await load();await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,reinforcement:{telegraphed:true,spawned:false,spawn:{c:7,r:0},triggerRound:3}}})});assert((await page.locator('.t-command-cue').innerText()).includes('REINFORCEMENT INBOUND'));await page.evaluate(()=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,reinforcement:{...b.reinforcement,spawned:true}}})});assert(!(await page.locator('.t-command-cue').innerText()).includes('REINFORCEMENT INBOUND'));proof.push('Enemy turn lockout and engine-owned reinforcement marker lifetime');
 for(const outcome of ['victory','defeat']){await load();await page.evaluate(o=>{const s=fixture.store,b=s.getState().battle;s.setState({battle:{...b,outcome:o},busy:true})},outcome);assert.equal(await page.locator('.t-act:not(:disabled)').count(),0);assert((await page.locator('.t-command-cue').innerText()).includes(outcome==='victory'?'SECURED':'FAILED'));}
 // Reduced motion, forced colors, larger host text, mute/unmute. Input remains stable.
 await load(320,568,'threat=1',true,true);await page.emulateMedia({forcedColors:'active'});await page.addStyleTag({content:'html{font-size:20px}'});await exact();const tileStyle=await page.locator('.t-threat-tile').first().evaluate(e=>({animation:getComputedStyle(e).animationName,pointer:getComputedStyle(e).pointerEvents}));assert.equal(tileStyle.animation,'none');assert.equal(tileStyle.pointer,'none');await shot('320-reduced-forced-colors-large-text');
 await load();await page.getByRole('button',{name:'Mute',exact:true}).click();await page.getByRole('button',{name:'Unmute',exact:true}).click();proof.push('Victory/loss lockout; reduced motion/forced colors/large host text and mute roundtrip');
 results.push({label:'acceptance',checks:proof});console.log(proof.join('\n'));
}

// Actual engine casts with controlled orientations; inspect the live Token pixels.
async function verifiedAllyFactory(){
 const stage=async({lite=false,reduced=false,front=false}={})=>{
  await load(390,844,"",false,reduced);
  if(lite)await page.evaluate(()=>document.documentElement.classList.add('ah-perf-lite'));
  await page.evaluate(front=>{
    const s=fixture.store,b=s.getState().battle;
    s.setState({battle:{...b,activeId:'ally-03',units:b.units.map(u=>u.id==='alpha'?{...u,c:front?2:3,r:front?5:4}
       :u.id==='ally-03'?{...u,c:2,r:4}:u.id==='ally-02'?{...u,c:1,r:1}:u.id==='enemy'?{...u,c:2,r:1}:u)}});
  },front);
  await page.waitForTimeout(150);
 };
 const shadow=()=>page.locator('.t-token[data-visual-unit="ally-03"]');
 await stage();
 const old=await shadow().locator('img.body').boundingBox();
 const heal=await page.evaluate(()=>fixture.confirmedCast('ally-03','u03-mend','alpha').events.find(e=>e.type==='heal'&&e.unitId==='alpha')?.amount);
 assert(heal>0,'accepted positive heal required for the fixture');
 const mend=shadow().locator('canvas[data-unit-skin="shadow"]');
 await mend.locator('xpath=self::*[@data-unit-frame="14" or @data-unit-frame="15"]').waitFor({state:'attached',timeout:2500});
 const now=await mend.boundingBox();
 assert(Math.abs(old.y+old.height-now.y-now.height)<4,'painted foot stays in the original grounded slot');
 assert.equal(await shadow().locator('img.body').isVisible(),false,'only one body visible');
 await shot('390-shadow-mend-confirmed');
 await page.evaluate(()=>fixture.store.setState({busy:false,combatFx:[],combatMoment:null}));
 await shadow().locator('img.body').waitFor({state:'visible'});
 assert.equal(await mend.count(),0,'legacy art restored on recovery');
 // Rear same-column Mend is expressly supported by the new confirmed-contact
 // lane (positive and missing/late controls live in verify_shadow_v3_mend_browser).
 for(const options of [{front:true},{lite:true},{reduced:true}]){
  await stage(options);
  const restored=await page.evaluate(()=>fixture.confirmedCast('ally-03','u03-mend','alpha').events.find(e=>e.type==='heal'&&e.unitId==='alpha')?.amount);
  assert(restored>0,'fallback should be exercised by a real confirmed heal');
  assert.equal(await shadow().locator('canvas').count(),0,'unsupported front orientation/Lite/Reduced preserves legacy');
 }
 await stage();
 const hit=await page.evaluate(()=>{
   const s=fixture.store,b=s.getState().battle;
   const from=b.units.find(u=>u.id==='enemy'),to=b.units.find(u=>u.id==='ally-02');
   const r=fixture.confirmedCast('enemy','hostile-strike','ally-02');
   const damage=r.events.find(e=>e.type==='damage'&&e.unitId===to.id);
   if(damage)s.setState({impactId:to.id,impactKey:1,enemyScene:{actorId:from.id,from,to,style:'melee'}});
   return damage?.amount;
 });
 assert(hit>0);
 const cnc=page.locator('.t-token[data-visual-unit="ally-02"] canvas[data-unit-skin="cnc"]');
 await cnc.waitFor({state:'visible'});
 assert.equal(await cnc.getAttribute('data-unit-pose'),'hit');
 await shot('390-cnc-authoritative-hit');
 console.log('ALLY_FACTORY_PASS',JSON.stringify({heal,hit,legacyHeight:old.height,canvasHeight:now.height}));
}
