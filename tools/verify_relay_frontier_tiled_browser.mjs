// Local Playwright verification for Package 3 Tiled encounters + preserved rooms.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.env.RELAY_TEST_ROOT || process.cwd());
const artifactDir = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
mkdirSync(artifactDir, { recursive: true });
const widths = (process.env.WIDTHS || "320,390,430").split(",").map(Number);
const profile = { version: 1, maxHp: 206, meleeDamage: 41, howlDamage: 41, damageMitigation: 0.10256410256410256, source: { level: 17, equipmentApplied: true } };
const fresh = { version: 1, maxHp: 50, meleeDamage: 1, howlDamage: 1, damageMitigation: 0, source: { level: 1, equipmentApplied: false } };

const html = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#07111b;color:#f4fbff;font:16px system-ui}button{min-height:44px}</style>
<div id="host"></div>
<script src="/vendor/phaser/4.2.1/phaser.min.js"></script>
<script src="/js/action_sector_runtime.js"></script>
<script src="/js/sector_combat_config.js"></script>
<script src="/js/action_sector_hud.js"></script>
<script src="/js/relay_fringe_02_room.js"></script>
<script src="/js/relay_frontier_fx.js"></script>
<script src="/js/relay_frontier_room.js"></script>
<script src="/js/relay_frontier_tiled_loader.js"></script>
<script src="/js/relay_frontier_tiled_room.js"></script>
<script src="/js/relay_frontier_tiled_registry.js"></script>
<script>
window.errors=[];
window.addEventListener("error",e=>errors.push(String(e.message||e.error||"error")));
window.addEventListener("unhandledrejection",e=>errors.push(String(e.reason||"rejection")));
const wrap=(api,flag)=>{
  if(!api||api.__wrapped)return;
  const create=api.definition?.createScene;
};
</script>`;

const types = { ".js": "text/javascript", ".png": "image/png", ".webp": "image/webp", ".json": "application/json", ".tmj": "application/json", ".css": "text/css" };
const missing = [];
const server = createServer((req, res) => {
  const p = new URL(req.url, "http://localhost").pathname;
  if (p === "/") return res.writeHead(200, { "Content-Type": "text/html" }).end(html);
  const f = resolve(root, "." + p);
  if (!f.startsWith(root + "/") || !existsSync(f) || !statSync(f).isFile()) {
    missing.push(p); return res.writeHead(404).end();
  }
  res.writeHead(200, { "Content-Type": types[extname(f)] || "application/octet-stream" });
  createReadStream(f).pipe(res);
}).listen(0, "127.0.0.1");
await new Promise(ok => server.once("listening", ok));
const base = "http://127.0.0.1:" + server.address().port;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});

function rendererLabel(type) {
  if (type === 2) return "WebGL";
  if (type === 1) return "Canvas";
  return "unknown:" + type;
}

async function sampleFps(page, ms = 1600) {
  return page.evaluate(async duration => {
    const stamps = [];
    await new Promise(resolve => {
      const start = performance.now();
      const tick = now => {
        stamps.push(now);
        if (now - start < duration) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    const deltas = stamps.slice(1).map((t, i) => t - stamps[i]).filter(d => d > 0);
    deltas.sort((a, b) => a - b);
    const avg = deltas.reduce((s, d) => s + d, 0) / Math.max(1, deltas.length);
    return {
      frames: deltas.length,
      fps: Number((1000 / avg).toFixed(1)),
      p50: Number((deltas[Math.floor(deltas.length * 0.5)] || 0).toFixed(2)),
      p95: Number((deltas[Math.floor(deltas.length * 0.95)] || 0).toFixed(2)),
    };
  }, ms);
}

async function controlBoxes(page, selector) {
  const boxes = [];
  for (const handle of await page.locator(selector).all()) {
    const box = await handle.boundingBox();
    if (box) boxes.push(box);
  }
  return boxes;
}

const report = { renderer: null, viewports: [], preserved: [], encounters: [], missing: [] };

try {
  // Flag default OFF
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.goto(base + "/");
    const blocked = await page.evaluate(async profile => {
      return AlphaRelayFrontierTiledRegistry.open("rf_tiled_split_gallery", { combatProfile: profile });
    }, profile);
    assert.equal(blocked, false);
    assert.equal(await page.locator("#alphaExplorationRoom").count(), 0);
    await page.close();
    console.log("PASS feature flag default OFF");
  }

  // Preserved production rooms still open on Phaser 4.2.1 at every requested mobile width.
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: width === 320 ? 660 : 844 }, isMobile: true, hasTouch: true });
    const errors = [], failed = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    page.on("response", res => { if (res.status() >= 400) failed.push(res.url()); });
    await page.goto(base + "/");
    await page.addScriptTag({ url: "/js/exploration_room.js" });
    const rf01 = await page.evaluate(async profile => {
      AlphaExplorationRoom.init({ apiPost: async () => ({ ok: true }) });
      const ok = await AlphaExplorationRoom.open({ sectorId: "relay_fringe_01", threatTier: "standard", combatProfile: profile });
      const canvas = document.querySelector("#alphaExplorationRoom canvas");
      return { ok, canvas: !!canvas, phaser: Phaser.VERSION, open: AlphaExplorationRoom.isOpen(), renderer: canvas ? 2 : 0 };
    }, profile);
    assert.equal(rf01.ok, true); assert.equal(rf01.canvas, true); assert.equal(rf01.open, true);
    await page.screenshot({ path: resolve(artifactDir, `preserved_rf01_${width}.png`) });
    await page.evaluate(() => AlphaExplorationRoom.close());
    const rf02 = await page.evaluate(async profile => {
      AlphaRelayFringe02Room.init({ apiPost: async () => ({ ok: true }) });
      const ok = await AlphaRelayFringe02Room.open({ sectorId: "relay_fringe_02", threatTier: "standard", combatProfile: profile });
      return { ok, open: AlphaRelayFringe02Room.isOpen(), canvas: !!document.querySelector("#alphaExplorationRoom canvas") };
    }, profile);
    assert.equal(rf02.ok, true); assert.equal(rf02.open, true);
    await page.screenshot({ path: resolve(artifactDir, `preserved_rf02_${width}.png`) });
    await page.evaluate(() => AlphaRelayFringe02Room.close());
    const frontier = await page.evaluate(async profile => {
      const run = { version: 1, id: "preserve-frontier", stage: 0, status: "active", build: { combatProfile: profile, playerGrowth: { version: 3, heroes: [{ heroId: "alpha", discipline: null, ranks: {} }] }, revision: 1 } };
      const ok = await AlphaRelayFrontier.open(run, async () => ({ ok: true, data: { run } }), async () => {}, {});
      return { ok, open: AlphaRelayFrontier.isOpen(), stage: document.querySelector("[data-rf-stage]")?.textContent || "", renderer: window.observed?.game?.renderer?.type };
    }, fresh);
    assert.equal(frontier.ok, true); assert.match(frontier.stage, /Carrier Outpost/);
    const boxes = [];
    for (const handle of await page.locator(".rf-controls button, .rf-meta .rf-options button").all()) {
      const box = await handle.boundingBox();
      if (box) boxes.push(box);
    }
    for (const box of boxes) assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify({ width, box }));
    await page.screenshot({ path: resolve(artifactDir, `preserved_frontier_${width}.png`) });
    await page.evaluate(() => AlphaRelayFrontier.close());
    assert.deepEqual(errors, []);
    assert.deepEqual(failed, []);
    report.preserved.push({ width, rf01: true, rf02: true, frontier: frontier.stage, phaser: rf01.phaser, controls: boxes.length });
    console.log("PASS preserved rooms", width, rf01.phaser);
    await page.close();
  }

  const encounters = ["rf_tiled_split_gallery", "rf_tiled_crossfire_pit", "rf_tiled_vault_ring"];
  for (const width of widths) {
    for (const encounterId of encounters) {
      const page = await browser.newPage({
        viewport: { width, height: width === 320 ? 660 : 844 },
        isMobile: true, hasTouch: true,
        reducedMotion: width === 320 ? "reduce" : "no-preference",
      });
      const errors = [], failed = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
      page.on("response", res => { if (res.status() >= 400) failed.push(res.url()); });
      await page.goto(base + "/?rfTiled=1");
      const opened = await page.evaluate(async ({ encounterId, profile }) => {
        window.AH_RELAY_FRONTIER_TILED = true;
        const orig = AlphaActionSectorRuntime.create;
        AlphaActionSectorRuntime.create = function (d) {
          const create = d.createScene, update = d.updateScene;
          if (create) d.createScene = function (s, c) { create(s, c); window.observed = s; };
          if (update) d.updateScene = function (s, t, dt) { (window.samples ??= []).push(dt); update(s, t, dt); };
          return orig(d);
        };
        const ok = await AlphaRelayFrontierTiledRegistry.open(encounterId, { combatProfile: profile });
        const game = window.observed?.game;
        return {
          ok,
          name: document.querySelector("[data-rf-stage]")?.textContent || "",
          enemies: window.observed?.ahEnemies?.getChildren?.().filter(e => e.active && !e.ah?.dead).length || 0,
          spec: window.observed?.rfTiledSpec?.id,
          hazards: window.observed?.rfTiledSpec?.hazards?.length || 0,
          renderer: game?.renderer?.type,
          phaser: Phaser.VERSION,
          hp: window.observed?.rf?.hp,
        };
      }, { encounterId, profile });
      assert.equal(opened.ok, true, encounterId + " failed to open");
      assert.equal(opened.spec, encounterId);
      assert.ok(opened.enemies >= 1, encounterId + " spawned no enemies");
      assert.equal(opened.phaser, "4.2.1");
      const renderer = rendererLabel(opened.renderer);
      report.renderer ??= renderer;
      await page.locator(".rf-stick").waitFor();
      const boxes = [
        ...await controlBoxes(page, ".rf-controls button"),
        ...await controlBoxes(page, ".rf-meta .rf-options button"),
      ];
      for (const box of boxes) {
        assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify({ encounterId, width, box }));
        assert.ok(box.x >= -1 && box.x + box.width <= width + 1, JSON.stringify({ encounterId, width, box }));
      }
      const stick = await page.locator(".rf-stick").boundingBox();
      const before = await page.evaluate(() => ({ x: observed.ahPlayer.x, y: observed.ahPlayer.y }));
      await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2 - 24);
      await page.mouse.down(); await page.waitForTimeout(380); await page.mouse.up();
      const moved = await page.evaluate(() => ({ x: observed.ahPlayer.x, y: observed.ahPlayer.y }));
      assert.ok(Math.hypot(moved.x - before.x, moved.y - before.y) > 8, JSON.stringify({ encounterId, width, before, moved }));
      await page.locator('[data-skill="0"]').tap();
      const afterCast = await page.evaluate(() => observed.rf.ready[0] > observed.rf.clock);
      assert.equal(afterCast, true);
      if (opened.hazards) {
        await page.waitForTimeout(1400);
        const phase = await page.evaluate(() => Object.values(observed.rf.hazardState || {}).some(row => row.phase > 0) || observed.rf.clock > 1200);
        assert.equal(phase, true);
      }
      const fps = await sampleFps(page);
      const samples = await page.evaluate(() => {
        const d = (window.samples || []).slice().sort((a, b) => a - b);
        return { n: d.length, p50: d[Math.floor(d.length * 0.5)] || 0, p95: d[Math.floor(d.length * 0.95)] || 0 };
      });
      const shot = `${encounterId}_${width}.png`;
      await page.screenshot({ path: resolve(artifactDir, shot) });
      assert.deepEqual(errors, [], encounterId + " " + width + " " + errors.join(" | "));
      assert.deepEqual(failed, [], encounterId + " 404 " + failed.join(" | "));
      const row = { encounterId, width, renderer, phaser: opened.phaser, enemies: opened.enemies, hazards: opened.hazards, fps, frame: samples, controls: boxes.length };
      report.viewports.push(row);
      report.encounters.push(row);
      console.log("PASS", JSON.stringify(row));
      await page.evaluate(() => AlphaRelayFrontierTiledRegistry.close());
      await page.close();
    }
  }

  // Kill switch
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base + "/?rfTiled=1");
    const blocked = await page.evaluate(async profile => {
      localStorage.setItem("ah.rf.tiled.kill", "1");
      return AlphaRelayFrontierTiledRegistry.open("rf_tiled_vault_ring", { combatProfile: profile });
    }, profile);
    assert.equal(blocked, false);
    await page.close();
    console.log("PASS kill switch");
  }

  report.missing = [...new Set(missing)];
  assert.deepEqual(report.missing, []);
  writeFileSync(resolve(artifactDir, "pkg3_tiled_verification.json"), JSON.stringify(report, null, 2));
  console.log("PASS package 3 browser verification", report.renderer);
} finally {
  await browser.close();
  server.close();
}
