/** Package 2 mobile verification against live Pet Arena payload contracts. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve, extname, sep} from "node:path";
import {chromium} from "playwright";

const root = process.cwd();
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const PET = {
  id: "ash",
  name: "Ash",
  species: "husky_alpha",
  pet_key: "husky_alpha",
  archetype: "feral",
  archetypeLabel: "Feral",
  specialization: "Brace",
  level: 10,
  icon: "/images/pet_progression/v1/husky_alpha.webp",
  stats: {strength: 18, agility: 14, defense: 12, vitality: 16, intelligence: 9, luck: 11}
};

const RIVAL = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const REVISION = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const ATTACKER_REV = "c".repeat(64);
const BATTLE = "dddddddddddddddddddddddddddddddd";

const preview = {
  ok: true,
  rival: RIVAL,
  revision: REVISION,
  expiresAt: null,
  species: "icywolf",
  archetype: "trickster",
  level: 9,
  stats: {strength: 15, agility: 19, defense: 10, vitality: 13, intelligence: 8, luck: 12},
  attackerRevision: ATTACKER_REV
};

const asyncReplay = {
  ok: true,
  battle: BATTLE,
  role: "attack",
  unranked: true,
  result: {
    winner: "attacker",
    reason: "ko",
    combatants: {
      attacker: {species: "husky_alpha", archetype: "feral", level: 10, maxHp: 80},
      defender: {species: "icywolf", archetype: "trickster", level: 9, maxHp: 72}
    },
    steps: [
      {
        t: 1, who: "player", dmg: 0, dodged: true, crit: false,
        dotSelf: 0, poisonApplied: 0, glitch: 0, heal: 0,
        playerHp: 80, enemyHp: 72, playerHpMax: 80, enemyHpMax: 72,
        arenaEffects: [{key: "phantom_step", who: "enemy"}]
      },
      {
        t: 1, who: "enemy", dmg: 11, dodged: false, crit: false,
        dotSelf: 0, poisonApplied: 0, glitch: 0, heal: 0,
        playerHp: 69, enemyHp: 72, playerHpMax: 80, enemyHpMax: 72,
        arenaEffects: [{key: "iron_fur", who: "player"}]
      },
      {
        t: 2, who: "player", dmg: 22, dodged: false, crit: true,
        dotSelf: 0, poisonApplied: 0, glitch: 6, heal: 0,
        playerHp: 69, enemyHp: 44, playerHpMax: 80, enemyHpMax: 72,
        arenaEffects: [
          {key: "blood_rage", who: "player"},
          {key: "glitch_burst", who: "player", amount: 6}
        ]
      },
      {
        t: 2, who: "enemy", dmg: 8, dodged: false, crit: false,
        dotSelf: 4, poisonApplied: 5, glitch: 0, heal: 0,
        playerHp: 61, enemyHp: 40, playerHpMax: 80, enemyHpMax: 72,
        arenaEffects: [{key: "venom_fang", who: "player", amount: 5}]
      },
      {
        t: 3, who: "player", dmg: 40, dodged: false, crit: false,
        dotSelf: 0, poisonApplied: 0, glitch: 0, heal: 7,
        playerHp: 68, enemyHp: 0, playerHpMax: 80, enemyHpMax: 72,
        arenaEffects: [
          {key: "savage_execute", who: "player", amount: 9},
          {key: "soul_drain", who: "player", amount: 7}
        ]
      }
    ]
  }
};

const liveBattle = {
  id: "live-duel-1",
  mode: "practice",
  outcome: "win",
  reason: "ko",
  wager: 0,
  player: {name: "Ash", species: "husky_alpha", pet_key: "husky_alpha", archetype: "feral", level: 10, hpMax: 80, icon: PET.icon},
  opponent: {name: "Relay Shade", species: "darkhusky_alpha", pet_key: "darkhusky_alpha", archetype: "mystic", level: 8, hpMax: 70, icon: ""},
  events: [
    {round: 1, actor: "opponent", playerHp: 80, opponentHp: 70, damage: 0, critical: false, dodge: true, effects: [{key: "phantom_step", side: "player"}]},
    {round: 1, actor: "player", playerHp: 80, opponentHp: 48, damage: 22, critical: true, dodge: false, effects: [{key: "blood_rage", side: "player"}]},
    {round: 2, actor: "player", playerHp: 80, opponentHp: 0, damage: 48, critical: false, dodge: false, effects: [{key: "savage_execute", side: "player", amount: 8}]}
  ],
  rewards: {scrap: 2, petXp: 3}
};

function stateModel({queue = null, lastBattle = null} = {}) {
  return {
    ok: true,
    pets: [PET],
    selectedPetId: PET.id,
    equippedPetId: PET.id,
    passives: [
      {key: "savage_execute", name: "Savage Execute", level: 2, maxLevel: 10, currentEffect: "+7.2% damage at 30% enemy HP or less", nextEffect: "+10.8% damage at 30% enemy HP or less", cost: {runeDust: 10, moonstoneOrb: 0}, canUpgrade: true},
      {key: "iron_fur", name: "Iron Fur", level: 1, maxLevel: 10, currentEffect: "1.7% less incoming damage", nextEffect: "3.4% less incoming damage", cost: {runeDust: 10, moonstoneOrb: 0}, canUpgrade: true},
      {key: "blood_rage", name: "Blood Rage", level: 1, maxLevel: 8, currentEffect: "1.66× critical damage", nextEffect: "1.71× critical damage", cost: {runeDust: 10, moonstoneOrb: 0}, canUpgrade: true}
    ],
    resources: {runeDust: 20, moonstoneOrb: 2},
    queue,
    waitingCount: 0,
    rankingAvailable: true,
    opponent: null,
    opponentAvailability: "queued_matchmaking",
    available: true,
    pendingUpgrade: null,
    freeLeft: 4,
    freeLimit: 20,
    rank: {name: "Bronze I", points: 12, wins: 2, losses: 1},
    lastBattle
  };
}

const calls = [];
let liveFixture = false;
const shell = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#101820;color:#fff;font-family:system-ui,sans-serif}</style>
<button id="open">Open Arena</button>
<script src="/js/pet_sprite.js"></script>
<script src="/js/arena.js"></script>
<script>
window.AH_PET_ARENA_DUEL_EVOLUTION = undefined;
window.apiPost = async (path, body) => {
  const r = await fetch(path, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body||{})});
  const data = await r.json();
  if (!r.ok) throw Object.assign(new Error(data.error || data.reason || r.statusText), {status:r.status, data});
  return data;
};
Arena.init({apiPost: window.apiPost});
document.getElementById("open").onclick = () => Arena.open();
</script>`;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/") {
    res.writeHead(200, {"content-type": mime[".html"]}).end(shell);
    return;
  }
  if (url.pathname.startsWith("/webapp/")) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    calls.push({path:url.pathname,body});
    const reply = (json, status = 200) => {
      res.writeHead(status, {"content-type": "application/json"}).end(JSON.stringify(json));
    };
    if (url.pathname === "/webapp/pet-arena/state") return reply(stateModel({lastBattle:liveFixture?liveBattle:null}));
    if (url.pathname === "/webapp/pet-arena/async/defense") {
      return reply({ok: true, mode: "automatic", defense: {species: PET.species, archetype: PET.archetype, level: PET.level, stats: PET.stats}});
    }
    if (url.pathname === "/webapp/pet-arena/async/discover") {
      return reply({ok: true, rivals: [{rival: RIVAL, revision: REVISION, expiresAt: null, species: preview.species, archetype: preview.archetype, level: preview.level, stats: preview.stats}], nextCursor: null, partial: false});
    }
    if (url.pathname === "/webapp/pet-arena/async/preview") {
      assert.equal(body.rival, RIVAL);
      return reply(preview);
    }
    if (url.pathname === "/webapp/pet-arena/async/history") {
      return reply({ok: true, history: [{battle: BATTLE, role: "attack", unranked: true, winner: "attacker"}]});
    }
    if (url.pathname === "/webapp/pet-arena/async/start") {
      assert.equal(body.rival, RIVAL);
      assert.equal(body.revision, REVISION);
      assert.equal(body.attackerRevision, ATTACKER_REV);
      return reply(asyncReplay);
    }
    if (url.pathname === "/webapp/pet-arena/async/replay") return reply(asyncReplay);
    if (url.pathname === "/webapp/pet-arena/practice" || url.pathname === "/webapp/pet-arena/queue") {
      return reply({...stateModel({lastBattle: liveBattle}), battle: liveBattle});
    }
    return reply({ok: false, error: "NOT_FOUND"}, 404);
  }
  if (/^\/images\//.test(url.pathname)) {
    res.writeHead(200, {"content-type":"image/png"}).end(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64")); return;
  }
  const file = resolve(root, "." + url.pathname);
  if (!file.startsWith(root + sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    res.writeHead(200, {"content-type": mime[extname(file)] || "application/octet-stream"}).end(await readFile(file));
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PET_ARENA_CHROMIUM || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

const widths = [320, 390, 430];
let confirmedBaseline;
const report = [];

async function assertMobile(page, width) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const modal = document.getElementById("petArenaModal");
    return {
      doc: doc.scrollWidth - doc.clientWidth,
      modal: modal ? modal.scrollWidth - modal.clientWidth : 0,
      body: document.body.scrollWidth - document.body.clientWidth
    };
  });
  assert.equal(overflow.doc <= 0, true, `horizontal overflow at ${width}: ${JSON.stringify(overflow)}`);
  const small = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("#petArenaModal button, #petArenaModal select, #petArenaModal summary"))
      .filter(node => node.getClientRects().length)
      .map(node => {
        const box = node.getBoundingClientRect();
        return {text: (node.textContent || node.getAttribute("aria-label") || "").trim().slice(0, 40), w: box.width, h: box.height};
      })
      .filter(box => box.w + 0.5 < 44 || box.h + 0.5 < 44);
  });
  assert.deepEqual(small, [], `touch targets under 44px at ${width}: ${JSON.stringify(small)}`);
}

for (const width of widths) {
  const errors = [];
  const page = await browser.newPage({viewport: {width, height: 823}, hasTouch: true});
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.route("https://res.cloudinary.com/**", route => route.fulfill({
    contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64")
  }));
  const heavy = [];
  page.on("request", req => { if (/arena_duel_evolution|pet_arena_duel_evolution|ah_gsap_loader|gsap.min.js/.test(req.url())) heavy.push(req.url()); });
  await page.goto(origin + "/?pkg2=1");
  await page.getByRole("button", {name: "Open Arena"}).click();
  const dialog = page.locator("#petArenaModal");
  await dialog.waitFor({state: "visible"});
  await dialog.getByRole("button", {name: "Find opponent"}).waitFor();
  await page.waitForFunction(() => document.querySelector("#petArenaModal")?.dataset.paPkg2 === "on");
  await assertMobile(page, width);

  await dialog.getByRole("button", {name: "My Companion"}).click();
  await dialog.locator("[data-pa-pkg2-passive-help]").first().waitFor();
  assert.equal(await dialog.locator("[data-pa-pkg2-passive-help]").count(),3);
  assert.equal(await dialog.locator(".pa-passive").count(),3);
  await dialog.locator(".pa-passive h4", {hasText: "Savage Execute"}).waitFor();
  await assertMobile(page, width);

  await dialog.getByRole("button", {name: "Battle", exact: true}).click();
  await dialog.getByRole("button", {name: "Find opponent"}).click();
  await dialog.getByRole("button", {name: "Unranked practice"}).click();
  await dialog.getByRole("button", {name: "Preview opponent"}).click();
  await dialog.locator("[data-pa-pkg2-preview]").waitFor();
  await dialog.getByRole("heading", {name: "Rival combat snapshot"}).waitFor();
  await dialog.locator("[data-pa-pkg2-preview]").getByText("Strength").first().waitFor();
  await dialog.getByText("Your equipped companion roster stats",{exact:true}).waitFor();
  await assertMobile(page, width);
  await page.screenshot({path: `evidence/pkg2_preview_${width}.png`, fullPage: true});

  assert.equal(heavy.some(x => x.includes("gsap")),false,"No GSAP before replay");
  const startCount = calls.filter(c => c.path.endsWith("/async/start")).length;
  await dialog.getByRole("button", {name: "Start practice"}).click();
  await dialog.locator("[data-pa-battle-heading]").waitFor();
  const pause = dialog.getByRole("button", {name: "Pause"});
  if (await pause.count()) await pause.click();
  const next = dialog.getByRole("button", {name: "Next event"});
  if (await next.count()) await next.click();
  await dialog.locator("[data-pa-pkg2-why]").waitFor();
  await dialog.getByText("Why this happened").waitFor();
  await dialog.locator("[data-pa-pkg2-why]").getByText("Phantom Step", {exact: true}).waitFor();
  assert.match(await dialog.locator("[data-pa-pkg2-why]").innerText(), /Icywolf|Icy Wolf|icywolf/i);
  const strict = await page.evaluate(() => {
    const b={player:{name:"Player"},opponent:{name:"Rival"}};
    const helper=window.ArenaDuelEvolution;
    return {
      plain:helper.explainEvent(b,{dodge:true,effects:[]}),
      legacy:helper.explainEvent(b,{critical:true,damage:1,effects:["Healing · 8"]}),
      unavailable:helper.rivalPreviewMarkup({stats:{strength:"3",agility:1,defense:1,vitality:1,intelligence:1,luck:1}}),
      untagged:helper.explainEvent(b,{effects:[{key:"soul_drain",amount:2}]})
    };
  });
  assert.equal(strict.plain[0].title,"Dodge");
  assert.equal(strict.legacy.some(x=>x.title==="Soul Drain"),false);
  assert.match(strict.unavailable,/Rival stats unavailable/);
  assert.equal(strict.untagged.length,0);
  await dialog.locator("[data-pa-pkg2-why]").scrollIntoViewIfNeeded();
  await assertMobile(page, width);
  await page.screenshot({path: `evidence/pkg2_replay_why_${width}.png`, fullPage: true});

  const skip = dialog.getByRole("button", {name: "Skip to result"});
  if (await skip.count()) await skip.click();
  await dialog.locator("[data-pa-result]").getByText("Victory").waitFor();
  assert.match(await dialog.locator("[data-pa-result]").innerText(), /no rewards or ranking changes/i);
  assert.equal(calls.filter(c => c.path.endsWith("/async/start")).length,startCount+1);
  const receipt = await dialog.locator("[data-pa-result]").innerText();
  const log = await dialog.locator("[data-pa-log]").textContent();
  if (!confirmedBaseline) confirmedBaseline={receipt,log};
  else assert.deepEqual({receipt,log},confirmedBaseline);
  // Replay is read-only, retained local tape and must never resubmit the battle.
  await dialog.getByRole("button", {name:"Replay duel"}).click();
  await dialog.getByRole("button", {name:"Skip to result"}).click();
  assert.equal(calls.filter(c => c.path.endsWith("/async/start")).length,startCount+1);
  assert.equal(heavy.filter(x => x.includes("gsap.min.js")).length,1);
  // Emulate a separate consumer (e.g. Tactical): common loader must return
  // the same runtime and teardown cannot kill unrelated active tweens.
  await page.evaluate(async()=>{
    const pair=await Promise.all([window.AHLoadGSAP(),window.AHLoadGSAP()]);
    if(pair[0]!==pair[1]||pair[0]?.version!=="3.15.1") throw Error("shared GSAP mismatch");
    window.otherConsumer={v:0};
    window.otherTween=pair[0].to(window.otherConsumer,{v:100,duration:30});
  });
  await dialog.getByRole("button", {name:"Close Pet Arena"}).click();
  assert.equal(await page.evaluate(()=>window.gsap.getTweensOf(window.otherConsumer).includes(window.otherTween)),true);
  assert.equal(heavy.filter(x => x.includes("gsap.min.js")).length,1);
  assert.equal(await dialog.locator(".pa-pkg2-fx,.pa-pkg2-delta,[data-pa-pkg2-why]").count(),0);
  await assertMobile(page, width);

  const jsErrors = errors.filter(text => !/Failed to load resource|net::ERR|404|webp|png|cloudinary/i.test(text));
  assert.deepEqual(jsErrors, [], `console errors at ${width}: ${jsErrors.join(" | ")}`);
  report.push({width, preview: true, replay: true, whyCards: true, overflow: 0, consoleErrors: jsErrors.length});
  await page.close();
}

// OFF and explicit kill override retain baseline presentation and request no helpers.
for (const query of ["", "?pkg2=0"]) {
  const page = await browser.newPage({viewport:{width:390,height:823}});
  const requests = [];
  page.on("request", req => requests.push(req.url()));
  if (query) await page.addInitScript(() => {localStorage.setItem("ah.petArena.duelEvolution","1"); window.AH_PET_ARENA_DUEL_EVOLUTION=true;});
  await page.goto(origin+query);
  await page.getByRole("button", {name:"Open Arena"}).click();
  const dialog=page.locator("#petArenaModal");
  await dialog.getByRole("button",{name:"My Companion"}).waitFor();
  await dialog.getByRole("button",{name:"My Companion"}).click();
  await dialog.getByText("Arena passives", {exact:true}).waitFor();
  await dialog.getByRole("button",{name:"Battle",exact:true}).click();
  await dialog.getByRole("button",{name:"Find opponent"}).click();
  await dialog.getByRole("button",{name:"Unranked practice"}).click();
  await dialog.getByRole("button",{name:"Preview opponent"}).click();
  await dialog.getByRole("button",{name:"Start practice"}).click();
  await dialog.getByRole("button",{name:"Skip to result"}).click();
  await dialog.locator("[data-pa-result]").getByText("Victory").waitFor();
  assert.deepEqual({receipt:await dialog.locator("[data-pa-result]").innerText(),log:await dialog.locator("[data-pa-log]").textContent()},confirmedBaseline);
  assert.equal(requests.some(x => /arena_duel_evolution|pet_arena_duel_evolution|ah_gsap_loader|gsap.min.js/.test(x)),false);
  await page.close();
}
for (const mode of ["reduced","gsap-unavailable","helper-unavailable","helper-delayed-close"]) {
  const page=await browser.newPage({viewport:{width:390,height:823},reducedMotion: mode==="reduced"?"reduce":"no-preference"});
  const requests=[]; page.on("request", req=>requests.push(req.url()));
  if(mode==="gsap-unavailable") await page.route("**/vendor/gsap/**",route=>route.abort());
  if(mode==="helper-unavailable") await page.route("**/js/arena_duel_evolution.js**",route=>route.abort());
  if(mode==="helper-delayed-close") await page.route("**/js/arena_duel_evolution.js**",async route=>{await new Promise(r=>setTimeout(r,800));await route.continue();});
  await page.goto(origin+"/?pkg2=1");
  await page.getByRole("button",{name:"Open Arena"}).click();
  const dialog=page.locator("#petArenaModal");
  await dialog.getByRole("button",{name:"Find opponent"}).waitFor();
  if(mode==="helper-delayed-close"){
    await dialog.getByRole("button",{name:"Close Pet Arena"}).click();
    await page.waitForTimeout(1100);
    assert.equal(await dialog.getAttribute("data-pa-pkg2"),null);
    assert.equal(await dialog.isVisible(),false);
    await page.getByRole("button",{name:"Open Arena"}).click();
    await page.waitForFunction(()=>document.querySelector("#petArenaModal")?.dataset.paPkg2==="on");
    assert.equal(requests.filter(x=>x.includes("arena_duel_evolution.js")).length,1);
    await page.close();continue;
  }
  await dialog.getByRole("button",{name:"Find opponent"}).click();
  await dialog.getByRole("button",{name:"Unranked practice"}).click();
  await dialog.getByRole("button",{name:"Preview opponent"}).click();
  if(mode==="helper-unavailable") {
    await dialog.getByText("Rival combat stats",{exact:true}).waitFor();
    assert.equal(requests.some(x=>x.includes("gsap.min.js")),false);
  } else await dialog.locator("[data-pa-pkg2-preview]").waitFor();
  await dialog.getByRole("button",{name:"Start practice"}).click();
  await dialog.locator("[data-pa-battle-heading]").waitFor();
  if(mode==="reduced") {
    await dialog.getByRole("button",{name:"Next event"}).click();
    assert.equal(await dialog.locator(".pa-pkg2-delta,.pa-pkg2-fx").count(),0);
    await dialog.locator("[data-pa-pkg2-why]").getByText("Phantom Step",{exact:true}).waitFor();
    assert.equal(requests.some(x=>x.includes("gsap.min.js")),false);
  }
  await dialog.getByRole("button",{name:"Skip to result"}).click();
  await dialog.locator("[data-pa-result]").getByText("Victory").waitFor();
  await page.close();
}
// Existing live receipt history is still a local record; never settle/reward
// the duel again when watching it.
liveFixture=true;
const historyPage = await browser.newPage({viewport:{width:390,height:823},reducedMotion:"reduce"});
const startPrior=calls.filter(c=>/\/(start|queue|practice)$/.test(c.path)).length;
await historyPage.goto(origin+"/?pkg2=1");
await historyPage.getByRole("button",{name:"Open Arena"}).click();
const historyDialog=historyPage.locator("#petArenaModal");
await historyPage.waitForFunction(()=>document.querySelector("#petArenaModal")?.dataset.paPkg2==="on");
await historyDialog.getByRole("button",{name:"Battle History"}).click();
await historyDialog.getByRole("button",{name:"Watch last live duel"}).click();
await historyDialog.getByRole("button",{name:"Next event"}).click();
await historyDialog.locator("[data-pa-pkg2-why]").getByText("Phantom Step",{exact:true}).waitFor();
await historyDialog.getByRole("button",{name:"Skip to result"}).click();
await historyDialog.locator("[data-pa-result]").getByText("Victory").waitFor();
assert.equal(calls.filter(c=>/\/(start|queue|practice)$/.test(c.path)).length,startPrior);
await historyPage.close();liveFixture=false;
console.log("OFF/kill/fallback/reduced/delayed-close/live-history/shared-tween-isolation contract PASS");
await browser.close();
server.close();
console.log(JSON.stringify({ok: true, report}, null, 2));
