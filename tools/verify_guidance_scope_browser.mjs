import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try {
 const page = await browser.newPage({viewport:{width:390,height:800}});
 await page.route("http://qa.alpha.test/**", route=>route.fulfill({contentType:"text/html",body:
  '<nav id="ahBottomNav"><button data-go="map">Map</button></nav>'}));
 async function load(id) {
  await page.goto("http://qa.alpha.test/");
  await page.evaluate(id => {
   window.__ahAlphaAccountSession = {sessionToken:"fixture"};
   window.AHPlayerId = {currentId:()=>id};
   window.StoryDelivery = {gatherInputs:()=>({firstSignal:{eligible:true,state:"COMPLETED",faction_selected:true,world_discovery:"pending"}})};
   window.apiPost = async () => ({ok:false});
  },id);
  await page.addScriptTag({path:"js/guided_navigation.js"});
 }
 await load("fixture-a");
 await page.locator("#ahGuidedNavigation").waitFor();
 await page.locator("[data-guide-dismiss]").click();
 assert.equal(await page.evaluate(() => window.GuidedNavigation.terminal("bloodmoon")),true);
 await load("fixture-a");
 assert.equal(await page.evaluate(() => window.GuidedNavigation.terminal("bloodmoon")),true);
 await page.locator("#ahGuidedNavigation").waitFor({state:"hidden"});
 await load("fixture-b");
 await page.locator("#ahGuidedNavigation").waitFor();
 assert.equal(await page.evaluate(() => window.GuidedNavigation.terminal("bloodmoon")),false);
 console.log("PASS local dismissal survives reload and failed server sync, without suppressing other accounts");
} finally {await browser.close();}
