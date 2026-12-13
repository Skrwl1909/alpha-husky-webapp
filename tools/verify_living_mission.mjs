// Actual mission modal and resolve handler, isolated host responses. No player data.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { createServer } from "node:http";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const html = readFileSync("index.html", "utf8");
const styles = Array.from(html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g), (m) => m[0]).join("\n");
const modal = html.slice(
  html.indexOf('<div class="sheet-back" id="missionsBack"'),
  html.indexOf("<!-- Quests modal"),
);
const host = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/") {
    res.setHeader("Content-Type", "text/html;charset=utf-8");
    res.end(
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
        styles +
        "<body>" +
        modal +
        '<script src="/js/missions.js"></script>',
    );
    return;
  }
  const file = resolve("." + path);
  if (!file.startsWith(process.cwd() + sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const bytes = readFileSync(
      path === "/js/missions.js" && process.env.BASELINE ? process.env.BASELINE : file,
    );
    res.setHeader(
      "Content-Type",
      { ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png" }[extname(file)] ||
        "application/octet-stream",
    );
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => host.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
  args: ["--no-sandbox"],
});
const dir = process.env.RECORD;
if (dir) mkdirSync(dir, { recursive: true });
const cases = {
  combat: ["Old Guard Resistance", "neon_goliath"],
  echo: ["Signal Echo Trace", "phase_knight"],
  cache: ["Buried Supply Signal", "flux_scorpion"],
  search: ["Lost Pack Signal", "atrium_sentinel"],
};
async function exercise(mode, width = 390, height = 844, kind = "combat") {
  const record = dir && mode === "win",
    viewport = { width, height };
  const page = await browser.newPage({
    viewport,
    hasTouch: true,
    isMobile: true,
    reducedMotion: mode === "reduce" ? "reduce" : "no-preference",
    recordVideo: record ? { dir, size: viewport } : undefined,
  });
  page.setDefaultTimeout(10000);
  const errors = [],
    fieldRequests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith("mission_field_scenes.js")) {
      fieldRequests.push(u.pathname);
      if (mode === "offline") return r.abort();
    }
    if (mode === "missing" && (u.pathname.endsWith("goliath.webp") || u.pathname.includes("op03-c0")))
      return r.abort();
    if (u.hostname === "127.0.0.1") return r.continue();
    if (u.pathname.endsWith("/neon_goliath.png"))
      return r.fulfill({ path: "images/bosses/neon_goliath.png" });
    return r.abort();
  });
  await page.goto("http://127.0.0.1:" + host.address().port);
  await page.evaluate(
    ([mode, mission, boss]) => {
      if (mode === "lite") document.documentElement.classList.add("ah-perf-lite");
      window.calls = [];
      window.draws = [];
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
        if (
          this.canvas.closest("dialog") &&
          (img.src?.includes("signal_intercept_environment") || img.src?.includes("op03-c0"))
        )
          draws.push(performance.now());
        return draw.call(this, img, ...args);
      };
      const title = mode === "other" ? "Raider Trace Cleanup" : mission;
      const tier =
        mode === "critical"
          ? "Critical Success"
          : mode === "unknown"
            ? "Unconfirmed"
            : mode === "loss"
              ? "Failed"
              : mode === "partial"
                ? "Partial Success"
                : "Success";
      const lastResolve = {
        title,
        name: title,
        result: tier === "Success" || tier === "Critical Success" ? "victory" : "defeat",
        outcomeTier: tier,
        bossAsset: mode === "other" ? "pale_tyrant" : boss,
        ...(mission === "Old Guard Resistance"
          ? { recoveredRewards: tier === "Failed" ? [] : ["+10 XP", "+13 Bones"] }
          : {
              rewardMsg: tier === "Failed" ? "" : "+10 XP • +13 Bones",
              progressPercent: 89,
              shortByPercent: 11,
            }),
      };
      window.expectedReport = JSON.stringify(lastResolve);
      window.resolutions = 0;
      window.addEventListener("ah:session-state-changed", (e) => {
        if (e.detail?.source === "mission_resolved") window.resolutions++;
      });
      const now = Math.floor(Date.now() / 1000);
      const activeMission =
        mode === "timer"
          ? { title, started_ts: now, duration_sec: 60, ends_ts: now + 60, status: "RUNNING", remaining: 60 }
          : { title, started_ts: 1, duration_sec: 60, ends_ts: 61, status: "READY" };
      const skin = document.createElement("img");
      skin.hidden = true;
      skin.id = "player-skin";
      skin.src = "/images/tactical_ops/alpha-portrait.jpg";
      document.body.append(skin);
      Missions.init({
        apiPost: async (path, data) => {
          if (path.endsWith("missions/action")) {
            calls.push(data.action);
            return { ok: true, state: { lastResolve } };
          }
          if (path.endsWith("missions/state")) return { ok: true, state: { activeMission } };
          return { ok: true };
        },
      });
      Missions.open();
    },
    [mode, ...cases[kind]],
  );
  const btn = page.locator("#mResolveBtn");
  try {
    if (mode === "timer") {
      await page.locator("#mClock").waitFor();
      assert.equal(await btn.isVisible(), false);
      assert.equal(fieldRequests.length, 0);
      assert.deepEqual(await page.evaluate(() => calls), []);
      console.log("PASS", kind, mode, width);
      return;
    }
    await btn.waitFor();
    assert.equal(fieldRequests.length, 0);
    if (record) await page.waitForTimeout(400);
    if (mode === "skip")
      await btn.evaluate((el) => {
        el.click();
        el.click();
      });
    else await btn.click();
    const scene = page.locator("dialog.old-guard");
    if (process.env.BASELINE || mode === "other") {
      await page.locator(".m-duel-overlay").waitFor();
      if (record) await page.waitForTimeout(4200);
      if (await page.locator(".m-duel-skip").isVisible()) await page.locator(".m-duel-skip").click();
    } else if (!["reduce", "missing", "offline", "unknown"].includes(mode)) {
      await scene.waitFor();
      assert.equal(await page.locator(".m-duel-overlay").count(), 0);
      assert.doesNotMatch(await scene.textContent(), /\b(?:HP|DMG|CRIT)\b/i);
      if (mode === "skip") await scene.getByText("Skip", { exact: true }).click();
      else if (mode === "close") await page.evaluate(() => Missions.close());
      else {
        await page.waitForFunction(() => draws.length > 0);
        const canvas = scene.locator("canvas");
        if (kind !== "combat") {
          assert.equal(await scene.locator("header strong").innerText(), cases[kind][0]);
          await canvas.tap();
          await canvas.press("Enter");
          assert.equal(await page.evaluate(() => window.resolutions), 0);
          assert.ok(await scene.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
        }
        const box = await canvas.boundingBox();
        console.log(mode, box);
        assert(box.x >= -1 && box.x + box.width <= width + 1 && box.height >= 200);
        if (record) {
          await scene.locator("header button").click();
          assert.equal(await scene.locator("header button").getAttribute("aria-pressed"), "true");
        }
        await scene.getByText("Continue", { exact: true }).waitFor();
        assert.equal(
          await scene
            .locator("aside")
            .innerText()
            .then((t) => t.toLowerCase()),
          mode === "critical"
            ? "critical success"
            : mode === "loss"
              ? "failed"
              : mode === "partial"
                ? "partial success"
                : "success",
        );
        const frames = await page.evaluate(() => draws);
        const intervals = frames
          .slice(1)
          .map((t, i) => t - frames[i])
          .sort((a, b) => a - b);
        console.log(
          mode,
          frames.length,
          "frames",
          Math.round((1000 * intervals.length) / (frames.at(-1) - frames[0])),
          "fps",
          Math.round(intervals[Math.floor(intervals.length * 0.95)]),
          "ms p95",
        );
        if (mode === "lite") {
          await scene.getByText("Replay", { exact: true }).click();
          await scene.getByText("Skip", { exact: true }).click();
        } else {
          if (record) await page.waitForTimeout(700);
          await scene.getByText("Continue", { exact: true }).click();
        }
      }
    }
    await page.locator(".m-debrief-card").waitFor({ state: "attached" });
    if (record) await page.waitForTimeout(1300);
    if (mode === "skip") {
      await page.getByText("Replay cinematic", { exact: true }).click();
      await scene.getByText("Skip", { exact: true }).click();
      await scene.waitFor({ state: "detached" });
    }
    assert.deepEqual(await page.evaluate(() => calls), ["resolve"]);
    assert.equal(await scene.count(), 0);
    assert.equal(await page.evaluate(() => window.resolutions), 1);
    assert.equal(
      await page.evaluate(
        () => JSON.stringify(window.__AH_MISSIONS_RAW.state.lastResolve) === expectedReport,
      ),
      true,
    );
    if (kind === "combat" || mode === "reduce" || mode === "unknown") assert.equal(fieldRequests.length, 0);
    if (kind !== "combat" && mode !== "unknown") {
      const card = page.locator(".m-field-card");
      const tier = await page.evaluate(() => JSON.parse(expectedReport).outcomeTier);
      assert.equal(await card.locator(".m-field-return strong").textContent(), tier);
      assert.equal(await card.locator(".m-field-title").textContent(), cases[kind][0]);
      assert.equal(await card.locator(".m-debrief-voice").count(), 0);
      if (mode !== "loss")
        assert.equal(await card.locator(".m-field-haul strong").textContent(), "+10 XP • +13 Bones");
      if (mode === "reduce") assert.equal(await card.locator("[data-act=replay_cinematic]").count(), 0);
    }
    if (mode === "loss") assert.doesNotMatch(await page.locator(".m-debrief-card").textContent(), /13 Bones/);
    if (mode !== "loss") assert.match(await page.locator(".m-debrief-card").textContent(), /13 Bones/);
    if (mode === "reduce") assert.equal(await page.evaluate(() => draws.length), 0);
    assert.deepEqual(errors, []);
    console.log("PASS", kind, mode, width);
  } catch (e) {
    console.log(errors, await page.evaluate(() => document.body.innerText.slice(0, 350)));
    throw e;
  } finally {
    await page.close();
  }
}
async function exerciseDiscovery(width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true,
    reducedMotion: width === 430 ? "reduce" : "no-preference" });
  page.setDefaultTimeout(8000);
  try {
    await page.route("**/*", (r) => new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort());
    await page.goto("http://127.0.0.1:" + host.address().port);
    const makeOffer = (offerId, title, tier = "medium", extra = {}) =>
      ({ offerId, title, tier, durationSec: 60, reward: { xp: 8, bones: 12 }, ...extra });
    const fixtures = process.env.MISSION_DISCOVERY_STATES
      ? JSON.parse(readFileSync(process.env.MISSION_DISCOVERY_STATES, "utf8")) : null;
    const fresh = fixtures?.fresh || { offers: [], firstSignal: { eligible: true, state: "NOT_STARTED" } };
    const returned = fixtures?.returned || { offers: [
      makeOffer("search", "Lost Pack Signal"),
      makeOffer("echo", "Signal Echo Trace", "easy", { bossAsset: "phase_knight" }),
      makeOffer("buried", "Buried Supply Signal", "hard"),
    ] };
    const rotated = fixtures?.rotated || { offers: [
      makeOffer("guard", "Old Guard Resistance", "hard", { bossAsset: "neon_goliath" }),
      makeOffer("unknown", "Raider Trace Cleanup"),
      makeOffer("unconfirmed", "Old Guard Resistance", "hard"),
    ] };
    const selected = rotated.offers.find((o) => o.title === "Old Guard Resistance" && o.bossAsset === "neon_goliath");
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const boot = (initial, next) => page.evaluate(([initial, next]) => {
      window.harnessCalls = [];
      let state = initial;
      const push = (action, data) => harnessCalls.push({ action, data });
      Missions.init({
        apiPost: async (path, data) => {
          if (path.endsWith("missions/state")) return { ok: true, state };
          if (!path.endsWith("missions/action")) return { ok: true };
          push(data.action, data);
          if (data.action === "refresh_offers") {
            if (!next) return { ok: false, reason: "FIRST_SIGNAL_REQUIRED", state };
            state = next;
          }
          if (data.action === "start") {
            const offer = state.offers.find((o) => o.offerId === data.offerId);
            if (!offer) throw Error("Client did not submit the offered mission ID");
            const now = Math.floor(Date.now() / 1000);
            state = { ...state, active: { ...offer, status: "RUNNING", startTs: now, durationSec: 60,
              ends_ts: now + 60, leftSec: 60 } };
          }
          return { ok: true, state };
        },
      });
      Missions.open();
    }, [initial, next]);
    await boot(fresh, null);
    await page.getByRole("button", { name: "Start First Signal" }).waitFor();
    assert.equal(await page.locator(".m-offer-cinematic").count(), 0);
    assert.deepEqual(await page.evaluate(() => harnessCalls), []);
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await page.waitForFunction(() => window.harnessCalls?.[0]?.action === "refresh_offers");
    assert.equal(await page.locator(".m-offer-cinematic").count(), 0);
    await page.getByRole("button", { name: "Start First Signal" }).waitFor();

    // A separate profile/session. Refresh is not presented as a way past First Signal.
    await page.reload();
    await boot(returned, rotated);
    await page.locator(".m-offer-title").filter({ hasText: returned.offers[0].title }).first().waitFor();
    const visibleMarks = () => page.locator(".m-offer:has(.m-offer-cinematic) .m-offer-title").allTextContents();
    const marks = (state) => state.offers.flatMap((o) =>
      (["Lost Pack Signal", "Signal Echo Trace", "Buried Supply Signal"].includes(o.title)
        || o.title === "Old Guard Resistance" && o.bossAsset === "neon_goliath") && o.offerId ? [o.title] : []);
    assert.deepEqual(await visibleMarks(), marks(returned));
    assert.ok(await page.locator("#missionsRoot").evaluate((root) => root.scrollWidth <= root.clientWidth + 1));
    if(process.env.PLAYER_CLOSURE_SHOTS && width===390) {
      await page.screenshot({path:resolve(process.env.PLAYER_CLOSURE_SHOTS,"390-missions-discovery.png")});
    }
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    const start = page.locator(".m-offer:has(.m-offer-cinematic)").filter({ hasText: "Old Guard Resistance" })
      .getByRole("button", { name: "Start", exact: true });
    await start.waitFor();
    assert.deepEqual(await visibleMarks(), marks(rotated));
    assert.deepEqual(await page.locator(".m-offer-title").allTextContents(), rotated.offers.map((o) => o.title));
    assert.deepEqual((await page.evaluate(() => harnessCalls)).map((o) => o.action), ["refresh_offers"]);
    await start.click();
    const calls = await page.evaluate(() => harnessCalls);
    assert.deepEqual(calls.map((o) => o.action), ["refresh_offers", "start"]);
    assert.equal(calls[1].data.offerId, selected.offerId);
    assert.equal(calls[1].data.tier, selected.tier);
    // A returning player with no eligible scene sees an explanation, not a fake offer or a purchase nudge.
    await page.reload();
    await boot({offers:[makeOffer("ordinary","Raider Trace Cleanup")]}, null);
    await page.getByText("No cinematic debriefs in this set. Look for the label on later offers.", {exact:true}).waitFor();
    assert.equal(await page.locator(".m-offer-cinematic").count(),0);
    assert.deepEqual(await page.evaluate(() => harnessCalls), []);
    assert.deepEqual(errors, []);
    console.log("PASS offer discovery", width);
  } finally { await page.close(); }
}

