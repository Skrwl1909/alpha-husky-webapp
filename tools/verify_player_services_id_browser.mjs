import assert from "node:assert/strict";
import {mkdirSync,readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {chromium} from "playwright";

const files = Object.fromEntries(["index.html","js/player_id.js","js/player_profile.js","js/field_record.js"]
  .map(path => [path,readFileSync(new URL("../"+path,import.meta.url),"utf8")]));
const compare = process.env.FIELD_RECORD_CAPTURE;
const before = process.env.FIELD_RECORD_LAYOUT_BEFORE === "1";
if (compare) mkdirSync(compare, {recursive:true});
if (before) files["js/player_profile.js"] = execFileSync("git",["show","fbf9444:js/player_profile.js"],{encoding:"utf8"});
const index = files["index.html"];
const css = index.split("  .ah-player-id:not([hidden])")[1].split("  #charBack .ah-actions")[0];
const character = index.match(/<section class="ah-player-id" data-own-player-id hidden><\/section>/)?.[0];
const loader = index.slice(index.indexOf("async function loadProfile("), index.indexOf("window.loadProfile = loadProfile;"));
assert(character && loader.includes("AHPlayerId?.accept(playerId, playerIdScope)"));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const id = "AH-" + "A5".repeat(16), id2 = "AH-" + "B4".repeat(16), forged = "AH-"+"F1".repeat(16);
try {
  for (const [client,width] of [["telegram",320],["browser",390],["android-shape",430]]) {
    const page = await browser.newPage({viewport:{width,height:820},isMobile:true,hasTouch:true});
    const errors = [];
    page.on("pageerror",e=>errors.push(e.message));
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui} .ah-player-id:not([hidden])'+css+'</style>'+
      '<main id="charBack" style="max-width:none">'+character+'</main>');
    await page.addScriptTag({content:`
      let __loadProfilePromise=null, PROFILE={};
      window.__PROFILE__={uid:"321"};
      window.calls=[];
      window.nextProfile={ok:true,profile:{playerId:${JSON.stringify(id)},uid:"321"}};
      window.hydrateFactionFromPayload=()=>{};
      window.extractProfileLevel=()=>undefined;
      window.setHeroFrame=window.applyHeroAura=window.applyHeroSignal=window.renderTopbar=()=>{};
      window.apiPost=async (path,body)=>{
        calls.push(path);
        if(path==="/webapp/profile"){
          if(window.delayProfile) return new Promise(resolve=>window.finishProfile=resolve);
          return window.nextProfile;
        }
        if(path==="/mobile/profile/state") return {gameUserId:"321"};
        if(path==="/webapp/player/profile") return {ok:true,player:{uid:body.target_uid,name:"Fixture",
          playerId:${JSON.stringify(forged)},origin_label:"unchained",fieldRecord:{marks:[]}}};
        return {ok:false};
      };
      if(${JSON.stringify(client)}==="telegram")window.Telegram={WebApp:{initData:"signed-fixture-a",initDataUnsafe:{user:{id:321}}}};
      else window.__ahAlphaAccountSession={sessionToken:"fixture-signed-session"};
      Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async v=>{window.copied=v;}}});
      ${loader}
      window.loadProfile=loadProfile;`});
    for(const file of ["js/player_id.js","js/player_profile.js","js/field_record.js"])await page.addScriptTag({content:files[file]});
    await page.evaluate(()=>loadProfile());
    const char=page.locator("#charBack"), first=char.getByRole("textbox",{name:"Player ID"});
    assert.equal(await first.inputValue(),id);
    assert.equal(await char.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
    assert((await char.getByRole("button",{name:"Copy ID"}).boundingBox()).height>=44);
    await char.getByRole("button",{name:"Copy ID"}).click();
    assert.equal(await page.evaluate(()=>window.copied),id);
    await page.evaluate(()=>FieldRecord.openSelf());
    const field=page.getByRole("dialog",{name:"Field Record"});
    assert.equal(await field.getByRole("textbox",{name:"Player ID"}).inputValue(),id);
    const layout=await field.evaluate(el=>{
      const rect=sel=>el.querySelector(sel).getBoundingClientRect();
      const cap=rect(".pp-visual-caption"), art=rect(".pp-visual"), card=rect("[data-own-player-id]");
      return {gap:+(card.top-cap.bottom).toFixed(1),anchor:+(cap.top-art.bottom).toFixed(1),
        caption:el.querySelector(".pp-visual-caption").textContent.trim(), overflow:el.scrollWidth>el.clientWidth+1};
    });
    assert.match(layout.caption,/ALPHA DEN.*UNCHAINED/i);
    if (before) assert(layout.gap<0,"production baseline must reproduce overlap");
    else {
      assert(layout.anchor>=8,"caption lives below portrait");
      assert(layout.gap>=14,"card never intersects caption");
      assert.equal(layout.overflow,false);
    }
    console.log("FIELD_RECORD_LAYOUT",width,before?"baseline overlap":"PASS",JSON.stringify(layout));
    if(compare)await page.screenshot({path:`${compare}/${width}-${before?"before":"after"}.png`});
    assert.equal(await page.locator("#playerProfileBack").innerText().then(t=>t.includes(forged)),false);
    await page.evaluate(()=>PlayerProfile.open("654",{source:"other_profile"}));
    assert.equal(await field.getByRole("textbox",{name:"Player ID"}).count(),0);
    await page.evaluate(()=>{PlayerProfile.close();document.querySelector("#charBack").style.display="block";});
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:null}));
    await char.getByRole("button",{name:"Copy ID"}).click();
    assert.equal(await first.evaluate(e=>e.selectionEnd-e.selectionStart),id.length);
    await page.evaluate(()=>{
      window.delayProfile=true;window.pending=loadProfile();
    });
    await page.evaluate(next=>{
      if(window.Telegram?.WebApp)window.Telegram.WebApp.initData="signed-fixture-b";
      else window.__ahAlphaAccountSession={sessionToken:"other-fixture"};
      window.dispatchEvent(new Event("pageshow"));
      window.finishProfile({ok:true,profile:{playerId:next}});
      window.delayProfile=false;
    },id2);
    await page.evaluate(()=>window.pending);
    assert.equal(await first.count(),0,"stale signed data must not show after account change");
    await page.evaluate(next=>{window.nextProfile={ok:true,profile:{playerId:next}};return loadProfile();},id2);
    assert.equal(await first.inputValue(),id2);
    await page.evaluate(()=>{window.nextProfile={ok:true,profile:{}};return loadProfile();});
    assert.equal(await first.count(),0,"older backend omits the UI");
    await page.evaluate(()=>{window.Telegram=null;window.__ahAlphaAccountSession=null; return AHPlayerId.refresh();});
    assert.equal(await first.count(),0);
    assert.deepEqual(errors,[]);
    console.log(client,width,"PASS self profile/copy, remote and old backend omitted, stale signed response ignored");
    await page.close();
  }
} finally { await browser.close(); }
