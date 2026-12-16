import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const shell = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui,sans-serif;background:#17273a;color:white}</style><div id="app"><button id="open">Open Arena</button><p id="preserved">World Map</p></div>
<script src="/js/pet_sprite.js"></script><script src="/js/boot_loaders.js"></script><script src="/js/mypets.js"></script>
<script>
window.apiPost = async (path, body) => {
 const r = await fetch(path, { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify(body) });
 const data = await r.json();
 if (!r.ok) throw Object.assign(new Error(data.reason || r.statusText), { status:r.status, data });
 return data;
};
window.AHBootLoaders.init({ apiPost:window.apiPost });
window.MyPets.init({ apiPost:window.apiPost });
document.querySelector("#open").onclick = async () => { await window.ensureArenaLoaded(); await window.Arena.open() };
</script>`;
const mime = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.jpg':'image/jpeg', '.webp':'image/webp', '.png':'image/png' };
const server = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://localhost').pathname;
  if (p === '/') { res.writeHead(200, { 'content-type':'text/html' }).end(shell); return; }
  if (p.startsWith('/webapp/')) { res.writeHead(404).end('{}'); return; }
  const name = resolve(root, '.' + p);
  if (!name.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { res.writeHead(200, { 'content-type': mime[extname(name)] || 'application/octet-stream' }).end(await readFile(name)); }
  catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({args:['--no-sandbox'],executablePath:process.env.PET_ARENA_CHROMIUM});

const localArt = process.env.PET_ARENA_EXISTING_ART;
const artSrc = name => localArt ? 'https://res.cloudinary.com/dnjwvxinh/image/upload/v1767699377/pets/'+name+'.png' : '';
const pets = [
  { id:'ash', name:'Ash', species:'husky_alpha', archetype:'feral', level:10, icon:'https://app.alphahusky.win/images/pet_progression/v1/husky_alpha.webp' },
  { id:'veil', name:'Veil', archetype:'mystic', level:3, icon:artSrc('darkhuskypup') },
];
const duel = {
  id:'duel-confirmed', mode:'practice', outcome:'victory',
  player:{...pets[0],hpMax:80,icon:'https://res.cloudinary.com/dnjwvxinh/image/upload/pets/husky_alpha.png'}, opponent:{name:'Relay Shade',archetype:'mystic',hpMax:57,icon:artSrc('darkhuskypup')},
  events:[
    { actor:'opponent', playerHp:80, opponentHp:57, damage:0, dodge:true, effects:[] },
    { actor:'player', playerHp:80, opponentHp:37, damage:20, critical:true, effects:[{key:'blood_rage',side:'player',amount:7}] },
    { actor:'player', playerHp:80, opponentHp:0, damage:37, effects:[] }
  ],
  rewards:{scrap:2,petXp:3}
};

async function permitOfflineArt(page) {
  if (!localArt) return;
  await page.route('https://res.cloudinary.com/**', route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1);
    const permitted = ['husky.png','darkhuskypup.png','fennecfox.png'];
    if (!permitted.includes(name)) return route.abort();
    return route.fulfill({path:resolve(localArt,name),contentType:'image/png'});
  });
}
async function connect(page, {legacy = false} = {}) {
  let level = 0, dust = 7, lost = false, queue = null, lastBattle = null, equippedPetId = 'ash';
  let retryReceipt = null;
  let upgrades = [], starts = 0, practices = 0;
  function model(petId = 'ash') {
    return { ok:true, pets, selectedPetId:petId, equippedPetId, resources:{runeDust:dust,moonstoneOrb:2},
      queue, lastBattle, freeLeft:2, rank:{name:'Scout',points:11,wins:2,losses:3}, passives:[{
        key:'blood_rage', name:'Blood Rage', level, maxLevel:10,
        currentEffect:level ? 'Confirmed effect at level 1' : 'Not unlocked', nextEffect:level ? 'Level 2 preview' : 'Level 1 preview',
        cost:{runeDust:4,moonstoneOrb:1}, canUpgrade:dust >= 4
      }] };
  }
  await page.route('**/webapp/**', async route => {
    const endpoint = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() || {};
    const reply = (json, status = 200) => route.fulfill({json,status});
    if (endpoint === '/webapp/pet-arena/state') {
      return legacy ? reply({ok:false},404) : reply(model(body.petId || equippedPetId));
    }
    if (endpoint === '/webapp/pet-arena/passive/upgrade') {
      upgrades.push(body);
      if (retryReceipt?.run === body.run_id) return reply(retryReceipt.response);
      assert.equal(body.expectedLevel, level);
      dust -= 4; level++;
      retryReceipt = {run:body.run_id,response:model(body.petId)};
      // The first confirmation is lost after commit. Retrying must preserve the run ID.
      if (!lost) { lost = true; return route.abort('failed'); }
      return reply(retryReceipt.response);
    }
    if (endpoint === '/webapp/pet-arena/queue') {
      starts++;
      assert.equal(body.petId,equippedPetId);
      assert.ok(body.run_id);
      queue = { id:'queue-real', petId:equippedPetId, practiceIn:0, expiresIn:30 };
      return reply(model(equippedPetId));
    }
    if (endpoint === '/webapp/pet-arena/practice') {
      practices++;
      assert.equal(body.queueId,'queue-real');
      queue = null; lastBattle = duel;
      return reply({...model(equippedPetId),battle:duel});
    }
    if (endpoint === '/webapp/pets/set') {
      equippedPetId = body.petId;
      return reply({ok:true});
    }
    if (endpoint === '/webapp/pets/state') {
      return reply({ok:true,pets:{activePetId:equippedPetId,pets:Object.fromEntries(pets.map(p => [p.id,p]))}});
    }
    if (endpoint === '/webapp/arena/last') return reply({ok:true,battle_id:duel.id});
    if (endpoint === '/webapp/arena/replay') return reply({ok:true,data:{
      p1:{name:'Opponent',hpMax:52},p2:{name:'Your Ash',hpMax:60},p1_uid:8,p2_uid:4,you_are_p1:false,winner_uid:4,
      steps:[{who:'enemy',pHp:0,eHp:60,dmg:52,crit:true}]
    }});
    return reply({ok:false},404);
  });
  return { get upgrades(){return upgrades}, get starts(){return starts},get practices(){return practices} };
}

async function competitivePair(request, context = {}) {
  const sides = [];
  let dropped = false;
  try {
    for (let index = 0; index < 2; index++) {
      const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce"});
      const dm = page.getByRole("dialog",{name:"Pet Arena"});
      const open = page.getByRole("button",{name:"Open Arena"});
      const waiting = dm.locator("[data-pa-waiting]");
      sides.push({page,dm,open,waiting});
      await permitOfflineArt(page);
      await page.route("**/webapp/**", async route => {
        const path = new URL(route.request().url()).pathname;
        const body = route.request().postDataJSON();
        if (index === 0 && dropped && path.endsWith("/state")) return route.abort("failed");
        const {status, json} = await request(index,path,body);
        await route.fulfill({status,json});
      });
      await page.goto(url);
      await open.tap();
      await waiting.getByText("No opponents waiting right now.",{exact:true}).waitFor();
      if (context.ranking) {
        await dm.getByRole("button",{name:"Leaderboard",exact:true}).tap();
        await dm.getByText("No ranked contenders yet.",{exact:true}).waitFor();
        await dm.getByRole("button",{name:"Go to matchmaking",exact:true}).tap();
        await waiting.getByText("No opponents waiting right now.",{exact:true}).waitFor();
      }
    }
    const [a,b] = sides;
    const start = side => side.dm.getByRole("button",{name:"Find opponent"}).tap();
    const leave = side => side.dm.getByRole("button",{name:"Leave queue"}).tap();
    const close = side => side.dm.getByRole("button",{name:"Close Pet Arena"}).tap();
    const expectedCount = (side,count) => side.waiting.getByText(count ? "1 opponent waiting." : "No opponents waiting right now.",{exact:true}).waitFor();
    await start(a);
    if (context.matchSearch) {
      const search = a.dm.locator('[data-pa-search]');
      await search.getByText("Searching for an opponent…",{exact:true}).waitFor();
      const signal = search.locator("[data-pa-signal]");
      assert.equal(await signal.isVisible(),false,"No proof in queue response");
      if (context.ownerSignal) {
        await signal.waitFor({state:"visible",timeout:20000});
        assert.match(await signal.textContent(),/Eligible players can see this search in game/);
      }
      assert.doesNotMatch(await search.innerText(),/Telegram|notified/i);
      assert.match(await search.locator("[data-pa-countdown]").textContent(),/^Practice (unlocks in [1-9][0-9]*s|ready)/);
      assert.equal(await search.locator(".pa-search-radar i").evaluate(e=>getComputedStyle(e).animationName),"none");
      await a.page.evaluate(()=>document.documentElement.classList.add("ah-perf-lite"));
      await a.page.emulateMedia({reducedMotion:"no-preference"});
      const scan=search.locator(".pa-search-radar i");
      assert.equal(await scan.evaluate(e=>getComputedStyle(e).animationName),"pa-search-scan");
      const angle=await scan.evaluate(e=>getComputedStyle(e).transform);
      await a.page.waitForFunction(before=>getComputedStyle(document.querySelector(".pa-search-radar i")).transform!==before,angle);
      await a.page.evaluate(()=>document.getElementById("petArenaModal").setAttribute("data-pa-background",""));
      assert.equal(await scan.evaluate(e=>getComputedStyle(e).animationName),"none");
      await a.page.evaluate(()=>document.getElementById("petArenaModal").removeAttribute("data-pa-background"));
      await a.page.emulateMedia({reducedMotion:"reduce"});
      assert.equal(await scan.evaluate(e=>getComputedStyle(e).animationName),"none");

      if (context.screens) await a.page.screenshot({path:context.screens + "/own-search.png"});
      dropped = true;
      await search.getByText("Reconnecting…",{exact:true}).waitFor();
      assert.equal(await search.getByRole("button",{name:"Enter practice"}).isDisabled(),true);
      assert.equal(await signal.isVisible(),false,"Disconnected queue must not retain proof");
      dropped = false;
      await search.getByText("Searching for an opponent…",{exact:true}).waitFor();
    } else if (context.screens) {
      await a.dm.getByRole("button",{name:"Leave queue"}).waitFor();
      await a.page.screenshot({path:context.screens + "/own-search.png"});
    }
    await expectedCount(b,1);
    if (context.screens) await b.page.screenshot({path:context.screens + "/waiting.png"});
    await leave(a);
    await a.dm.getByText("Left the queue.",{exact:true}).waitFor();
    assert.equal(await a.dm.locator("[data-pa-search]").count(),0);
    await expectedCount(b,0);
    await start(a);
    await expectedCount(b,1);
    await close(a);
    await start(b);
    const finish = side => side.dm.getByRole("button",{name:"Skip to result"}).tap();
    await finish(b);
    await a.open.tap();
    await a.dm.getByRole("button",{name:"Watch duel result"}).tap();
    await finish(a);
    const states = await Promise.all([0,1].map(i=>request(i,"/webapp/pet-arena/state",{}).then(x=>x.json)));
    assert.ok(states[0].lastBattle.id);
    assert.equal(states[0].lastBattle.id,states[1].lastBattle.id);
    assert.deepEqual(states.map(s=>s.rank.points).sort((a,b)=>a-b),[-4,10]);
    for (const [i, side] of sides.entries()) {
      const receipt = states[i].lastBattle;
      assert.match(await side.dm.locator("[data-pa-result]").textContent(),receipt.outcome === "win" ? /Victory/ : /Defeat/);
      const last = receipt.events.at(-1);
      assert.match(await side.dm.locator("[data-side=player] progress").getAttribute("aria-valuetext"),new RegExp("^"+last.playerHp+" of "));
      if (context.ranking) {
        assert.equal(await side.dm.locator("[data-pa-rank-delta]").textContent(),
            `Ranking: ${receipt.rankChange.delta > 0 ? "+" : ""}${receipt.rankChange.delta} pts · ${receipt.rankChange.pointsAfter} pts after duel`);
      }
      await side.dm.getByRole("button",{name:"Replay duel"}).tap();
      await finish(side);
      assert.deepEqual((await request(i,"/webapp/pet-arena/state",{})).json.rank,states[i].rank);
    }
    if (context.screens) await a.page.screenshot({path:context.screens + "/recovered-result.png"});
    if (context.ranking) {
      for (const [i, side] of sides.entries()) {
        await side.dm.getByRole("button",{name:"Back to Arena"}).tap();
        await side.dm.getByRole("button",{name:"Leaderboard",exact:true}).tap();
        const own = side.dm.locator("[data-pa-your-rank]");
        await own.waitFor();
        const position = states[i].rank.points > 0 ? 1 : 2;
        assert.match(await own.textContent(), new RegExp(`#${position} · ${states[i].rank.points} pts`));
        assert.equal(await side.dm.locator(".pa-podium-slot").count(),2);
        assert.equal(await side.dm.locator(".pa-podium-slot[data-you]").getAttribute("data-place"),String(position));
        for (const width of [320,390,430]) {
          await side.page.setViewportSize({width,height:844});
          assert.equal(await side.dm.locator("[data-pa-scroll]").evaluate(el=>el.scrollWidth <= el.clientWidth),true);
          assert.ok((await side.dm.getByRole("button",{name:"Go to matchmaking"}).boundingBox())?.height >= 44);
        }
        await side.page.setViewportSize({width:390,height:844});
      }
      if (context.screens) await sides[0].page.screenshot({path:context.screens + "/ranking.png"});
    }
    return {matched:true,eventCounts:states.map(s=>s.lastBattle.events.length),recovered:true,rankDeltas:states.map(s=>s.rank.points)};
  } finally {
    await Promise.all(sides.map(side=>side.page.close()));
  }
}

