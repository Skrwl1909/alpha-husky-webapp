/** Uses real app shell in Chromium; all HTTP and Google SDK responses are intercepted fixtures. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {chromium} from "playwright";

const origin="https://app.alphahusky.win", api="https://api.alphahusky.win";
const cap=api+"/mobile/account/protection/capabilities", auth=api+"/mobile/account/protection";
const sdk="https://accounts.google.com/gsi/client";
const publicId="1084003434433-slbdephd9i9qha04pc7khg7b6cc24b4l.apps.googleusercontent.com";
const storage="ah.browser.guest.v1";
const marker="fictional-credential-only", nonce="challenge-only-fictional_19";
const root=process.cwd();
const mime={".js":"text/javascript", ".html":"text/html", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".webp":"image/webp"};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const sdkStub=`window.google={accounts:{id:{
  initialize(config) {window.qaIdentity={ callback:config.callback, client:config.client_id, auto:config.auto_select, silent:config.button_auto_select, nonceMatched:config.nonce===${JSON.stringify(nonce)} };},
  renderButton(target, config) {
    const b=document.createElement("button");b.textContent="Google fixture choice";
    b.addEventListener("click",()=>window.qaIdentity.callback({credential:${JSON.stringify(marker)}}));target.append(b);
  }, prompt() {throw Error("No automatic Google One Tap");}
}}};`;
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Credentials":"true","Access-Control-Allow-Methods":"GET,POST,OPTIONS",
  "Access-Control-Allow-Headers":"Authorization,Content-Type","Cache-Control":"no-store"};
const restoreReceipt={ok:true,authenticated:true,sessionValid:true,authMode:"google",
  session_token:"restored-client-fixture",expires_in:3600,game_user_id:"321"};

async function create({width=390,restore=true,configured=true,allowed=true,hash=origin,initialGuest=true,blockStorage=false,mode="valid"}={}) {
  const ctx=await browser.newContext({viewport:{width,height:860},isMobile:true,hasTouch:true});
  const requests=[];let receiptMode=mode;
  await ctx.addInitScript(({restore,blockStorage,initialGuest,storage})=>{
    if(!restore && initialGuest) sessionStorage.setItem(storage,JSON.stringify({token:"initial-browser-fixture",expiresAt:Date.now()+3600000}));
    if(blockStorage) {
      const setter=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){if(key===storage)throw Error("Storage unavailable");return setter.call(this,key,value);};
    }
  },{restore,blockStorage,initialGuest,storage});
  await ctx.route("**/*",async route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin===api) {
      if(req.method()==="OPTIONS") return route.fulfill({status:204,headers:cors});
      const body=req.method()==="POST"?req.postDataJSON():null;
      requests.push({url:req.url(),method:req.method(),body,authorization:req.headers().authorization});
      const reply=(json,status=200)=>route.fulfill({json,status,headers:cors});
      if(url.pathname==="/mobile/browser/return/capabilities") return route.fulfill({json:{ok:false},status:404,headers:{"Access-Control-Allow-Origin":"*","Cache-Control":"no-store"}});
      if(req.url()===cap)return reply(allowed?{ok:true,enroll:true,restore:true,issueBackup:true}:{ok:false},allowed?200:404);
      if(req.url()===auth) {
        if(!body.id_token)return reply({ok:true,nonce});
        assert.equal(body.id_token,marker);
        assert.equal(body.nonce,nonce);
        if(receiptMode==="denied")return reply({ok:false},401);
        if(body.action==="enroll")return reply({ok:true,linkedGoogle:true});
        if(body.action==="issue-backup") return reply({ok:true,guest_recovery_token:"R".repeat(64),guest_recovery_expires_in:3600});
        return reply(receiptMode==="wrong-account-contract"?{...restoreReceipt,game_user_id:"",authMode:"guest"}:restoreReceipt);
      }
      if(url.pathname==="/webapp/profile")return reply({ok:true,profile:{nickname:"Fixture",level:4,playerId:"AH-"+"a".repeat(32),skin:null}});
      if(url.pathname==="/mobile/profile/state")return reply({ok:true,gameUserId:"321"});
      if(url.pathname==="/webapp/player/profile")
        return reply({ok:true,player:{uid:body.target_uid,name:body.target_uid==="321"?"Fixture":"Remote",faction:"alpha_den",fieldRecord:{marks:[]}}});
      if(url.pathname==="/webapp/state")return reply({ok:true,regionsUnlocked:[],keyFragments:0,sigils:{}});
      if(url.pathname==="/webapp/tutorial/state")return reply({ok:true,tutorial:{first_signal:{eligible:false,state:"COMPLETED"}}});
      if(url.pathname==="/webapp/missions/state")return reply({ok:true,data:{firstSignal:{eligible:false,state:"COMPLETED"}}});
      return reply({ok:false,reason:"not used"});
    }
    if(req.url()===sdk) {
      requests.push({url:sdk});
      return route.fulfill({body:sdkStub,contentType:"text/javascript"});
    }
    if(url.origin!==hash) return route.abort();
    const file=path.resolve(root,decodeURIComponent(url.pathname.slice(1))||"index.html");
    if(!file.startsWith(root+"/")||!fs.existsSync(file)) return route.fulfill({status:404});
    const content= file.endsWith("/index.html")
        ? fs.readFileSync(file,"utf8").replace(/name="ah-account-protection-google-client-id" content="[^"]*"/,`name="ah-account-protection-google-client-id" content="${configured?publicId:""}"`)
        : fs.readFileSync(file);
    return route.fulfill({body:content,contentType:mime[path.extname(file)]||"application/octet-stream"});
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(20000);
  const checkedCap=restore && configured && hash===origin ? page.waitForResponse(r=>r.url()===cap && r.request().method()==="GET") : null;
  await page.goto(hash+"/?browser_guest=1",{waitUntil:"domcontentloaded"});
  if (checkedCap) await checkedCap;
  return {ctx,page,requests,setMode:x=>{receiptMode=x;}};
}
const btn=(p,text)=>p.getByRole("button",{name:text,exact:true});
function pathCalls(requests,url){return requests.filter(v=>v.url===url);}

