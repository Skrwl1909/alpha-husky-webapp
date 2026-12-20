// Presentation test: confirmed API projections are controlled input. No production traffic.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdir, readFile} from "node:fs/promises";
import {chromium} from "playwright";

const evidence = process.env.JOURNEY_EVIDENCE;
if (evidence) await mkdir(evidence,{recursive:true});
const main = "100f4d4286425870dbf3148e3b956c186aeb40ce";
const after = await readFile("js/story_delivery.js","utf8");
const before = evidence && execFileSync("git",["show",main+":js/story_delivery.js"],{encoding:"utf8"});
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});

async function scenario(context, source, options={}) {
  const p = await context.newPage();
  await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#070e16;color:#e1f2ff;font-family:system-ui}</style><main id="hubBack"><header class="ahn-signal-top"><span>CURRENT SIGNAL</span></header><div id="hubStoryRoot"></div></main>');
  await p.evaluate(({fresh, established, resume})=>{
    window.calls=[];
    window.allowed=true;
    window.tactic=!!resume;
    window.session={
      inFirst:fresh,
      first:{eligible:!established,state:fresh?"NOT_STARTED":"COMPLETED",world_discovery:"done"},
      cta:{primary:{kind:"node_hot",title:"Explore the world map",subtitle:"A live signal is marked on the map.",target:{type:"map_node",nodeId:"edge_of_chain"}}},
      campaign:{ok:true,eligible:false,show:false},
    };
    window.Onboarding={refreshContinuity:async()=>true,getTutorial:()=>({ok:true}),getFirstSignal:()=>session.first};
    window.Campaign={refresh:async()=>session.campaign,state:()=>session.campaign};
    window.CTA={refresh:async()=>session.cta,getState:()=>session.cta,openTarget:async t=>{calls.push(["route",t]);return true;}};
    window.Missions={tacticalAccess:()=>!session.inFirst,refreshGuided:()=>{},openTacticalOps:async()=>{calls.push(["tactical"]);return true;}};
    window.Quests={open:()=>true};
    window.Forge={open:()=>true};
    window.ContextualDiscovery={
      nextMoveFacts:()=>({forge:allowed}),refreshNextMoveAvailability:async()=>{},
      openDestination:async d=>{calls.push(["destination",d]);return true;}
    };
    window.apiPost=async (path)=>{
      calls.push(["read",path]);
      return path.endsWith("foundation/state")?{ok:true,data:{foundationStage:"completed",completed:true,
        ...(tactic?{fieldOps:{activeMissionRun:{runId:"accepted-run"}}}:{})}}:{ok:true};
    };
  },options);
  await p.addScriptTag({content:source});
  await p.evaluate(()=>StoryDelivery.refreshReturn());
  return p;
}

try {
  for (const width of [320,360,390,430]) {
    const context=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:"reduce"});
    for (const established of [false,true]) {
      const p=await scenario(context,after,{established});
      const routes=p.locator("[data-activity]");
      assert.deepEqual(await routes.evaluateAll(els=>els.map(e=>e.dataset.activity)),established?["canonical","tactical","forge"]:["canonical","tactical"]);
      assert.equal(await routes.evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44&&e.scrollWidth<=e.clientWidth)),true);
      assert.equal(await p.locator("#hubStoryRoot").evaluate(e=>e.scrollWidth<=e.clientWidth),true);
      await routes.last().focus();
      await p.evaluate(()=>StoryDelivery.refreshHub("same server snapshot"));
      assert.equal(await routes.last().evaluate(e=>e===document.activeElement),true);
      if(evidence&&width===390&&!established) await p.screenshot({path:evidence+"/journey-after.png"});
      await p.getByRole("button",{name:"Take the Field"}).tap();
      await p.waitForFunction(()=>calls.some(c=>c[0]==="tactical"));
      assert.equal(await p.evaluate(()=>calls.filter(c=>c[0]==="tactical").length),1);
      assert.equal(await p.evaluate(()=>calls.every(c=>c[0]!=="read"||["/webapp/missions/state","/webapp/tactical-foundation/state"].includes(c[1]))),true);
      await p.close();
    }
    const stale=await scenario(context,after,{established:true});
    await stale.evaluate(()=>{allowed=false;}); // decision rendered before the next server refresh
    await stale.getByRole("button",{name:"Strengthen Your Gear"}).tap();
    await stale.getByRole("status").getByText(/route changed/i).waitFor();
    assert.equal(await stale.locator("[data-activity=forge]").count(),0);
    assert.equal(await stale.evaluate(()=>calls.filter(c=>c[0]==="destination").length),0);
    await stale.close();
    for(const established of [false,true]) {
      const resume=await scenario(context,after,{established,resume:true});
      assert.equal(await resume.getByRole("button",{name:/resume your operation|review saved operation|open/i}).count(),1);
      assert.equal(await resume.locator("[data-activity=forge]").count(),0);
      await resume.close();
    }
    const fresh=await scenario(context,after,{fresh:true});
    assert.equal(await fresh.locator("[data-activity]").count(),0);
    await fresh.close();
    await context.close();
  }
  if (evidence) {
    for (const [label,source] of [["A",before],["B",after]]) {
      const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,
        recordVideo:{dir:evidence,size:{width:390,height:844}}});
      const page=await scenario(ctx,source,{established:false});
      if(label==="A"){
        assert.equal(await page.getByText("Strengthen Your Gear",{exact:true}).count(),0);
        await page.screenshot({path:evidence+"/journey-before.png"});
        await page.waitForTimeout(1100);
        let browsing=0;
        while(!(await page.getByRole("button",{name:"OPEN FORGE",exact:true}).count())&&browsing<3){
          await page.getByRole("button",{name:"Next activity"}).tap();
          browsing++;await page.waitForTimeout(630);
        }
        assert(browsing>0);
        await page.getByRole("button",{name:"OPEN FORGE",exact:true}).tap();
        console.log("A:", browsing+1,"taps to choose Forge (including navigation)");
      } else {
        await page.waitForTimeout(1700);
        await page.getByRole("button",{name:"Improve your gear"}).tap();
        console.log("B: 1 tap to choose Forge");
      }
      await page.waitForFunction(()=>calls.some(c=>c[0]==="destination"&&c[1]==="forge"));
      await page.waitForTimeout(650);
      const video=page.video();
      await ctx.close();
      await video.saveAs(evidence+"/journey-"+label+".webm");
    }
  }
  console.log("PASS 24 Journey paths: post-First Session, veteran, stale offer, resume, fresh onboarding, at 320/360/390/430 px.");
} finally { await browser.close(); }
