import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try {
  for (const width of [320, 390, 430]) {
    const page = await browser.newPage({viewport:{width,height:800}});
    page.on("pageerror", error => console.error(error));
    const html = readFileSync("index.html", "utf8");
    const hub = html.slice(html.indexOf('<div id="hubBack"'), html.indexOf("<!-- ✅ Character Sheet"));
    await page.setContent(hub);
    await page.locator("#hubBack").evaluate(el => { el.dataset.open = "1"; el.style.display = ""; });
    await page.evaluate(() => {
      window.__ahAlphaAccountSession = {userId:"fixture-a"};
      window.calls = 0;
      window.StoryDelivery = {
        hubObjectiveState: () => "ready",
        refreshReturn: () => { window.calls++; return new Promise(resolve => { window.releaseRefresh = resolve; }); }
      };
    });
    await page.addScriptTag({path:"js/hub_premium.js"});
    await page.evaluate(() => window.HubPremium.activate());
    await page.waitForFunction(() => window.calls === 1);
    await page.evaluate(() => window.releaseRefresh(true));
    await page.waitForFunction(() => document.getElementById("hubBack").dataset.signalReady === "1");
    await page.evaluate(() => { window.HubPremium.activate(); window.HubPremium.activate(); });
    await page.waitForFunction(() => window.calls === 2);
    assert.equal(await page.locator("#hubBack").getAttribute("data-signal-ready"),"1");
    assert.match(await page.locator("#ah-hub-objective-freshness").innerText(), /Last confirmed/);
    await page.evaluate(() => window.releaseRefresh(false));
    await page.waitForFunction(() => document.querySelector("#ah-hub-objective-freshness").textContent.includes("unavailable"));
    await page.evaluate(() => { window.__ahAlphaAccountSession = {userId:"fixture-b"}; window.HubPremium.activate(); });
    await page.waitForFunction(() => window.calls === 3);
    assert.equal(await page.locator("#hubBack").getAttribute("data-signal-ready"),"0");
    await page.close();
    console.log(`PASS ${width}px warm objective, coalesced reads, failed refresh and account-switch gate`);
  }
} finally { await browser.close(); }
