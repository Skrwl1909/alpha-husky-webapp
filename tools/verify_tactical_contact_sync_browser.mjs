import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright";

const markup = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#mount{height:100%}</style><div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>';
const server = await createServer({ configFile: false, server: { host: "127.0.0.1", port: 0 }, plugins: [{
  name: "contact-fixture",
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      if (req.url !== "/contact-fixture") return next();
      res.setHeader("Content-Type", "text/html");
      res.end(markup);
    });
  },
}] });
await server.listen();
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
try {
  for (const { width, height, action, actor, lethal, reduced } of [
    { width: 390, height: 844, action: "STRIKE", actor: "alpha" },
    { width: 320, height: 568, action: "REND", actor: "alpha", lethal: true },
    { width: 1280, height: 800, action: "THRUST", actor: "ally-02" },
    { width: 390, height: 844, action: "STRIKE", actor: "alpha", lethal: true, reduced: true },
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600, reducedMotion: reduced ? "reduce" : "no-preference" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/contact-fixture`);
    const target = page.locator('.t-unit-hit[data-unit-id="enemy"]');
    await target.waitFor({ state: "attached" });
    await page.evaluate(({ actor, lethal }) => {
      const { store } = window.fixture;
      const { battle } = store.getState();
      store.setState({ muted: true, battle: { ...battle, activeId: actor,
        units: battle.units.map(unit => unit.id === "enemy" && lethal ? { ...unit, hp: 1 } : unit) } });
      window.fixture.geometry();
    }, { actor, lethal });
    const name = new RegExp(`^A[12] ${action}\\. READY`);
    await page.getByRole("button", { name }).click();
    await page.evaluate(() => {
      const button = document.querySelector('.t-unit-hit[data-unit-id="enemy"]');
      const token = button.previousElementSibling;
      const initial = token.querySelector(".t-hp-num").textContent;
      const samples = [];
      window.contactSamples = { initial, samples };
      const start = performance.now();
      function observe(now) {
        samples.push({
          ms: Math.round(now - start),
          travel: Boolean(document.querySelector(".t-choreo-travel")),
          fx: Boolean(document.querySelector(".t-sprite-fx.fx-hit")),
          hp: token.querySelector(".t-hp-num")?.textContent ?? null,
          reaction: token.classList.contains("hit-reacting"),
          hpFloat: Boolean(document.querySelector(".t-float.dmg")),
          down: document.querySelector(".t-defeat-cue")?.textContent,
          animation: getComputedStyle(token.querySelector("img.body")).animationName,
          opacity: Number(getComputedStyle(token).opacity),
          hitbox: button.isConnected,
        });
        if (now - start < 2100) requestAnimationFrame(observe);
      }
      requestAnimationFrame(observe);
    });
    await target.click();
    await page.waitForFunction(() => window.contactSamples.samples.some(x => x.hpFloat));
    const { initial, samples } = await page.evaluate(() => window.contactSamples);
    assert(samples.some(x => x.travel && !x.fx && x.hp === initial && !x.hpFloat && !x.reaction),
      `${action}: a separate windup must precede the target effect`);
    const contact = samples.findIndex(x => x.hpFloat);
    assert.equal(samples.findIndex(x => x.fx), contact, `${action}: target FX and damage first paint`);
    assert.equal(samples.findIndex(x => x.reaction), contact, `${action}: target reaction first paint`);
    assert.equal(samples.findIndex(x => x.hp !== initial), contact, `${action}: HP reveal first paint`);
    if (lethal) {
      assert.equal(samples[contact].down, "DOWN");
      assert.equal(samples[contact].hitbox, false);
      assert(samples[contact].opacity > 0.25, "Confirm DOWN before the sprite has vanished");
      assert.equal(samples[contact].animation, reduced ? "none" : "t-contact-collapse");
    } else {
      assert.equal(samples[contact].down, undefined);
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}px ${action}${lethal ? " KO" : ""}${reduced ? " reduced motion" : ""}: separate windup, target VFX/HP/damage/reaction in the same frame`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
