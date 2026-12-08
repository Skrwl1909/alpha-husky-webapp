/** Exercise Pet Motion V2 through the existing modules with isolated API responses. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { cwd } from 'node:process';
import { extname, resolve, sep, join } from 'node:path';
import { chromium } from 'playwright';

const root = cwd();
const evidence = process.env.PET_V2_SCREENSHOTS;
const localArt = '/images/alpha_den/pet_kennel_l1.png';
const scripts = ['pet_motion_v1','pet_motion_v2','pet_sprite','boot_loaders','adopt','mypets','equipped','arena'];
const shell = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/equipped_v2.css">
<div id="equipped-root" style="position:relative;height:160px">
 <div id="eq-pet-companion" class="eq-pet-companion" hidden><div class="eq-pet-companion__visual"><img id="eq-pet-companion-img" class="eq-pet-companion__image"></div></div>
 <span id="eq-companion-status"></span>
</div>
${scripts.map(name => '<script src="/js/' + name + '.js"></script>').join('')}`;
const server = createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  if (path === '/') return res.writeHead(200,{'content-type':'text/html'}).end(shell);
  const art = path.match(/^\/qa-art\/(defaultpup|icywolf|rustypup)\.png$/);
  const file = resolve(root,'.'+path);
  const types = {'.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    const bytes = art ? await readFile(join(process.env.PET_V2_ORIGINALS,art[1]+'-original.png')) : await readFile(file);
    return res.writeHead(200,{'content-type':types[extname(path)] || 'application/octet-stream'}).end(bytes);
  } catch { return res.writeHead(404).end(); }
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
const keys=['defaultpup','icywolf','rustypup'];
const names=['Default Pup','Icy Wolf','Rusty Pup'];
const pet=(i) => ({
  id:'owned-'+keys[i], pet_key:keys[i], type:keys[i],
  name:names[i], img:process.env.PET_V2_ORIGINALS && i>0 ? '/qa-art/'+keys[i]+'.png' : localArt,
  archetype:i===1?'mystic':'feral',level:1,hpMax:40,is_active:i===0
});
const offers=keys.map((key,i) => ({...pet(i),petType:key, price_bones:[120,280,150][i]}));
const events=[{actor:'player',damage:15,playerHp:40,opponentHp:25},
              {actor:'opponent',damage:12,playerHp:28,opponentHp:25},
              {actor:'player',damage:25,playerHp:28,opponentHp:0}];
async function init(page) {
  await page.goto(url);
  await page.evaluate(({offers,events})=>{
    window.calls=[];
    const [a,b]=offers;
    const store=Object.fromEntries(offers.map(p=>[p.id,p]));
    window.apiPost=async (path,body)=>{
      calls.push([path,body]);
      if (path==='/webapp/adopt/state') return {offers:{bones:offers},resources:{bones:350}};
      if (path==='/webapp/pets/state') return {ok:true,pets:{activePetId:a.id,pets:store}};
      if (path==='/webapp/pet-arena/state') return {ok:true,pets:[a,b],passives:[],selectedPetId:a.id,equippedPetId:a.id,
         lastBattle:{id:'qa-receipt',mode:'practice',outcome:'victory',player:a,opponent:b,events,rewards:{}}};
      throw new Error('unexpected profile/cost operation: '+path);
    };
    Adopt.init({apiPost}); MyPets.init({apiPost}); Arena.init({apiPost});
  },{offers,events});
}
const assertSpriteReady=async (page,selector) => {
  await page.waitForFunction(sel=>document.querySelector(sel+' [data-pet-sprite]')?.__petSprite.ready,selector);
  await page.locator(selector+' [data-pet-sprite] canvas').waitFor({state:'visible'});
};
const atlas=/\/images\/pet_motion\/v2\/[^/]+-idle-1\.webp/;

try {
  if (evidence) await mkdir(evidence,{recursive:true});
  for (const width of [320,360,390,430]) {
    const page=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const requests=[], errors=[];
    page.on('request',r=>{if(atlas.test(r.url()))requests.push(r.url());});
    page.on('pageerror',e=>errors.push(e.message));
    await init(page);
    assert.deepEqual(await page.evaluate(()=>[
      PetSprite.hasBundled({petType:'defaultpup'}),
      PetSprite.hasBundled({pet_key:'defaultpup_pet',type:'defaultpup'}),
      PetSprite.hasBundled({pet_key:'defaultpup',type:'husky_alpha'}),
      PetSprite.hasBundled({type:'husky'}),
      PetSprite.hasBundled({name:'Icy Wolf',type:'icywolf_alpha'}),
      PetSprite.hasBundled({name:'Rusty Pup',type:'rustfang'}),
      PetSprite.hasClip({type:'icywolf'},'attack'),
      PetSprite.hasClip({type:'icywolf'},'sleep')
    ]),[true,true,false,false,false,false,false,false]);
    await page.evaluate(()=>Adopt.open());
    await page.getByRole('button',{name:/^View Default Pup,/}).waitFor();
    assert.deepEqual(requests,[],'gallery does not load every atlas');
    await page.getByRole('button',{name:/^View Default Pup,/}).click();
    await assertSpriteReady(page,'.adopt-detail-stage');
    assert.equal(new Set(requests).size,1,'only selected atlas');
    assert.equal(await page.getByRole('button',{name:'Preview motion'}).count(),0,'HOLD walk not exposed');
    const box=await page.locator('.adopt-detail-stage').boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=width+1);
    const load=await page.evaluate(()=>performance.getEntriesByType('resource')
       .filter(r=>r.name.includes('/v2/defaultpup-idle')).map(r=>({bytes:r.encodedBodySize,ms:Math.round(r.duration)})));
    assert.ok(load.length && load[0].bytes>0 && load[0].bytes<70000);
    if(evidence&&width===390) {
      await page.evaluate(()=>{Adopt.close();Adopt.open();});
      await page.getByRole('button',{name:/^View Icy Wolf,/}).click();
      await assertSpriteReady(page,'.adopt-detail-stage');
      await page.locator('.adopt-detail-stage').screenshot({path:join(evidence,'after.png')});
    }
    await page.evaluate(()=>{Adopt.close();return MyPets.open();});
    await assertSpriteReady(page,'[data-row="owned-defaultpup"]');
    await page.evaluate(()=>MyPets.close());
    for (const i of [0,1,2]) {
      await page.evaluate(pet=>{Equipped._activePet=pet;Equipped._syncPetCompanion();},pet(i));
      await assertSpriteReady(page,'#eq-pet-companion');
    }
    await page.evaluate(()=>Arena.open());
    await page.getByRole('button',{name:'Watch last duel'}).click();
    assert.equal(await page.locator('.pa-arena-view [data-pet-sprite]').count(),0,'Idle-only stays out of combat');
    await page.getByRole('button',{name:'Skip to result'}).click();
    assert.equal(await page.locator('[data-pa-result]').getAttribute('data-outcome'),'victory');
    assert.match(await page.locator('[data-side="player"] [data-pa-hp]').textContent(),/28 \/ 40/);
    assert.match(await page.locator('[data-side="opponent"] [data-pa-hp]').textContent(),/0 \/ 40/);
    assert.deepEqual(await page.evaluate(()=>calls.map(c=>c[0])),[...Array(evidence&&width===390?2:1).fill('/webapp/adopt/state'),'/webapp/pets/state','/webapp/pet-arena/state']);
    assert.deepEqual(errors,[]);
    console.log(width+'px: canonical base keys, actual UI, unchanged QA duel and no writes; isolated atlas transfer '+JSON.stringify(load[0]));
    await page.close();
  }
  for (const kind of ['reduced','lite','error','before']) {
    const page=await browser.newPage({viewport:{width:390,height:780},reducedMotion:kind==='reduced'?'reduce':'no-preference',isMobile:true,hasTouch:true});
    let count=0;
    page.on('request',r=>{if(atlas.test(r.url())) count++;});
    if(kind==='error') await page.route(atlas, r=>r.abort());
    await init(page);
    if(kind==='before') await page.evaluate(()=>{delete window.AHPetMotionV2;delete window.AHPetMotionV1;});
    if(kind==='lite') await page.evaluate(()=>document.body.classList.add('ah-perf-lite'));
    await page.evaluate(()=>Adopt.open());
    await page.getByRole('button',{name:kind==='before'?/^View Icy Wolf,/:/^View Default Pup,/}).click();
    const stage=page.locator('.adopt-detail-stage');
    await stage.locator('img').waitFor();
    if(kind==='error') await page.waitForFunction(()=>document.querySelector('.adopt-detail-stage [data-pet-sprite]')?.__petSprite.failed);
    assert.equal(await stage.locator('canvas:visible').count(),0);
    if(kind!=='error') assert.equal(count,0);
    if(kind==='before'&&evidence) {
      await stage.locator('img').evaluate(async el=>el.decode());
      await stage.screenshot({path:join(evidence,'before.png')});
    }
    if(kind==='lite') {
      await page.evaluate(()=>document.body.classList.remove('ah-perf-lite'));
      await assertSpriteReady(page,'.adopt-detail-stage');
    }
    console.log(kind+': static fallback PASS');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(done=>server.close(done));
}