try {
  if (!process.env.BASELINE && !process.env.ONLY_VIDEO)
    for (const width of [320, 390, 430]) await exerciseDiscovery(width);
  if (!process.env.MISSION_DISCOVERY_ONLY) {
    if (!process.env.BASELINE && !process.env.ONLY_VIDEO) await exercise("timer", 320, 640, "cache");
    await exercise("win");
  }
  if (!process.env.MISSION_DISCOVERY_ONLY && !process.env.BASELINE && !process.env.ONLY_VIDEO) {
    await exercise("lite", 320, 640);
    await exercise("loss", 430, 932);
    await exercise("partial", 390, 730);
    for (const mode of ["reduce", "skip", "close", "missing", "other"]) await exercise(mode);
    for (const kind of ["echo", "cache", "search"]) {
      await exercise("lite", 320, 640, kind);
      await exercise("win", 390, 844, kind);
      await exercise("loss", 430, 932, kind);
      for (const mode of ["skip", "missing", "reduce"]) await exercise(mode, 390, 844, kind);
    }
    await exercise("partial", 390, 730, "cache");
    await exercise("critical", 430, 932, "search");
    await exercise("unknown", 390, 844, "echo");
    await exercise("offline", 320, 640, "search");
    await exercise("close", 390, 844, "echo");
  }
} finally {
  await browser.close();
  host.close();
}
