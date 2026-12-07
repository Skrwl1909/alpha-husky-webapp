/** Exercise production consumer modules with read-only contract-shaped fixtures. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { cwd } from 'node:process';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = cwd();
const config = process.env.PET_MOTION_REGISTRY || '/js/pet_motion_v1.js';
const sourceArt = '/images/alpha_den/pet_kennel_l1.png';
const mime = {'.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp'};
const scripts = [config,'/js/pet_sprite.js','/js/boot_loaders.js','/js/adopt.js','/js/mypets.js','/js/equipped.js','/js/world_exploration_path.js','/js/arena.js'];
const shell = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/equipped_v2.css">
<div id="map" style="position:relative;width:340px;height:200px"></div>
<div id="equipped-root" style="position:relative;height:160px">
 <div id="eq-pet-companion" class="eq-pet-companion" hidden><div class="eq-pet-companion__visual"><img id="eq-pet-companion-img" class="eq-pet-companion__image"></div></div>
 <span id="eq-companion-status"></span>
</div>
${scripts.map(path => '<script src="' + path + '"></script>').join('')}`;
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (path === '/') return response.writeHead(200, {'content-type':'text/html'}).end(shell);
  const local = resolve(root, '.' + path);
  if (!local.startsWith(root + sep)) return response.writeHead(403).end();
  try {
    const bytes = await readFile(local);
    response.writeHead(200, {'content-type': mime[extname(path)] || 'application/octet-stream'}).end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0,'127.0.0.1',done));
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
const pilot = { id:'owned-pilot', pet_key:'rustypup', name:'Rusty Pup', img:sourceArt, archetype:'feral', level:1, is_active:true, hpMax:40 };
const other = {id:'owned-other', pet_key:'not-the-pilot', name:'Rusty Pup', img:sourceArt, archetype:'trickster', hpMax:40};

async function init(page) {
  await page.goto(url);
  assert.ok(await page.evaluate(pet => PetSprite.hasBundled(pet), pilot), 'real registry resolves the canonical species');
  await page.evaluate(({pilot,other}) => {
    window.calls = [];
    window.apiPost = async (path, body) => {
      calls.push([path,body]);
      if (path === '/webapp/adopt/state') return {offers:{bones:[{...pilot, petType:pilot.pet_key}]},resources:{bones:200}};
      if (path === '/webapp/pets/state') return {ok:true,pets:{activePetId:pilot.id,pets:{[pilot.id]:pilot,[other.id]:other}}};
      if (path === '/webapp/pet-arena/state') return {ok:true,pets:[pilot,other],passives:[], selectedPetId:pilot.id, equippedPetId:pilot.id,
        lastBattle:{id:'confirmed',mode:'practice',outcome:'defeat',player:pilot,opponent:other,
          events:[
            {actor:'player',playerHp:40,opponentHp:40,damage:0,dodge:true},
            {actor:'opponent',playerHp:22,opponentHp:40,damage:18},
            {actor:'opponent',playerHp:0,opponentHp:40,damage:22}],
          rewards:{}}};
      throw new Error('unexpected contract ' + path);
    };
    Adopt.init({apiPost}); MyPets.init({apiPost}); Arena.init({apiPost});
    window.motionMap = (phase, previousPhase, petKey=pilot.pet_key) => {
      const sector = current => ({pathOfProof:{configured:true,enabled:true,pathId:'path-fixture',phase:current,selectedScout:{petId:pilot.id,petKey,name:pilot.name,imageUrl:pilot.img},
        config:{origin:{x:50,y:50},checkpoints:[{x:110,y:50},{x:180,y:90}],destination:{x:280,y:140}}}});
      WorldExplorationPath.renderRoute({ host:document.querySelector('#map'), sector:sector(phase), previousSector:sector(previousPhase),projection:{worldBounds:{width:340,height:200}} });
    };
  },{pilot,other});
}

const state = (locator) => locator.evaluate(el => el.__petSprite?.state);
const visibleCanvas = async (page, selector) => {
  const locator = page.locator(selector + ' [data-pet-sprite] canvas');
  await locator.waitFor({state:'visible'});
  return locator;
};

try {
  const page = await browser.newPage({viewport:{width:390,height:740}});
  const errors = [];
  page.on('pageerror', err => errors.push(err));
  await init(page);

  await page.evaluate(() => Adopt.open());
  await page.getByRole('button',{name:/View Rusty Pup/}).click();
  await visibleCanvas(page,'.adopt-detail-stage');
  await page.getByRole('button',{name:'Preview motion'}).click();
  assert.equal(await state(page.locator('.adopt-detail-stage [data-pet-sprite]')), 'walk');
  await page.evaluate(() => { Adopt.close(); return MyPets.open(); });
  await visibleCanvas(page,'[data-row="owned-pilot"]');
  assert.equal(await page.locator('[data-row="owned-other"] [data-pet-sprite]').count(),0,'same visible name does not select pilot atlas');
  await page.evaluate(() => MyPets.close());

  await page.evaluate(pet => { Equipped._activePet = pet; Equipped._syncPetCompanion(); },pilot);
  await visibleCanvas(page,'#eq-pet-companion');
  assert.equal(await page.locator('#eq-pet-companion-img').evaluate(img => getComputedStyle(img).visibility),'hidden');
  await page.evaluate(pet => { Equipped._activePet = pet; Equipped._syncPetCompanion(); },other);
  await page.waitForFunction(() => document.querySelector('#eq-pet-companion-img').naturalWidth > 0);
  assert.equal(await page.locator('#eq-pet-companion [data-pet-sprite]').count(),0,'Armory destroys pilot when equipped record changes');

  await page.evaluate(() => motionMap('TRACE_CHOICE','TRACE_CHOICE'));
  await visibleCanvas(page,'#map');
  assert.equal(await state(page.locator('#map [data-pet-sprite]')), 'idle');
  await page.evaluate(() => motionMap('ENCOUNTER_READY','TRACE_CHOICE'));
  const walking = await visibleCanvas(page,'#map');
  assert.equal(await state(page.locator('#map [data-pet-sprite]')), 'walk');
  assert.equal(await walking.evaluate(canvas => canvas.style.scale), '-1 1','left-facing atlas turns east');
  await page.waitForFunction(() => document.querySelector('#map [data-pet-sprite]')?.__petSprite.state === 'idle');
  await page.evaluate(() => motionMap('TRACE_CHOICE','TRACE_CHOICE','unknown'));
  assert.equal(await page.locator('#map [data-pet-sprite]').count(),0);

  await page.evaluate(() => Arena.open());
  await visibleCanvas(page,'[data-pa-preview]');
  await page.getByRole('button',{name:'Watch last duel'}).click();
  const attacker = await visibleCanvas(page,'[data-actor="player"]');
  assert.equal(await attacker.evaluate(canvas => getComputedStyle(canvas).scale),'-1 1','left-side pilot faces opponent');
  await page.getByRole('button',{name:'Pause', exact:true}).click();
  assert.equal(await page.locator('[data-actor="player"]').getAttribute('data-phase'),'attack');
  assert.equal(await page.locator('[data-actor="opponent"]').getAttribute('data-phase'),'dodge');
  await page.getByRole('button',{name:'Play', exact:true}).click();
  assert.equal(await state(page.locator('[data-actor="player"] [data-pet-sprite]')),'hurt');
  assert.equal(await page.locator('[data-actor="opponent"] [data-pet-sprite]').count(),0);
  assert.match(await page.locator('[data-side="player"] [data-pa-hp]').textContent(), /22/);
  await page.getByRole('button',{name:'Skip to result'}).click();
  assert.equal(await state(page.locator('[data-actor="player"] [data-pet-sprite]')),'defeat');
  assert.equal(await page.locator('[data-pa-result]').getAttribute('data-outcome'),'defeat');
  assert.match(await page.locator('[data-side="player"] [data-pa-hp]').textContent(), /0 \/ 40/);
  assert.deepEqual(await page.evaluate(() => calls.map(x=>x[0])),['/webapp/adopt/state','/webapp/pets/state','/webapp/pet-arena/state']);
  assert.deepEqual(errors,[]);
  await page.close();

  const reduced = await browser.newPage({viewport:{width:320,height:660},reducedMotion:'reduce'});
  await init(reduced);
  await reduced.evaluate(() => motionMap('ENCOUNTER_READY','TRACE_CHOICE'));
  const reducedMap = reduced.locator('#map [data-pet-sprite]');
  await reducedMap.waitFor();
  assert.equal(await state(reducedMap),'idle');
  assert.equal(await reducedMap.locator('canvas').isVisible(),false);
  await reducedMap.locator('img').waitFor();
  await reduced.close();

  const fallback = await browser.newPage({viewport:{width:430,height:840}});
  await init(fallback);
  const sheet = await fallback.evaluate(() => AHPetMotionV1.rustypup.spriteSheetUrl);
  await fallback.route(new URL(sheet,url).href, route => route.abort());
  await fallback.evaluate(() => { Equipped._activePet = {pet_key:'rustypup',img:'/images/alpha_den/pet_kennel_l1.png',name:'Rusty Pup'}; Equipped._syncPetCompanion(); });
  await fallback.waitForFunction(() => document.querySelector('#eq-pet-companion [data-pet-sprite]')?.__petSprite.failed);
  assert.equal(await fallback.locator('#eq-pet-companion-img').evaluate(img => getComputedStyle(img).visibility),'visible');
  await fallback.close();
  const recovery = await browser.newPage();
  await recovery.route('**' + config, route => route.abort());
  await recovery.goto(url);
  assert.equal(await recovery.evaluate(() => !!window.AHPetMotionV1),false);
  await recovery.evaluate(() => AHBootLoaders.ensurePetSpriteLoaded());
  assert.equal(await recovery.evaluate(pet => PetSprite.hasBundled(pet),pilot),true,'optional registry can recover without reloading app');
  await recovery.close();
  console.log('Pet Motion consumers PASS: Adoption preview, active My Pets, Armory switch/fallback, world movement/reduced motion, confirmed Arena replay, no writes.');
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