function competitiveFixture({ownerSignal = false} = {}) {
  let queued = [null,null], battles = [null,null], points = [0,0], id = 0;
  return async (i,path,body) => {
    const j = 1-i;
    const ownPet = pets[i];
    let leaveStatus, battle;
    if (path === "/webapp/pet-arena/queue") {
      assert.equal(body.petId,ownPet.id);
      assert.ok(body.run_id);
      queued[i] = {id:"queue-test-"+ ++id,petId:ownPet.id,practiceIn:180,expiresIn:600,canLeave:true};
      if (queued[j]) {
        queued = [null,null];
        battles = [
          {...duel,mode:"ranked",outcome:"win"},
          {...duel,mode:"ranked",outcome:"loss"}
        ];
        points = [10,-4];
        battle = battles[i];
      }
    } else if (path === "/webapp/pet-arena/leave") {
      assert.equal(body.queueId,queued[i].id);
      assert.ok(body.run_id);
      queued[i] = null;
      leaveStatus = "cancelled";
    } else if (path !== "/webapp/pet-arena/state") return {status:404,json:{ok:false}};
    return {status:200,json:{ok:true,pets:[ownPet],selectedPetId:ownPet.id,equippedPetId:ownPet.id,
      resources:{},passives:[],queue:queued[i] && {...queued[i],...(ownerSignal && path.endsWith("/state")
        ? {packSignalVisibility:{state:"eligible_viewers",ttlMs:9500}} : {})},waitingCount:Number(Boolean(queued[j])),freeLeft:2,
      rank:{name:"Scout",points:points[i]},lastBattle:battles[i],leaveStatus,battle}};
  };
}
try {
  const page = await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});
  const fail = [];
  page.on('pageerror', error => fail.push(error));
  await permitOfflineArt(page);
  const backend = await connect(page);
  await page.goto(url);
  await page.getByRole('button',{name:'Open Arena'}).click();
  const dialog = page.getByRole('dialog',{name:'Pet Arena'});
  await dialog.getByRole('button',{name:'Find opponent'}).waitFor();
  const assertAlphaArt = async loc => {
    assert.match(await loc.getAttribute('src'), /\/images\/pet_progression\/v1\/husky_alpha[.]webp$/);
    assert.equal(await loc.evaluate(async img=>{await img.decode();return img.naturalWidth}),512);
  };
  await assertAlphaArt(page.locator('[data-pa-preview] img'));
  const actor = dialog.getByRole('combobox',{name:'Owned companions'});
  await actor.selectOption('veil');
  await dialog.getByRole('button',{name:'Equip companion'}).waitFor();
  assert.equal(backend.starts,0);
  await dialog.getByRole('button',{name:'Equip companion'}).click();
  await dialog.getByRole('button',{name:'Find opponent'}).waitFor();
  await actor.selectOption('ash');
  await dialog.getByRole('button',{name:'Equip companion'}).click();
  await dialog.getByRole('button',{name:'Find opponent'}).waitFor();
  // Use the equipped pet without mutating that choice through the queue.
  await dialog.getByRole('button',{name:'Find opponent'}).click();
  await dialog.getByRole('button',{name:'Enter practice'}).click();
  const duelAlphaArt = page.locator('[data-actor=player] .pa-art img');
  await assertAlphaArt(duelAlphaArt);
  assert.equal(await duelAlphaArt.evaluate(img=>img.style.transform),'scaleX(-1)','known left-facing portrait looks into the ring');
  assert.equal(await page.locator('[data-pa-preview] img').count(),0);
  await dialog.getByRole('button',{name:'Next event'}).click();
  assert.match(await page.locator('[data-pa-event]').textContent(),/was dodged/);
  assert.equal(await page.locator('[data-pa-event-count]').textContent(),'1 / 3');
  assert.equal(await page.locator('.pa-matchup').textContent(),'Practice · no archetype matchup bonus');
  assert.equal(await page.locator('.pa-fighter[data-side=opponent] .pa-badge').count(),0,'Training bot has no applicable matchup badge');
  const cue = page.locator("[data-pa-strike-cue]");
  assert.equal(await cue.textContent(),'Dodge');
  assert.equal(await cue.getAttribute('data-side'),'player');
  assert.equal(await cue.getAttribute('aria-hidden'),'true');
  const playerPortrait = page.locator('[data-actor=player]');
  const opponentPortrait = page.locator('[data-actor=opponent]');
  assert.equal(await playerPortrait.getAttribute('data-recorded-role'),'dodge');
  assert.equal(await opponentPortrait.getAttribute('data-recorded-role'),'source');
  assert.equal(await page.locator('.pa-trigger-icon').count(),0);
  await dialog.getByRole('button',{name:'Next event'}).click();
  assert.match(await page.locator('[data-pa-event]').textContent(),/Critical.*Blood Rage/);
  assert.equal(await page.locator('[data-pa-event-count]').textContent(),'2 / 3');
  assert.equal(await page.locator('.pa-event').getAttribute('data-emphasis'),'critical');
  assert.equal(await cue.textContent(),'Critical · 20 dmg');
  assert.equal(await cue.getAttribute('data-side'),'opponent');
  assert.equal(await playerPortrait.getAttribute('data-recorded-role'),'source');
  assert.equal(await opponentPortrait.getAttribute('data-recorded-role'),'critical');
  assert.equal(await page.locator('.pa-actor[data-phase=attack]').count(),0);
  assert.equal(await page.locator('.pa-trigger-icon').count(),1);
  assert.match(await page.locator('.pa-trigger-icon').getAttribute('src'),/blood_rage\.webp$/);
  if (process.env.PET_ARENA_TRIGGER_SCREENSHOT) await page.screenshot({path:process.env.PET_ARENA_TRIGGER_SCREENSHOT,fullPage:true});
  for (const width of [320,360,390,430]) {
    await page.setViewportSize({width,height:720});
    const anchors = await page.locator('.pa-arena-view').evaluate(view => {
      const r = view.getBoundingClientRect();
      const image = view.querySelector('.pa-ground').getBoundingClientRect();
      const actors = Array.from(view.querySelectorAll('.pa-actor')).map(a => a.getBoundingClientRect());
      return { r:r.toJSON(), image:image.toJSON(), actors:actors.map(a=>a.toJSON()) };
    });
    const badge = await cue.boundingBox(), arena = anchors.r;
    assert.ok(badge && badge.x >= arena.x && badge.x + badge.width <= arena.x + arena.width);
    assert.ok(badge.y >= Math.max(...anchors.actors.map(a=>a.bottom)));
    const artY = anchors.image.top + .52 * anchors.image.height;
    assert.ok(anchors.actors.every(a => Math.abs(a.bottom - artY) < 1));
    assert.ok(anchors.actors.every(a => a.width >= arena.width * .37 && a.height >= arena.height * .61 && a.top >= arena.top - 1));
    assert.ok(anchors.actors[0].right < anchors.actors[1].left, 'larger portraits cannot collide');
    for (const [index,x] of [.20,.80].entries()) {
      assert.ok(Math.abs(anchors.actors[index].x + anchors.actors[index].width/2 - (anchors.image.x + anchors.image.width*x)) < 1);
    }
  }
  await page.setViewportSize({width:320,height:720});
  await dialog.getByRole('button',{name:'Skip to result'}).click();
  assert.equal(await page.locator('[data-side=opponent] progress').getAttribute('aria-valuetext'),'0 of 57 HP');
  assert.match(await page.locator('[data-pa-result]').textContent(),/Victory[\s\S]*\+2 Scrap.*\+3 pet XP/);
  assert.equal(await page.locator('[data-recorded-role]').count(),0,'terminal receipt clears active floor cues');
  if (process.env.PET_ARENA_DUEL_SCREENSHOT) {
    if (localArt) await page.locator('.pa-actor .pa-art > img:not(.pa-art-fallback)').first().evaluate(async img=>await img.decode());
    await page.screenshot({path:process.env.PET_ARENA_DUEL_SCREENSHOT,fullPage:true});
  }
  await dialog.getByRole('button',{name:'Replay duel'}).click();
  await dialog.getByRole('button',{name:'Skip to result'}).click();
  assert.equal(backend.starts,1);
  assert.equal(backend.practices,1);
  await dialog.getByRole('button',{name:'Improve pet'}).click();
  await dialog.getByText('Level 1 preview').waitFor();
  await dialog.getByRole('button',{name:'Upgrade',exact:true}).click();
  await dialog.getByRole('button',{name:'Confirm Lv 1'}).click();
  await dialog.getByRole('button',{name:'Confirm previous action'}).click();
  await dialog.getByText('Confirmed effect at level 1').waitFor();
  assert.equal(backend.upgrades.length,2);
  assert.deepEqual(backend.upgrades[0],backend.upgrades[1]);
  assert.match(await page.locator('[data-pa-content]').textContent(),/3 Rune Dust/);
  for (const width of [320,360,390,430]) {
    await page.setViewportSize({width,height:720});
    const layout = await dialog.evaluate(node => {
      const panel = node.getBoundingClientRect();
      return { width:panel.width,left:panel.left,right:panel.right,viewport:innerWidth,
        over:node.querySelector('.pa-scroll').scrollWidth > node.querySelector('.pa-scroll').clientWidth,
        minimum:Math.min(...[...node.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.getBoundingClientRect().height)) };
    });
    assert.ok(layout.left >= 0 && layout.right <= width && !layout.over && layout.minimum >= 44, JSON.stringify(layout));
  }
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--tg-content-safe-area-inset-top','46px');
    document.documentElement.style.setProperty('--tg-safe-area-inset-top','36px');
    document.documentElement.style.setProperty('--ah-chrome-top','87px');
    document.documentElement.style.setProperty('--ah-safe-right','24px');
    document.documentElement.style.setProperty('--tg-content-safe-area-inset-bottom','21px');
    document.documentElement.style.setProperty('--tg-safe-area-inset-bottom','28px');
  });
  const safe = await dialog.evaluate(node => node.getBoundingClientRect().toJSON());
  assert.ok(safe.top >= 87 && safe.bottom <= 720 - 49 && safe.right <= 430 - 24, JSON.stringify(safe));
  if (process.env.PET_ARENA_SCREENSHOT) await page.screenshot({path:process.env.PET_ARENA_SCREENSHOT,fullPage:true});
  await page.evaluate(() => document.documentElement.style.removeProperty('--ah-chrome-top'));
  const combined = await dialog.boundingBox();
  assert.ok(combined.y >= 82, JSON.stringify(combined));
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(),0);
  assert.equal(await page.locator('#preserved').textContent(),'World Map');
  await page.evaluate(() => window.MyPets.open());
  await page.getByRole('button',{name:'Arena passives'}).first().click();
  await dialog.getByRole('button',{name:'My Companion',exact:true}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:'My Companion',exact:true}).getAttribute('aria-pressed'),'true');
  await dialog.getByRole('button',{name:'Close Pet Arena'}).click();
  // Both Escape and the explicit CTA return to the real host.
  await page.evaluate(() => { window.hostReturns = 0; return window.Arena.open({tab:'passives',onReturn:() => window.hostReturns++}); });
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => window.hostReturns),1);
  await page.evaluate(() => window.Arena.open({tab:'passives',onReturn:() => window.hostReturns++}));
  await dialog.getByRole('button',{name:'Back to War Table'}).click();
  assert.equal(await page.evaluate(() => window.hostReturns),2);
  assert.deepEqual(fail,[]);
  await page.close();

  const old = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await connect(old,{legacy:true});
  await old.route('**/js/arena.js?**', route => {
    if (old._arenaLoaderFailed) return route.continue();
    old._arenaLoaderFailed = true;
    return route.abort('failed');
  });
  await old.goto(url);
  // Simulate the shared loader's stale-tag behavior on a failed fetch.
  await old.evaluate(() => {
    window.AHBootLoaders.init({loadScript:src=>new Promise((resolve,reject)=>{
      if ([...document.scripts].some(s=>s.src.includes(src))) { resolve(); return; }
      const tag = document.createElement('script');
      tag.src = src;
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    })});
  });
  await assert.rejects(old.evaluate(() => window.ensureArenaLoaded()));
  assert.equal(await old.locator('script[src*="js/arena.js"]').count(),0);
  await old.getByRole('button',{name:'Open Arena'}).click();
  await old.getByText('Pet Arena is currently unavailable.', {exact:false}).waitFor();
  await old.getByRole('button',{name:'Watch last duel'}).click();
  await old.getByRole('button',{name:'Skip to result'}).click();
  assert.match(await old.locator('[data-pa-result]').textContent(),/Victory/);
  assert.equal(await old.locator('[data-side=opponent] progress').getAttribute('aria-valuetext'),'0 of 52 HP');
  await old.close();

  const lite = await browser.newPage({viewport:{width:390,height:720}});
  await connect(lite);
  await lite.goto(url);
  await lite.evaluate(() => document.documentElement.classList.add('ah-perf-lite'));
  await lite.getByRole('button',{name:'Open Arena'}).click();
  await lite.getByRole('button',{name:'Find opponent'}).click();
  await lite.getByRole('button',{name:'Enter practice'}).click();
  await lite.getByRole('button',{name:'Next event'}).click();
  assert.equal(await lite.locator('[data-pa-event-count]').textContent(),'1 / 3');
  assert.equal(await lite.locator('.pa-actor[data-phase=attack]').count(),0);
  assert.equal(await lite.locator('[data-actor=player]').getAttribute('data-recorded-role'),'dodge');
  assert.equal(await lite.locator('[data-actor=player] .pa-art').evaluate(a=>getComputedStyle(a).animationName),'none');
  await lite.getByRole('button',{name:'Skip to result'}).click();
  assert.match(await lite.locator('[data-pa-result]').textContent(),/Victory[\s\S]*\+2 Scrap/);
  assert.equal(await lite.locator('[data-pa-strike-cue]').isVisible(),false);
  await lite.close();

  console.log('PASS Pet Arena: own-pet/equip, passive preview + idempotent retry, queue/practice, server receipt renderer, zero HP, art anchors/trigger icons, reduced motion, rollback compatibility and 320–430 px');

  console.log("PASS Pet Arena two-browser flow (controlled contract):", await competitivePair(competitiveFixture(),{matchSearch:true}));
  console.log("PASS Pet Arena two-browser flow (own ticket contract):", await competitivePair(competitiveFixture({ownerSignal:true}),{matchSearch:true,ownerSignal:true}));
  if (process.env.PET_ARENA_QA_SIGNED_PAIR) {
    const {origin,initData} = JSON.parse(await readFile(process.env.PET_ARENA_QA_SIGNED_PAIR,"utf8"));
    assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
    assert.equal(initData.length,2);
    const report = await competitivePair(async (i,path,body) => {
      if (!path.startsWith("/webapp/pet-arena/")) return {status:404,json:{ok:false}};
      const result = await fetch(origin+path,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...body,initData:initData[i]})});
      return {status:result.status,json:await result.json()};
    },{screens:process.env.PET_ARENA_PAIR_SCREENSHOTS,ranking:true,matchSearch:true,ownerSignal:process.env.OWN_TICKET_QA==="1"});
    console.log("PASS Pet Arena two-browser flow (isolated signed HTTP):", report);
  }

  // Optional actual server + engine QA, with an explicitly isolated local fixture.
  const qa = process.env.PET_ARENA_QA_BACKEND;
  if (qa) {
    assert.match(qa,/^http:\/\/127\.0\.0\.1:\d+$/);
    const real = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    async function realPost(endpoint, body = {}) {
      return fetch(qa + endpoint,{method:'POST',headers:{'X-Arena-QA':'isolated','Content-Type':'application/json'},body:JSON.stringify(body)});
    }
    let latestReceipt, currentState;
    const routeErrors = [];
    await real.route('**/webapp/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (!path.startsWith('/webapp/pet-arena/') && path !== '/webapp/pets/set') return route.fulfill({status:404,json:{ok:false}});
      try {
        const res = await realPost(path, route.request().postDataJSON());
        const json = await res.json();
        if (json.battle) latestReceipt = json.battle;
        if (path.endsWith('/state')) currentState = json;
        if (res.status >= 400) routeErrors.push([path,res.status,json]);
        return route.fulfill({status:res.status,json});
      } catch (err) {
        routeErrors.push([path,String(err)]);
        return route.fulfill({status:500,json:{ok:false}});
      }
    });
    await permitOfflineArt(real);
    await real.goto(url);
    await real.getByRole('button',{name:'Open Arena'}).click();
    const dm = real.getByRole('dialog',{name:'Pet Arena'});
    await dm.getByRole('button',{name:'Find opponent'}).waitFor();
    const dustBefore = currentState.resources.runeDust;
    const orbBefore = currentState.resources.moonstoneOrb;
    async function fight() {
      await dm.getByRole('button',{name:'Find opponent'}).click();
      const waiting = dm.getByRole('button',{name:'Enter practice'});
      await waiting.waitFor();
      const response = await realPost('/_qa/advance-queue-clock');
      assert.equal(response.status,200);
      await waiting.click({timeout:12_000});
      await dm.getByRole('button',{name:'Skip to result'}).click();
      assert.ok(latestReceipt.events.length > 0);
      assert.ok(latestReceipt.outcome === 'win' || latestReceipt.outcome === 'loss');
      const last = latestReceipt.events.at(-1);
      const status = await real.locator('[data-pa-result]').textContent();
      const state = [(await real.locator('[data-side=player] progress').getAttribute('aria-valuetext')), (await real.locator('[data-side=opponent] progress').getAttribute('aria-valuetext'))];
      assert.match(state[0],new RegExp('^' + last.playerHp + ' of '));
      assert.match(state[1],new RegExp('^' + last.opponentHp + ' of '));
      assert.match(status, latestReceipt.outcome === 'win' ? /Victory/ : /Defeat/);
      return latestReceipt;
    }
    const before = await fight();
    assert.equal(before.events.some(event=>event.effects.some(effect=>effect.key==='iron_fur')),false);
    await dm.getByRole('button',{name:'Improve pet'}).click();
    const passive = dm.locator('.pa-passive').filter({hasText:'Iron Fur'});
    await passive.getByRole('button',{name:'Upgrade',exact:true}).click();
    await passive.getByRole('button',{name:'Confirm Lv 1'}).click();
    await dm.getByText('Upgrade confirmed by the server.').waitFor();
    await dm.getByRole('button',{name:'Battle',exact:true}).click();
    const after = await fight();
    const canonical = await (await realPost('/webapp/pet-arena/state')).json();
    const upgraded = canonical.passives.find(passive=>passive.key==='iron_fur');
    assert.equal(upgraded.level,1);
    assert.ok(dustBefore > canonical.resources.runeDust);
    assert.ok(orbBefore >= canonical.resources.moonstoneOrb);
    assert.notEqual(after.id,before.id);
    assert.ok(after.events.some(event=>event.effects.some(effect=>effect.key==='iron_fur')), 'The upgraded passive must be present in the actual engine receipt.');
    assert.deepEqual(routeErrors,[]);
    console.log(JSON.stringify({actualBackend:'PASS',resourceBefore:{runeDust:dustBefore,moonstoneOrb:orbBefore},resourceAfter:canonical.resources,upgraded,duels:[before,after].map(receipt=>({id:receipt.id,outcome:receipt.outcome,events:receipt.events.length,confirmedIronFur:receipt.events.filter(event=>event.effects.some(effect=>effect.key==='iron_fur')).length,rewards:receipt.rewards}))}));
    if (process.env.PET_ARENA_REAL_SCREENSHOT) await real.screenshot({path:process.env.PET_ARENA_REAL_SCREENSHOT});
    await real.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
