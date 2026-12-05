/** Render the production BattleScreen with the existing isolated P5 fixture.
 * Verifies presentation and input wiring only, not a Dead Air server settlement.
 */
import assert from "node:assert/strict";
import {createServer} from "vite";
import {chromium} from "playwright";

const graph=await createServer({
  configFile:false,cacheDir:"node_modules/.vite-premium-v3",
  server:{host:"127.0.0.1",port:0},
  plugins:[{name:"combat-hud-fixture",configureServer(server){
    server.middlewares.use((req,res,next)=>{
      if(req.url!=="/v3-hud")return next();
      res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#mount{height:100%}</style><div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>');
    });
  }}]
});
let browser;
try {
  await graph.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox","--disable-dev-shm-usage"]});
  for(const viewport of [{width:320,height:568},{width:390,height:700},{width:780,height:360}]){
    const page=await browser.newPage({viewport,hasTouch:true});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${graph.httpServer.address().port}/v3-hud`);
    await page.locator(".t-field").waitFor();
    await page.addStyleTag({content:"#tacticalOpsRoot{--ah-chrome-top:32px;--ah-safe-bottom:24px;--ah-safe-left:6px;--ah-safe-right:6px}"});
    const engage=()=>page.evaluate(()=>{
      const s=fixture.store.getState();
      const actor=s.battle.units.find(u=>u.id===s.battle.activeId);
      const target={c:actor.c,r:actor.r};
      window.v3Interactions=[];
      fixture.store.setState({selectedMissionId:"silent-route-dead-air",
        c11Objective:{phase:"inspect",carrierId:null,terminal:target,key:null,extraction:null},
        interactC11:command=>window.v3Interactions.push(command)});
      fixture.geometry();
    });
    await engage();
    const objective=page.getByRole("button",{name:/Mission objective: Inspect the terminal/});
    assert(await objective.locator(".t-hud-v3-kicker").isVisible());
    assert(await page.locator(".t-status .t-hud-v3-kicker").isVisible());
    assert(await page.locator(".t-battle-hud-rail").evaluate(rail=>rail.firstElementChild.classList.contains("t-obj-chip")));
    const dockRect=()=>page.locator(".t-dock").boundingBox();
    const boardRect=()=>page.locator(".t-field").boundingBox();
    const before=[await dockRect(),await boardRect()];
    await objective.click();
    assert.equal(await objective.getAttribute("aria-expanded"),"true");
    assert.match(await objective.locator(".t-objective-detail").innerText(),/Move next to the terminal/);
    assert.deepEqual([await dockRect(),await boardRect()],before);
    await objective.click();
    assert.equal(await objective.getAttribute("aria-expanded"),"false");
    assert.equal(await page.getByRole("button",{name:/Recover\. Complete objective/}).count(),0);
    const inspect=page.getByRole("button",{name:"Inspect terminal",exact:true});
    assert(await inspect.isEnabled());
    const sizes=await page.locator(".t-dock button").evaluateAll(buttons=>buttons.map(b=>{
      const {width,height,left,right,bottom}=b.getBoundingClientRect();return {width,height,left,right,bottom};
    }));
    assert(sizes.every(b=>b.width>=44&&b.height>=44&&b.left>=0&&b.right<=viewport.width&&b.bottom<=viewport.height),JSON.stringify(sizes));
    await inspect.click();
    assert.deepEqual(await page.evaluate(()=>window.v3Interactions),["inspect"]);
    await page.evaluate(()=>{
      const s=fixture.store.getState();
      const actor=s.battle.units.find(u=>u.id===s.battle.activeId);
      fixture.store.setState({c11Objective:{...s.c11Objective,phase:"extract",carrierId:"ally-03",extraction:{c:actor.c,r:actor.r}}});
    });
    assert(await page.getByRole("button",{name:"Extract bearer",exact:true}).isDisabled());
    assert.match(await page.locator(".c11-bearer").innerText(),/Key bearer: /);
    assert.deepEqual(await page.evaluate(()=>window.v3Interactions),["inspect"]);
    assert.deepEqual(errors,[]);
    console.log(`PASS ${viewport.width}×${viewport.height}: Dead Air phase, checked bearer, reserving dock touch space, safe insets, disclosure, unchanged action routing`);
    await page.close();
  }
} finally {
  await browser?.close();
  await graph.close();
}