try {
  for(const [opts,name,count] of [[{configured:false},"no configured ID",0],[{allowed:false},"capability OFF",1],
      [{hash:"https://isolated-preview.vercel.app"},"noncanonical origin",0]]) {
    const {ctx,page,requests}=await create(opts);
    await btn(page,"Play as Guest").waitFor();
    assert.equal(pathCalls(requests,cap).length,count,name);
    assert.equal(await btn(page,"Recover with Google").count(),0,name);
    assert.equal(pathCalls(requests,sdk).length,0);
    await btn(page,"I already have a recovery code").click(); // exact existing flow still launches
    await btn(page,"Recover existing account").waitFor();
    await ctx.close();
    console.log("PASS gated restore",name);
  }

  for(const [width,mode,blockStorage,success] of [[320,"valid",false,true],[390,"denied",false,false],
      [430,"wrong-account-contract",false,false],[390,"valid",true,false]]) {
    const {ctx,page,requests}=await create({width,mode,blockStorage});
    await btn(page,"Recover with Google").waitFor();
    assert.equal(await page.getByRole("link",{name:"Privacy Policy",exact:true}).getAttribute("href"),"https://alphahusky.win/privacy");
    assert.equal(await page.getByRole("link",{name:"Terms",exact:true}).getAttribute("href"),"https://alphahusky.win/terms");
    assert.equal(pathCalls(requests,sdk).length,0);
    assert.equal(pathCalls(requests,auth).length,0);
    await btn(page,"Recover with Google").click();
    await btn(page,"Google fixture choice").waitFor();
    assert.deepEqual(pathCalls(requests,auth).map(x=>x.body),[{action:"restore"}]);
    assert.equal(pathCalls(requests,auth).some(x=>x.authorization),false);
    assert.equal(await page.evaluate(()=>qaIdentity.client),publicId);
    assert.equal(await page.evaluate(()=>qaIdentity.auto || qaIdentity.silent || !qaIdentity.nonceMatched),false);
    await btn(page,"Google fixture choice").click();
    if(success) {
      await page.waitForFunction(()=>window.AlphaBrowserGuestV1?.authMode()==="google");
      assert.equal(await page.evaluate(()=>window.__ahAlphaAccountSession.sessionToken),restoreReceipt.session_token);
      await page.reload({waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.AlphaBrowserGuestV1?.authMode()==="google");
    } else {
      await page.getByText("Google recovery could not restore an account.",{exact:false}).waitFor();
      assert.equal(await page.evaluate(()=>window.AlphaBrowserGuestV1.hasSession()),false);
      assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),storage),null);
    }
    const stored=await page.evaluate(k=>sessionStorage.getItem(k)||"",storage);
    assert(!stored.includes(marker)&&!stored.includes(nonce));
    assert.equal(pathCalls(requests,api+"/mobile/auth/start-new").length,0);
    await ctx.close();
    console.log("PASS restore",width,mode,blockStorage?"storage phase":"",success?"hydrates":"no account change");
  }

  {
    const {ctx,page,requests}=await create();
    await btn(page,"Recover with Google").click();
    await btn(page,"Google fixture choice").waitFor();
    await page.evaluate(()=>{ window.__ahAlphaAccountSession={sessionToken:"newer-browser-session"}; });
    await btn(page,"Google fixture choice").click();
    assert.equal(pathCalls(requests,auth).length,1,"stale restore can only fetch a challenge");
    assert.equal(await page.evaluate(()=>__ahAlphaAccountSession.sessionToken),"newer-browser-session");
    await ctx.close();
    console.log("PASS restore: another access session is never replaced by a pending provider callback");
  }

  {
    const {ctx,page,requests}=await create({restore:false,width:390});
    await page.waitForFunction(()=>window.FieldRecord?.openSelf && window.__ahLastProfilePayload?.nickname==="Fixture");
    await page.evaluate(()=>{
      window.Onboarding={getFirstSignal:()=>({state:"NOT_STARTED"}),isOpen:()=>false};
      window.FirstSessionSpine={view:()=>({active:true})};
    });
    await page.evaluate(()=>FieldRecord.openSelf());
    const field=page.getByRole("dialog",{name:"Field Record",exact:true});
    await field.waitFor();
    assert.equal(await btn(field,"Protect account").count(),0);
    assert.equal(pathCalls(requests,cap).length,0);
    await page.evaluate(()=>{
      PlayerProfile.close();
      Onboarding.getFirstSignal=()=>({state:"COMPLETED",completion:{completed:true}});
      FirstSessionSpine.view=()=>({active:false});
      return FieldRecord.openSelf();
    });
    await btn(field,"Protect account").waitFor();
    assert.equal(await field.getByRole("link",{name:"Privacy Policy",exact:true}).getAttribute("href"),"https://alphahusky.win/privacy");
    assert.equal(await field.getByRole("link",{name:"Terms",exact:true}).getAttribute("href"),"https://alphahusky.win/terms");
    assert.equal(pathCalls(requests,sdk).length,0);
    await btn(field,"Protect account").click();
    await btn(field,"Google fixture choice").waitFor();
    assert.deepEqual(pathCalls(requests,auth).map(x=>x.body),[{action:"enroll"}]);
    assert.equal(pathCalls(requests,auth)[0].authorization,"Bearer initial-browser-fixture");
    // Cancel a rendered challenge and attempt to deliver its stale callback.
    await btn(field,"Cancel").click();
    await page.evaluate(credential=>qaIdentity.callback({credential}),marker);
    assert.equal(pathCalls(requests,auth).length,1);
    await btn(field,"Protect account").click();
    await btn(field,"Google fixture choice").waitFor();
    await btn(field,"Google fixture choice").click();
    await field.getByText("Your account is protected with Google.").waitFor();
    assert.equal(pathCalls(requests,auth).at(-1).authorization,"Bearer initial-browser-fixture");
    assert.equal(await page.evaluate(()=>window.__ahAlphaAccountSession.sessionToken),"initial-browser-fixture");
    await btn(field,"Get recovery code").click();
    await btn(field,"Google fixture choice").click();
    await field.getByText("R".repeat(64),{exact:true}).waitFor();
    assert.equal(pathCalls(requests,auth).at(-1).body.action,"issue-backup");
    assert.equal(pathCalls(requests,auth).at(-1).authorization,"Bearer initial-browser-fixture");
    assert.equal(await page.evaluate(()=>Object.values(localStorage).concat(Object.values(sessionStorage)).some(x=>x.includes("R".repeat(64)))),false);
    await btn(field,"I saved my recovery code").click();
    assert.equal(await field.getByText("R".repeat(64),{exact:true}).count(),0);
    assert(!((await page.evaluate(k=>sessionStorage.getItem(k),storage)).includes(marker)));
    await page.evaluate(()=>PlayerProfile.open("654",{source:"remote_fixture"}));
    await field.getByText("Remote",{exact:true}).waitFor();
    assert.equal(await field.locator("[data-account-protection]").count(),0);
    await ctx.close();
    console.log("PASS enrollment: post-onboarding own record only, cancel rejects callback, same access session retained, remote privacy");
  }
} finally { await browser.close(); }
