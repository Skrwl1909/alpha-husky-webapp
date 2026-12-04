import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=new URL(process.env.C1_QA_URL??"http://127.0.0.1:18734");
assert.equal(base.hostname,"127.0.0.1");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.setDefaultTimeout(13000);
const faults=[],writes=[];
page.on("pageerror",e=>faults.push(e.message));
page.on("request",r=>{if(/\/mission\/(start|continue)$|\/recover\/command$/.test(r.url()))writes.push(r.url());});
const button=name=>page.getByRole("button",{name,exact:true});
const appScreen=name=>page.locator(`.t-shell[data-screen="${name}"]`);
const movie=id=>page.locator(`dialog[open][data-origin-cinematic="${id}"]`);
const brief=()=>page.getByRole("region",{name:"Recommended next operation"});
const archive=()=>page.getByRole("region",{name:"Cinematic Archive"});
const snap=async id=>{
 const r=await fetch(new URL("/test/inspect?detail=1&user="+id,base));
 assert.equal(r.status,200);return r.json();
};
const go=async user=>{await page.goto(new URL("/?user="+user,base).href);await appScreen("war-table").waitFor();};
try{
 await go("origin");
 await archive().waitFor();
 assert.equal(await archive().getByRole("button").count(),0);
 assert.equal(await page.getByText("The Next Relay",{exact:true}).count(),0);
 const before=await snap("origin");
 await button("Browse Campaign").click();
 await page.getByRole("region",{name:"Broken Signal story campaign"}).getByRole("button",{name:"VIEW BRIEF",exact:true}).first().click();
 const intro=movie("O1-00");
 await intro.getByText("Howler, do you read me?",{exact:true}).waitFor();
 for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
  await page.setViewportSize({width,height});
  assert.equal(await intro.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1;}),true);
 }
 await page.setViewportSize({width:390,height:844});
 if(process.env.C1_QA_SCREENSHOTS)await intro.screenshot({path:process.env.C1_QA_SCREENSHOTS+"/op01-opening-mobile.png"});
 await intro.getByRole("button",{name:"Next",exact:true}).click();
 await intro.getByText("I copy.",{exact:true}).waitFor();
 await intro.getByRole("button",{name:"Skip scene",exact:true}).click();
 await page.locator('[data-campaign-transmission="O1-01"]').getByRole("button",{name:"Skip transmission"}).click();
 assert.deepEqual(await snap("origin"),before);
 assert.equal(writes.length,0);
 console.log("PASS first opening, guarded Archive, Next/Skip, real endpoint no writes and mobile 320–430px");
 await go("qa");
 await archive().getByRole("button",{name:"Replay Beyond the Relay",exact:true}).waitFor();
 const prior=await snap("qa");
 for(const [id,title] of Object.entries({"O1-00":"The Fading Signal","O1-06":"One Signal Back","O2-00":"The Next Relay","O2-06":"Beyond the Relay"})){
   await archive().getByRole("button",{name:"Replay "+title,exact:true}).click();
   const scene=movie(id);
   await scene.getByRole("region",{name:title,exact:true}).waitFor();
   await scene.getByRole("button",{name:"Close scene",exact:true}).click();
 }
 assert.deepEqual(await snap("qa"),prior);
 assert.deepEqual(writes,[]);
 assert.deepEqual(faults,[]);
 console.log("PASS all four earned Archive scenes over production bundle and actual strict store; saves unchanged");
} catch(e){
 console.error(e);console.error((await page.locator("body").innerText()).slice(0,3800));process.exitCode=1;
} finally{await browser.close();}
