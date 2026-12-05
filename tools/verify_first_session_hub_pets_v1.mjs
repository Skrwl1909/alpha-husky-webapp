/** Browser-only fixtures against real UI modules; no requests to live services. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {})
});
const source = (file, old = false) => old
  ? execFileSync("git", ["show", "74e90ce761be6530abadb7a98ee201390a446911:" + file], { encoding: "utf8" })
  : readFileSync(file, "utf8");
const variants = process.argv.includes("--reproduce-baseline") ? [true, false] : [false];
async function makePage() { return browser.newPage({ viewport: { width: 390, height: 820 }, reducedMotion: "reduce" }); }

try {
  for (const old of variants) {
    const page = await makePage();
    await page.setContent("<main></main>");
    await page.evaluate(() => {
      window.petCalls = 0;
      window.failPets = false;
      window.apiPost = async (path) => {
        if (path !== "/webapp/pets/state") throw Error("Unexpected API route " + path);
        ++window.petCalls;
        if (window.failPets) throw Error("HTTP 503");
        return { ok: true, pets: { activePetId: "pup-qa", pets: {
          "pup-qa": { id: "pup-qa", name: "Husky Pup", level: 1, is_active: true, effectiveStats: { str: 1 } }
        } } };
      };
      window.PhantomEcho = { load: () => new Promise(() => {}) };
    });
    await page.addScriptTag({ content: source("js/mypets.js", old) });
    await page.evaluate(() => { void window.MyPets.open().catch(() => {}); });
    if (old) {
      assert.match(await page.locator("#mypetsList").textContent(), /Loading/);
      assert.equal(await page.evaluate(() => window.petCalls), 0, "old direct open never reached auth");
    } else {
      await page.locator("#mypetsList .petRow.active").waitFor();
      assert.match(await page.locator("#mypetsList").textContent(), /Husky Pup/);
      assert.equal(await page.evaluate(() => window.petCalls), 1);
      await page.evaluate(() => {
        window.MyPets.close(); window.failPets = true;
        void window.MyPets.open();
      });
      await page.locator("[data-pets-retry]").waitFor();
      assert.match(await page.locator("#mypetsList").textContent(), /Could not load/);
      await page.evaluate(() => { window.failPets = false; });
      await page.locator("[data-pets-retry]").click();
      await page.locator("#mypetsList .petRow.active").waitFor();
      assert.equal(await page.evaluate(() => window.petCalls), 3);
    }
    await page.close();
  }
  console.log("PASS guest canonical My Pets roster renders without Echo; failure and retry handled");

  for (const old of variants) {
    const page = await makePage();
    await page.setContent('<div id="hubBack" data-open="1"><div id="hubSystemsDrawer"></div><div id="ahnNetworkStage"></div><div id="hubStoryRoot"></div><div id="ahnSignalLoading"><span></span><button data-hub-retry hidden>Retry signal</button></div></div>');
    await page.evaluate(() => {
      // Accelerate the actual same timeout callback without sleeping for nine seconds.
      const rawTimeout = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...args) => rawTimeout(fn, ms === 9000 ? 15 : ms, ...args);
      window.StoryDelivery = { refreshReturn: () => new Promise(resolve => { window.finish = resolve; }) };
    });
    await page.addScriptTag({ content: source("js/hub_premium.js", old) });
    await page.evaluate(() => { window.HubPremium.activate(); });
    if (old) {
      await page.waitForTimeout(30);
      assert.equal(await page.locator("#ahnSignalLoading").getAttribute("data-state"), "loading");
    } else {
      await page.locator("#ahnSignalLoading[data-state=slow]").waitFor();
      await page.locator("[data-hub-retry]").waitFor();
      await page.evaluate(() => window.finish(true));
      await page.locator("#hubBack[data-signal-ready='1']").waitFor();
      assert.equal(await page.locator("#ahnSignalLoading").getAttribute("aria-hidden"), "true");
    }
    await page.close();
  }
  console.log("PASS Hub shows slow fallback and resumes on confirmed success");

  const apiPage = await makePage();
  await apiPage.setContent("<main></main>");
  const index = source("index.html");
  const rawApi = index.slice(index.indexOf("const FIRST_SESSION_READ_DEADLINES"), index.indexOf("const READ_ONLY_STATE_DEDUPE_PATHS"));
  await apiPage.addScriptTag({content: String.raw`
    window.__ahAlphaAccountSession = {sessionToken:"fixture-guest"};
    function api(path) { return path; }
    function normalizeApiPath(path) { return path.split("?")[0]; }
    const realTimeout = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...args) => realTimeout(fn, ms === 8000 ? 15 : ms, ...args);
    window.fetch = (_, opts) => {
      const {signal, headers} = opts;
      if (headers.Authorization !== "Bearer fixture-guest") throw Error("Missing auth");
      if (signal) return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
      return Promise.resolve({ok:true,json:async()=>({ok:true})});
    };
  ` + rawApi});
  const results = await apiPage.evaluate(async () => {
    const state = await apiPostRaw("/webapp/pets/state?fixture=1", {}).catch(e => e.name);
    const action = await apiPostRaw("/webapp/pets/set", {});
    return { state, action };
  });
  assert.deepEqual(results, { state: "AbortError", action: { ok: true } });
  await apiPage.close();
  console.log("PASS only scoped read-only requests time out; writes keep original transport");

  for (const old of variants) {
    const page = await makePage();
    await page.setContent("<main></main>");
    await page.evaluate(() => {
      window.receivedReward = false;
      const current = () => ({
        eligible: true, state: window.receivedReward ? "COMPLETED" : "REWARD_RECEIVED",
        world_discovery: "pending",
        reward: {displayName:"Rustfang Fangs", itemKey:"rustfang_fangs"},
        progressionReward: {xp:9, bones:12},
        completion: window.receivedReward ? {completed:true, statKey:"strength", before:1, after:2, delta:1} : null
      });
      window.apiPost = async (path) => {
        if (path === "/webapp/tutorial/state") return {ok:true,data:{first_signal:current()}};
        if (path === "/webapp/missions/state") return {ok:true,data:{firstSignal:current()}};
        throw Error("Unexpected API route " + path);
      };
    });
    await page.addScriptTag({content: source("js/onboarding.js", old)});
    assert.equal(await page.evaluate(async () => {
      await window.Onboarding.refreshContinuity(); window.receivedReward = true;
      return window.Onboarding.afterManualEquip({ok:true}, "rustfang_fangs");
    }), true);
    const copy = await page.locator("#obBack").textContent();
    assert.match(copy, old ? /Strength: 1 → 2/ : /Strength \+1/);
    if (!old) assert.doesNotMatch(copy, /Strength: \d+ → \d+/);
    assert.match(copy, /Enter Your First Battle/);
    await page.close();
  }
  console.log("PASS confirmed Rustfang gain is consistent with Loadout +1; authoritative receipt and battle CTA unchanged");

  for (const authMode of ["guest", "telegram-sync-code"]) {
    const page = await makePage();
    await page.setContent("<main></main>");
    await page.evaluate(authMode => {
      window.AlphaBrowserGuestV1 = { active:true, hasSession:()=>true, authMode:()=>authMode };
    }, authMode);
    await page.addScriptTag({content: source("js/callsign.js")});
    await page.evaluate(() => window.Callsign.consumeProfile({ nickname:"Mobile Player", identity_setup_v1:{required:true,completed:false} }));
    assert.equal(await page.locator("#ahCallsignInput").inputValue(), authMode === "guest" ? "" : "Mobile Player");
    await page.close();
  }
  console.log("PASS temporary Mobile Player suggestion removed only for a pending guest callsign");
  const map = JSON.parse(source("map.json"));
  assert.equal(map.regions.testnet_wastes.name, "The Wastes");
  const node = Object.values(map).flatMap(rows => Array.isArray(rows) ? rows : [])
    .find(row => row.id === "testnet_wastes_dojo");
  assert.equal(node?.name, "Training Dojo");
  assert.equal(node?.buildingId, "testnet_wastes_dojo");
  assert.equal(node?.region, "testnet_wastes");
  assert.match(source("js/dojo.js"), /fx-title">Training Dojo/);
  assert.match(source("js/oath.js"), /RUG-NEVER/);
  if (variants.includes(true)) {
    const oldMap = JSON.parse(source("map.json", true));
    oldMap.regions.testnet_wastes.name = "The Wastes";
    Object.values(oldMap).flatMap(rows => Array.isArray(rows) ? rows : [])
      .find(row => row.id === "testnet_wastes_dojo").name = "Training Dojo";
    assert.deepEqual(map, oldMap, "Only public map name fields may change");
  }
  console.log("PASS public Dojo names preserve navigation IDs and RUG-NEVER oath lore");
} finally {
  await browser.close();
}
