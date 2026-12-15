import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE, args:["--no-sandbox"]});
try {
  for (const scenario of ["first", "frame", "duplicate", "closed"]) {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.route("https://**/*",r=>r.abort());
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">');
    await page.addScriptTag({path:fileURLToPath(new URL("../js/campaign.js",import.meta.url))});
    await page.evaluate(async scenario=>{
      let submitted=false;
      function state(){
        return {ok:true,eligible:true,show:true,campaign:{title:"Test",introSeen:true},signalReport:{burnedArchive:{
          status:scenario==="closed"?"closed":"live",activeDate:"2026-12-15",playerFaction:"rb",archiveKeysLeft:1,breached:submitted
        }}};
      }
      window.actions=0;
      window.Campaign.init({apiPost:async (path,body)=>{
        if (path.endsWith("/campaign/state")) return state();
        if (path.endsWith("/campaign/action")&&body.action==="submit_archive_attempt") {
          window.actions++; submitted=true;
          return {...state(),breached:true,hits:4,rewardsAlreadyClaimed:true,
            ...(scenario==="first"?{badgeText:"Archive Cracker badge unlocked.",titleText:"Signal Breaker title unlocked."}:{}),
            ...(scenario==="frame"?{frameUnlocked:"archive_cracker_frame"}:{})};
        }
        return {ok:false};
      }});
      await window.Campaign.open();
    },scenario);
    const goal=page.getByText("Permanent honors",{exact:true});
    assert.equal(await goal.isVisible(),scenario!=="closed");
    if(scenario!=="closed"){
      for(let i=0;i<4;i++)await page.locator("[data-archive-slot]").nth(i).click();
      await page.locator("[data-archive-submit]").click();
      const result=page.locator(".campaign-archive-result-card");
      await result.waitFor({state:"attached"});
      const body=await result.textContent();
      assert.equal(body.includes("NODE tag unlocked"), scenario==="first");
      assert.equal(body.includes("Archive Cracker Frame unlocked"), scenario==="frame");
      assert.equal(await page.evaluate(()=>window.actions),1);
    }else assert.equal(await page.evaluate(()=>window.actions),0);
    await page.close();
  }
  console.log("ARCHIVE_HONORS_MOBILE_PASS first/frame/duplicate/closed (injected fixture, not live)");
}finally{await browser.close();}
