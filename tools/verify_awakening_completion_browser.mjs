// Real Awakening/Oath and StoryDelivery UI modules, exact BE63 response shapes.
// All API replies and identity changes are controlled fixtures; zero live writes.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox']});
try {
  for (const mode of ['continue','skip-return']) {
    const page=await browser.newPage({viewport:{width:390,height:820},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await page.route('**/*',r=>r.abort());
    await page.setContent('<html><head></head><body><div id="hubBack"><div class="ah-panel-scroll"><div id="hubStoryRoot"></div></div></div></body></html>');
    await page.evaluate(()=>{
      window.__ahAlphaAccountSession={sessionToken:'fixture-A'};
      window.AlphaBrowserGuestV1={active:true,hasSession:()=>true};
      window.fixture={complete:false,skipped:false,origin:null,oath:false,hold:false,reads:0,writes:0};
      window.tutorial={first_signal:{eligible:true,state:'NOT_STARTED'}};
      window.Onboarding={
        getTutorial:()=>window.tutorial,
        getFirstSignal:()=>window.tutorial.first_signal,
        refreshContinuity:async()=>true,open:async()=>true
      };
      window.Missions={tacticalAccess:()=>true,refreshGuided:()=>{}};
      window.Campaign={state:()=>({ok:true,eligible:false,show:false}),refresh:async()=>({ok:true})};
      window.apiPost=async(path,payload)=>{
        const f=window.fixture;
        if(path==='/webapp/awakening/state'){
          f.reads++;
          const reply={ok:true,completed:f.complete,should_show:!f.complete,origin_mark:f.origin};
          if(f.hold){f.hold=false;await new Promise(r=>window.releaseRead=r);}
          return reply;
        }
        if(path==='/webapp/awakening/complete'){
          f.writes++;
          if(!f.complete){f.complete=true;f.skipped=!!payload.skipped;f.origin=f.skipped?null:payload.origin_mark;}
          return {ok:true,completed:true,skipped:f.skipped,origin_mark:f.origin};
        }
        if(path==='/webapp/oath/state')return {ok:true,completed:f.oath,show:f.complete&&!f.oath,currentFaction:null,fresh_start_v1:{awakening_done:f.complete,oath_done:f.oath}};
        if(path==='/webapp/oath/complete'){
          if(!f.complete)return {ok:false,reason:'AWAKENING_REQUIRED'};
          f.oath=true;
          return {ok:true,completed:true,faction:null,currentFaction:null,unbound:true,fresh_start_v1:{awakening_done:true,oath_done:true}};
        }
        if(path==='/webapp/cta/state')return {ok:true,data:{primary:{kind:'mission_ready',title:'Review Missions',target:{type:'missions'}},highlights:[]}};
        return {ok:false,reason:'fixture_unused'};
      };
    });
    for (const p of ['js/story_delivery.js','js/ftue_continuity.js','js/awakening.js','js/oath.js','js/cta.js']) await page.addScriptTag({path:resolve(p)});
    await page.evaluate(()=>{
      Awakening.init({apiPost});Oath.init({apiPost});
    });
    await page.locator('#awakeningBack').waitFor({state:'visible'});
    const get=()=>page.evaluate(()=>({aw:Awakening.getState(),objective:StoryDelivery.resolve(StoryDelivery.gatherInputs()).id,writes:fixture.writes}));
    assert.equal((await get()).objective,'S-AWAKENING');
    // Explicit close (unrecorded), then return through real CTA route.
    await page.evaluate(()=>Awakening.close());
    assert.equal((await get()).objective,'S-AWAKENING');
    assert.equal(await page.evaluate(()=>CTA.openTarget({type:'open_action',action:'awakening'})),true);
    await page.locator('#awakeningBack').waitFor({state:'visible'});
    await page.evaluate(()=>{
      fixture.hold=true;window.pendingRead=Awakening.checkState({force:true,resume:true});
    });
    await page.waitForFunction(()=>!!window.releaseRead);
    if(mode==='skip-return'){
      await page.locator('.awakening-skip').click();
    } else {
      await page.locator('.awakening-primary').click();
      await page.locator('.awakening-primary').click();
      await page.locator('.awakening-origin[data-origin="stray"]').click();
      await page.locator('.awakening-primary').click();
      await page.locator('.awakening-primary').click();
    }
    await page.locator('#awakeningBack').waitFor({state:'detached'});
    const completed=await get();
    assert.equal(completed.aw.completed,true);
    assert.equal(completed.aw.should_show,false);
    assert.notEqual(completed.objective,'S-AWAKENING');
    assert.equal(completed.aw.origin_mark,mode==='continue'?'stray':null);
    await page.evaluate(async()=>{releaseRead();await pendingRead});
    assert.equal((await get()).aw.completed,true,'late stale state must not revive Awakening');
    await page.locator('#oathBack .oath-primary').click();
    await page.locator('#oathBack .oath-primary').click();
    await page.locator('#oathBack').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>fixture.oath),true);
    // Oath does not mean every progression condition completed.
    assert.equal((await get()).objective,'S-FS-NOT-STARTED');
    await page.evaluate(()=>window.tutorial={first_signal:{eligible:true,state:'COMPLETED',world_discovery:'done',faction_selected:true}});
    const stale=await page.evaluate(()=>StoryDelivery.resolve({...StoryDelivery.gatherInputs(),cta:{primary:{kind:'awakening',title:'Continue Awakening',target:{type:'open_action',action:'awakening'}}}}));
    assert.notEqual(stale.ctaKind,'awakening','cached CTA cannot revive completed ceremony');
    assert.equal(await page.evaluate(()=>StoryDelivery.resolve({...StoryDelivery.gatherInputs(),tactical:{saved:true},cta:{primary:{kind:'awakening',target:{type:'open_action',action:'awakening'}}}}).ctaKind),'tactical_review','saved operation outranks stale Awakening');
    assert.equal(await page.evaluate(()=>StoryDelivery.resolve({...StoryDelivery.gatherInputs(),tactical:{worldObjective:{kind:'faction',expiresAt:Date.now()/1000+600,title:'Supply Approach',sector:'supply_approach',missionId:'field-rearguard'}},cta:{primary:{kind:'awakening',target:{type:'open_action',action:'awakening'}}}}).ctaKind),'world_objective','confirmed strategic objective follows graduated FTUE');
    assert.equal(await page.evaluate(()=>CTA.openTarget({type:'open_action',action:'awakening'})),false);
    assert.equal(await page.evaluate(()=>Awakening.isOpen()),false);
    // Re-init actual module like reload, canonical read proves completion survives.
    await page.addScriptTag({path:resolve('js/awakening.js')});
    await page.evaluate(()=>Awakening.init({apiPost}));
    await page.waitForFunction(()=>Awakening.getState()?.completed===true);
    assert.equal((await get()).writes,1);
    assert.equal(await page.evaluate(()=>Awakening.isOpen()),false);
    // Scope isolation: old response released after switching accounts.
    await page.evaluate(()=>{
      fixture.hold=true;window.oldRead=Awakening.checkState({force:true});
    });
    await page.waitForFunction(()=>!!window.releaseRead);
    await page.evaluate(async()=>{
      window.__ahAlphaAccountSession={sessionToken:'fixture-B'};
      window.fixture={complete:false,skipped:false,origin:null,oath:false,hold:false,reads:0,writes:0};
      window.tutorial={first_signal:{eligible:true,state:'NOT_STARTED'}};
      await Awakening.checkState({force:true});
      releaseRead();await oldRead;
    });
    assert.equal((await get()).aw.completed,false);
    assert.equal(await page.evaluate(()=>window.AH_ORIGIN_MARK),'','other account origin cannot leak');
    assert.equal((await get()).objective,'S-AWAKENING');
    assert.equal(await page.evaluate(()=>Awakening.isOpen()),true);
    console.log('PASS actual Awakening/Oath/StoryDelivery:',mode,'late read, Oath, completed reload, account switch');
    await page.close();
  }
}finally{await browser.close();}
