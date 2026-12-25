/** Headless mobile verification for Package 1 across all six Field Operations. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const out = process.env.PKG1_OUT || "/opt/cursor/artifacts/pkg1_fx_v2";
mkdirSync(out, { recursive: true });

const FIELD_OPS = [
  "field-relay-recovery",
  "field-relay-hold",
  "field-squad-survival",
  "field-relay-intercept",
  "field-isolated-hold",
  "field-rearguard",
];
const VIEWPORTS = [
  [320, 568],
  [390, 844],
  [430, 932],
];

const server = await createServer({
  configFile: false,
  cacheDir: "node_modules/.vite-pkg1",
  optimizeDeps: { include: ["react", "react-dom/client", "react/jsx-dev-runtime", "lucide-react", "zustand", "gsap"] },
  server: { host: "127.0.0.1", port: 0 },
  plugins: [{
    name: "pkg1-fixture",
    configureServer(s) {
      s.middlewares.use((req, res, next) => {
        if (req.url?.startsWith("/pkg1-fixture")) {
          res.setHeader("Content-Type", "text/html");
          res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#tacticalOpsRoot,#mount{margin:0;height:100%;overflow:hidden}</style><div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/pkg1-field-ops-fx.tsx"></script>');
          return;
        }
        next();
      });
    },
  }],
});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/pkg1-fixture`;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_EXECUTABLE || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const results = [];
const errors = [];
let page;

async function load({ w = 390, h = 844, mission = "field-relay-hold", fx = true, threat = false, reduced = false } = {}) {
  if (page) await page.close();
  page = await browser.newPage({
    viewport: { width: w, height: h },
    hasTouch: true,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  page.on("pageerror", (e) => { errors.push(String(e)); });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (res) => {
    if (res.status() >= 400 && !/favicon\.ico(?:\?|$)/.test(res.url())) errors.push(res.status() + " " + res.url());
  });
  const query = new URLSearchParams({ mission, ...(fx ? { fx: "1" } : {}), ...(threat ? { threat: "1" } : {}) });
  await page.goto(url + "?" + query.toString());
  await page.locator(".t-field").waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => fixture.geometry());
  await page.waitForTimeout(180);
}

async function measure(label) {
  return page.evaluate((label) => {
    const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
    const dockButtons = [...document.querySelectorAll(".t-dock button")].map((e) => ({
      label: e.getAttribute("aria-label") || e.textContent, ...rect(e),
    }));
    return {
      label,
      overflow: document.documentElement.scrollWidth > innerWidth + 1 || document.body.scrollWidth > innerWidth + 1,
      dockButtons,
      smallDock: dockButtons.filter((b) => b.width < 44 || b.height < 44),
      fxMode: document.querySelector(".t-battle")?.getAttribute("data-tactical-fx-v2"),
      gsap: document.querySelector(".t-battle")?.getAttribute("data-tactical-fx-gsap"),
      initiative: document.querySelectorAll(".t-fx-initiative li").length,
      threats: document.querySelectorAll(".t-threat-tile-v2").length,
      field: !!document.querySelector(".t-field"),
      mission: fixture.store.getState().selectedMissionId,
    };
  }, label);
}

async function frames() {
  return page.evaluate(async () => {
    const ds = [];
    let last = performance.now();
    for (let i = 0; i < 45; i++) {
      const t = await new Promise(requestAnimationFrame);
      ds.push(t - last);
      last = t;
    }
    ds.shift();
    ds.sort((a, b) => a - b);
    const medianMs = ds[Math.floor(ds.length / 2)];
    return { samples: ds.length, medianMs, p95Ms: ds[Math.floor(ds.length * 0.95)], fps: Math.round(1000 / medianMs) };
  });
}

try {
  await load({ fx: false });
  const off = await measure("flag-off");
  assert.equal(off.fxMode, null, "default flag must leave production markup unchanged");
  assert.equal(await page.locator(".t-fx-initiative").count(), 0, "initiative strip stays hidden while flag is off");
  results.push(off);

  for (const mission of FIELD_OPS) {
    for (const [w, h] of VIEWPORTS) {
      await load({ w, h, mission, fx: true, threat: true });
      const m = await measure(`${mission}-${w}x${h}`);
      assert.equal(m.mission, mission);
      assert.equal(m.fxMode, "gsap", mission + " GSAP mode");
      assert.equal(m.gsap, "3.15.1");
      assert(m.initiative >= 1, mission + " initiative strip");
      assert(m.threats >= 1, mission + " accepted threat tiles");
      assert(!m.overflow, mission + " horizontal overflow at " + w);
      assert.equal(m.smallDock.length, 0, mission + " dock targets " + JSON.stringify(m.smallDock));
      const before = await page.evaluate(() => window.__AH_TACTICAL_FX_V2_STATS__?.timelinesFired || 0);
      await page.evaluate(() => fixture.confirmedCast());
      await page.waitForTimeout(220);
      const after = await page.evaluate(() => ({
        stats: window.__AH_TACTICAL_FX_V2_STATS__,
        floats: document.querySelectorAll(".t-float").length,
        attacking: document.querySelectorAll(".t-token.attacking, .t-token.hit-reacting").length,
      }));
      assert(after.stats.timelinesFired > before, mission + " GSAP timelines must fire on a confirmed combat turn");
      assert(after.stats.byKind.lunge || after.stats.byKind.impact || after.stats.byKind.float, mission + " combat feedback timelines");
      const timing = await frames();
      await page.screenshot({ path: `${out}/${mission}-${w}x${h}.png` });
      results.push({ ...m, combat: after, timing, timelinesBefore: before });
    }
  }

  await load({ w: 320, h: 568, mission: "field-relay-hold", fx: true, threat: true, reduced: true });
  const reduced = await measure("reduced-320");
  assert.equal(reduced.fxMode, "reduced");
  const reducedStats = await page.evaluate(() => window.__AH_TACTICAL_FX_V2_STATS__);
  await page.evaluate(() => fixture.confirmedCast());
  await page.waitForTimeout(160);
  const reducedAfter = await page.evaluate(() => window.__AH_TACTICAL_FX_V2_STATS__);
  assert.equal(reducedAfter.timelinesFired, reducedStats.timelinesFired, "reduced motion must not run GSAP timelines");
  results.push({ ...reduced, reducedMotion: true });

  await load({ fx: true, threat: true });
  await page.evaluate(() => window.__AH_TACTICAL_FX_V2_API__.disable());
  await page.waitForTimeout(80);
  assert.equal(await page.locator(".t-battle").getAttribute("data-tactical-fx-v2"), null);
  assert.equal(await page.locator(".t-fx-initiative").count(), 0);
  results.push({ label: "kill-switch", disabled: true });

  const combatSample = results.find((r) => r.timing);
  const summary = {
    browser: browser.version(),
    fieldOps: FIELD_OPS,
    viewports: VIEWPORTS,
    cases: results.length,
    errors,
    fps: combatSample?.timing,
    gsap: "3.15.1",
  };
  writeFileSync(`${out}/results.json`, JSON.stringify({ summary, results, errors }, null, 2));
  const unexpected = errors.filter((e) => !/favicon\.ico/.test(e) && e !== "Failed to load resource: the server responded with a status of 404 (Not Found)");
  const failedUrls = errors.filter((e) => /^\d{3} /.test(e));
  assert.deepEqual(failedUrls, [], "HTTP failures: " + failedUrls.join(" | "));
  assert.deepEqual(unexpected, [], "console/page errors: " + unexpected.join(" | "));
  console.log("PASS Package 1 browser: " + results.length + " cases; FPS median " + (combatSample?.timing?.fps ?? "?"));
} finally {
  await browser.close();
  await server.close();
}
