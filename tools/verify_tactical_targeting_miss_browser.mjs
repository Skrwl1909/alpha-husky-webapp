/** Browser regression: real BattleScreen, local combat engine and store, synthetic account-free starting positions. */
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "vite";

const baseline=process.argv.includes("--baseline");
const server=await createServer({configFile:false,logLevel:"warn",cacheDir:".vite-targeting-qa",
  server:{host:"127.0.0.1",port:0},plugins:[{name:"targeting-qa",configureServer(s){
    s.middlewares.use((req,res,next)=>{
      if(!req.url?.startsWith("/targeting-fixture"))return next();
      res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#mount{height:100%}</style><div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>');
    });
  }}]});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox"]});
  for(const [width,height,vnext] of [[390,844,true],[320,568,true],[430,932,false],[780,360,true]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    const faults=[], writes=[];page.on("pageerror",e=>faults.push(e.message));page.on("request",r=>{if(r.method()==="POST")writes.push(r.url());});
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/targeting-fixture${vnext?"":"?v1=1"}`);
    await page.locator(".t-field").waitFor();
    await page.evaluate(()=>{
      const {store,engine}=fixture;
      const battle=engine.createBattle(null,[{id:"alpha",defId:"alpha",c:0,r:2},{id:"ally-02",defId:"ally-02",c:2,r:2},
        {id:"ally-03",defId:"ally-03",c:0,r:3},{id:"leader",defId:"leader",c:4,r:2},{id:"hostile",defId:"hostile",c:7,r:3}]);
      store.setState({battle:{...battle,activeId:"ally-02",mode:"selected",units:battle.units.map(u=>u.id==="ally-02"
        ? {...u,skillIds:["u02-shot","u02-burst","u02-pressure-disruptor"]} : u)}, selectedMissionId:"broken-signal-commander"});
      fixture.geometry();
    });
    const context=`${width}×${height} ${vnext?"VNext":"V1"}`;
    const pressure=page.getByRole("button",{name:/PRESSURE/i}).filter({has:page.locator(".t-act-keyline")});
    await pressure.tap();
    const leader=page.locator('.t-unit-hit[data-unit-id="leader"].is-legal-target');
    assert.equal(await leader.count(),1,context+" initially legal Brute");
    const state=()=>page.evaluate(()=>{
      const {battle,busy,ticker}=fixture.store.getState();
      return {turn:battle.unitTurn, mode:battle.mode, skill:battle.actionSkillId, busy,ticker,
        units:battle.units.map(u=>({id:u.id,hp:u.hp,statuses:u.statuses,hasActed:u.hasActed,c:u.c,r:u.r,cooldowns:u.cooldowns}))};
    });
    const aimed=await state();
    const miss=await leader.evaluate(el=>{
      const r=el.getBoundingClientRect(),field=el.closest(".t-field");
      // Closest actual uncovered point just below / beside the projected button.
      for(const [x,y] of [[r.x+r.width/2,r.bottom+28],[r.right+28,r.y+r.height/2],[r.left-28,r.y+r.height/2],[r.x+r.width/2,r.y-28]])
        if(document.elementFromPoint(x,y)===field)return {x,y};
      return null;
    });
    assert.ok(miss,context+" requires real background next to the target");
    await page.touchscreen.tap(miss.x,miss.y);
    const missed=await state();
    assert.deepEqual(missed.units,aimed.units);
    assert.equal(missed.turn,aimed.turn);
    assert.equal(missed.busy,false);
    if(baseline){
      assert.equal(missed.mode,"selected",context+" reproduced silent cancel");
      assert.equal(missed.skill,null);
      assert.equal(await page.locator(".t-action-feedback").isVisible(),false);
      console.log("BASELINE REPRO:",context,JSON.stringify({point:miss,from:aimed.mode,to:missed.mode,skill:missed.skill,ticker:missed.ticker}));
      await page.close();
      continue;
    }
    assert.equal(missed.mode,"targeting",context+" miss must retain targeting");
    assert.equal(missed.skill,"u02-pressure-disruptor");
    await page.locator(".t-command-cue").getByText(/Choose a highlighted/i).waitFor();
    // An illegal ally target preserves the same command and local state.
    await page.locator('.t-unit-hit[data-unit-id="alpha"]').tap();
    const invalid=await state();
    assert.equal(invalid.skill,aimed.skill);
    assert.deepEqual(invalid.units,aimed.units);
    await page.locator(".t-command-cue").getByText(/not legal/i).waitFor();
    const cancel=page.getByRole("button",{name:"Cancel targeting"});
    await cancel.tap();
    assert.equal((await state()).mode,"selected");
    await pressure.tap();
    await page.keyboard.press("Escape");
    assert.equal((await state()).mode,"selected");
    await pressure.tap();
    await leader.tap();
    const cast=await state();
    assert.equal(cast.units.find(u=>u.id==="ally-02").hasActed,true);
    const original=aimed.units.find(u=>u.id==="leader"),hit=cast.units.find(u=>u.id==="leader");
    assert.equal(hit.hp,original.hp,"Disruptor applies control, without invented damage");
    assert.ok(hit.statuses.some(s=>s.type==="ATK_DOWN")&&hit.statuses.some(s=>s.type==="SPD_DOWN"));
    assert.deepEqual((await state()).units.filter(u=>u.id!=="ally-02"&&u.id!=="leader"),aimed.units.filter(u=>u.id!=="ally-02"&&u.id!=="leader"));
    assert.deepEqual(writes,[]);assert.deepEqual(faults,[]);
    console.log("PASS:",context,"real touch miss + invalid ally + Cancel + Escape + real Disruptor cast");
    await page.close();
  }
}finally{await browser?.close();await server.close();}
