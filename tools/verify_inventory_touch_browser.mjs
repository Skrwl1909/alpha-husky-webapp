/** Inventory regression: the real WebApp with isolated fixture data and CDP touch input. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const baseline=process.argv.includes('--baseline');
const base='2756ed27c33581c3bb4b13c02f23f18a3f3640c4'; // merged PR #372
const shots=process.env.INVENTORY_TOUCH_SHOTS;
const frames=process.env.INVENTORY_TOUCH_FRAMES;
const onlyWidth=process.env.INVENTORY_TOUCH_WIDTH?Number(process.env.INVENTORY_TOUCH_WIDTH):null;
const origin='https://app.alphahusky.win';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.woff2':'font/woff2'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const cache=new Map();
function file(path){
  if(cache.has(path))return cache.get(path);
  let result;
  if(baseline){
    try{result=execFileSync('git',['show',base+':'+path],{stdio:['ignore','pipe','ignore'],maxBuffer:32*1024*1024});}catch{}
  }else if(existsSync(path))result=readFileSync(path);
  cache.set(path,result);
  return result;
}

const rust={key:'rustfang_fangs',name:'Rustfang Fangs',slot:'fangs',type:'gear',level:1,rarity:'common',stats:{strength:1},icon:'/assets/equip/rustfang_fangs.png'};
const rarities=['common','uncommon','rare','epic','legendary','mythic'];
const slots=['weapon','ring','helmet','armor','offhand','cloak'];
const gear=Array.from({length:41},(_,n)=>({key:'touch-fixture-'+n,name:'Archive '+['Blade','Ring','Helmet','Armor','Aegis','Cloak'][n%6]+' '+(n+1),slot:slots[n%6],type:'gear',level:1+n%6,rarity:rarities[n%6],stats:{strength:1+n},icon:'/assets/equip/rustfang_'+slots[n%6]+'.png'}));
const last=gear.at(-1);
const items=[{key:'xp_surge',name:'XP Surge',type:'consumable',icon:'/assets/items/xp_surge.png'},...gear.slice(0,14),rust,...gear.slice(14)];
const topChrome=72,bottomChrome=26;
const originalInsetChecks=async page=>page.evaluate(()=>{
  const root=document.querySelector('.inv-root'), app=document.querySelector('.app');
  const cb=(q)=>document.querySelector(q).getBoundingClientRect().toJSON();
  return {root:cb('.inv-root'),head:cb('.inv-header'),back:cb('#invBackBtn'),resources:cb('#stats-bar'),dev:cb('#ahDevFreshRoot .ah-devfresh-toggle'),shell:getComputedStyle(app).overflow,rootHeight:root.clientHeight,page:document.scrollingElement.scrollTop};
});

function fixture(){
  let equipped={},requests=0;
  async function route(r){
    const req=r.request(),u=new URL(req.url()),p=u.pathname;
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    if(p.startsWith('/webapp/')||p.startsWith('/mobile/')||p.startsWith('/dev/fresh/')||p==='/api/character-image'){
      let v={ok:false,reason:'fixture_not_required'};
      if(p==='/mobile/auth/start-new')v={ok:true,session_token:'FIXTURE_TOKEN',expires_in:3600,guest_recovery_token:'FIXTURE_RECOVERY'};
      if(p==='/webapp/profile')v={ok:true,profile:{uid:'inventory-touch-fixture',nickname:'Northfang',level:18,skin:null}};
      if(p==='/webapp/tutorial/state')v={ok:true,data:{first_signal:{eligible:false,state:'COMPLETED'}}};
      if(p==='/webapp/missions/state')v={ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'}}};
      if(p==='/dev/fresh/status')v={ok:true,eligible:true,active:false};
      if(p==='/webapp/inventory/state')v={ok:true,slots:items,equippedBySlot:equipped,bones:420,scrap:38,rune_dust:11};
      if(p==='/webapp/inventory/equip'){
        assert.equal(req.postDataJSON().key,rust.key);requests++;
        equipped={fangs:{...rust}};v={ok:true};
      }
      return r.fulfill({json:v,headers:cors});
    }
    if(u.origin!==origin)return r.abort();
    const path=decodeURIComponent(p.slice(1))||'index.html';
    if(!resolve(path).startsWith(resolve('.')+'/'))return r.fulfill({status:404});
    const bytes=file(path);
    return bytes?r.fulfill({body:bytes,contentType:mime[extname(path)]||'application/octet-stream'}):r.fulfill({status:404});
  }
  return {route,writes:()=>requests};
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
if(shots)mkdirSync(shots,{recursive:true});
if(frames)mkdirSync(frames,{recursive:true});
let seq=0;
async function evidence(page,width,label,record){
  if(shots&&label)await page.evaluate(async()=>{ // bounded, only visible assets for comparable evidence
    const edge=document.querySelector('.inv-scroll')?.getBoundingClientRect();
    const visible=[...document.querySelectorAll('#inventory-grid img')].filter(img=>{
      const r=img.getBoundingClientRect();
      return !img.hidden&&r.top<(edge?.bottom??innerHeight)&&r.bottom>(edge?.top??0);
    });
    await Promise.race([Promise.allSettled([document.fonts.ready,...visible.map(img=>img.decode())]),
      new Promise(done=>setTimeout(done,1300))]);
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  });
  if(shots&&label)await page.screenshot({path:`${shots}/${baseline?'before':'after'}-${width}-${label}.png`});
  if(record&&frames&&width===390)await page.screenshot({path:`${frames}/${baseline?'before':'after'}-${String(seq++).padStart(4,'0')}.png`});
}
const scrollState=page=>page.locator(baseline?'.inv-root':'.inv-scroll').evaluate(el=>({top:el.scrollTop,space:el.scrollHeight-el.clientHeight,page:document.scrollingElement.scrollTop,body:document.body.scrollTop,app:document.getElementById('app').scrollTop,root:document.querySelector('.inv-root').scrollTop}));
async function swipe(page,cdp,width,height,dir,record=false){
  const x=Math.round(width*.40), low=Math.round(height*.78), high=Math.round(height*.30);
  const start=dir==='down'?low:high, end=dir==='down'?high:low;
  const send=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y===undefined?[]:[{x,y,id:1}]});
  for(const [i,y] of [start,...Array.from({length:10},(_,i)=>Math.round(start+(end-start)*(i+1)/10))].entries()){
    if(frames&&record&&width===390)await page.evaluate(([x,y])=>window.invTouchMarker(x,y),[x,y]);
    await send(i===0?'touchStart':'touchMove',y);
    await page.waitForTimeout(20);
    if(i%2===0)await evidence(page,width,null,record);
  }
  await send('touchEnd');
  if(frames&&record&&width===390)await page.evaluate(()=>window.invTouchMarker());
  await page.waitForTimeout(record?170:250);
  // Let browser momentum settle before assessing reachability or sending a tap.
  let previous=null,stable=0;
  for(let i=0;i<18&&stable<3;i++){
    const value=(await scrollState(page)).top;
    stable=previous===value?stable+1:0;
    previous=value;
    await page.waitForTimeout(34);
  }
  await evidence(page,width,null,record);
}
async function clickExposed(page,cdp,selector){
  const pos=await page.locator(selector).evaluate(el=>{
    const r=el.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
    return {x,y,visible: el.contains(document.elementFromPoint(x,y))};
  });
  assert(pos.visible&&pos.y>=topChrome&&pos.y<=await page.evaluate(()=>innerHeight)-bottomChrome,JSON.stringify({selector,...pos}));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pos.x,y:pos.y,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function visibleLast(page){
  return page.locator(`[data-inv-item-key="${last.key}"]`).evaluate(el=>{
    const r=el.getBoundingClientRect(), y=(r.top+r.bottom)/2;
    return y>=72 && y<=innerHeight-26 && el.contains(document.elementFromPoint((r.left+r.right)/2,y));
  });
}
async function resetMotion(page){
  // Cue the capture only. No scroll emulation, DOM scrolling or JS scroll writes.
  await page.evaluate(()=>{
    const make=(text,style)=>{
      const el=document.createElement('div');el.textContent=text;
      el.style.cssText='position:fixed;pointer-events:none;z-index:2147483646;'+style;document.body.append(el);return el;
    };
    make('EMULATED TELEGRAM CHROME','inset:0 0 auto;height:72px;display:grid;place-items:center;background:#111d2ce6;color:#c5d8ea;font:600 11px system-ui;letter-spacing:.12em');
    make('','inset:auto 0 0;height:26px;background:#111d2ce6');
    const mark=make('','display:none;border:2px solid #f8e99c;width:24px;height:24px;border-radius:50%;background:#f8e99c55;translate:-50% -50%');
    window.invTouchMarker=(x,y)=>{mark.style.display=x===undefined?'none':'block';mark.style.left=x+'px';mark.style.top=y+'px';};
  });
}

try{
for(const [width,height] of (baseline?[[390,844]]:[[320,690],[360,780],[390,844],[430,932]])){
  if(onlyWidth&&onlyWidth!==width)continue;
  const f=fixture(),ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  try{
    await ctx.addInitScript(()=>{
      localStorage.setItem('ah.devFreshDock.v1','top');
      window.addEventListener('ah:dev-fresh-eligibility',()=>{window.inventoryFixtureDevReady=true;},{once:true});
      const tg={initData:'',isFullscreen:true,isExpanded:true,viewportHeight:innerHeight,viewportStableHeight:innerHeight,
        safeAreaInset:{top:30,bottom:26,left:4,right:4},contentSafeAreaInset:{top:42,bottom:0,left:0,right:0},
        ready(){},expand(){},close(){},showAlert(){},enableVerticalSwipes(){},disableVerticalSwipes(){},
        onEvent(){},offEvent(){},
        BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){}}};
      window.Telegram={WebApp:tg};
    });
    await ctx.route('**/*',f.route);
    const page=await ctx.newPage();page.setDefaultTimeout(12000);
    const cdp=await ctx.newCDPSession(page);
    const openInventory=async()=>{
      await page.waitForFunction(()=>window.Inventory?.open&&window.__PROFILE__?.uid==='inventory-touch-fixture');
      await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
      await page.waitForFunction(()=>window.inventoryFixtureDevReady===true);
      await page.evaluate(()=>{
        // A Browser Guest cannot own Dev Fresh on production. Use the real Dev
        // Fresh module with an isolated owner-shaped response to exercise its layout.
        window.applyTelegramSafeArea();
        for(const [prefix, insets] of [['--tg-safe-area-inset-',Telegram.WebApp.safeAreaInset],['--tg-content-safe-area-inset-',Telegram.WebApp.contentSafeAreaInset]]){
          for(const [side,value] of Object.entries(insets)) document.documentElement.style.setProperty(prefix+side,value+'px');
        }
        DevFresh.init({apiPost:async path=>({ok:path==='/dev/fresh/status',eligible:true,active:false})});
        return window.Inventory.open();
      });
      await page.evaluate(()=>DevFresh.refresh());
    };
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Play as Guest',exact:true}).click();
    await page.getByRole('button',{name:/I saved the code/}).click();
    await openInventory();
    await page.locator('#inventory-grid [data-inv-item-key]').last().waitFor({state:'attached'});
    await page.locator('#ahDevFreshRoot[data-show="1"] .ah-devfresh-toggle').waitFor();
    await page.waitForFunction(()=>[...document.querySelectorAll('#inventory-grid img')].some(x=>x.naturalWidth>0));
    if((shots||frames)&&width===390)await resetMotion(page);
    const initial=await originalInsetChecks(page);
    await evidence(page,width,'inventory-top',true);
    await swipe(page,cdp,width,height,'down',true);
    const moved=await scrollState(page);
    if(baseline){
      assert.equal(moved.top,0,'Before fix CDP swipes did not scroll Inventory');
      assert.equal(await visibleLast(page),false,'Before fix last item is inaccessible');
      console.log(`BEFORE ${width}: ${JSON.stringify({initial,moved})}`);
      await evidence(page,width,'after-swipe',true);
      continue;
    }
    assert.equal(initial.shell,'hidden','Global clipping remains unchanged');
    assert(initial.head.top>=topChrome&&initial.back.top>=topChrome&&initial.resources.top>=topChrome,`Telegram chrome ${width}: ${JSON.stringify(initial)}`);
    assert(initial.resources.top>=initial.head.bottom,`Resources overlap heading at ${width}`);
    assert(initial.dev.bottom<=initial.head.top || initial.dev.top>=initial.resources.bottom || initial.dev.left>=initial.head.right || initial.dev.right<=initial.head.left,`Expanded game content must not collide with Dev Fresh: ${JSON.stringify(initial)}`);
    assert(moved.top>130&&moved.page===0&&moved.body===0&&moved.app===0&&moved.root===0,`Single scroll owner ${width}: ${JSON.stringify(moved)}`);
    for(let n=0;n<16&&!(await visibleLast(page));n++)await swipe(page,cdp,width,height,'down',width===390&&n<5);
    assert(await visibleLast(page),`Can reach and hit last item via genuine touches at ${width}`);
    const reached=await scrollState(page);
    await evidence(page,width,'last-item',true);
    await clickExposed(page,cdp,`[data-inv-item-key="${last.key}"]`);
    await page.locator('#invItemBack').waitFor({state:'visible'});
    await page.locator('#invItemBack [aria-label="Close item details"]').tap();
    await page.locator('#invItemBack').waitFor({state:'hidden'});
    assert(Math.abs((await scrollState(page)).top-reached.top)<4,'Closing item inspection preserves scroll position');
    for(let n=0;n<16&&(await scrollState(page)).top>5;n++)await swipe(page,cdp,width,height,'up');
    assert((await scrollState(page)).top<=5,'Reverse gestures return to the top');
    await clickExposed(page,cdp,'.inv-tabs [data-type="gear"]');
    assert.equal(await page.locator('#inventory-grid [data-inv-item-key]').count(),gear.length+1);
    await swipe(page,cdp,width,height,'down');
    assert((await scrollState(page)).top>130,'Still scrolls after filter change');
    const rustTile='[data-inv-item-key="'+rust.key+'"]';
    for(let n=0;n<7;n++){
      const box=await page.locator(rustTile).boundingBox(),center=box.y+box.height/2;
      if(center>=topChrome+85&&center<=height-90)break;
      await swipe(page,cdp,width,height,center>height-90?'down':'up');
    }
    const atEquip=await scrollState(page);
    assert(atEquip.top>130,'Equip route starts from a scrolled position');
    await clickExposed(page,cdp,rustTile);
    await page.waitForFunction(key=>Inventory.selectedItemKey===key,rust.key,{timeout:3000});
    await page.locator('#invItemBack').getByRole('button',{name:/^equip$/i}).tap();
    await page.locator('#invItemBack').waitFor({state:'hidden'});
    await page.waitForFunction(()=>window.Inventory?.equippedBySlot?.fangs?.key==='rustfang_fangs');
    assert.equal(f.writes(),1);
    assert(Math.abs((await scrollState(page)).top-atEquip.top)<4,'Equip refresh preserves scroll position');
    await swipe(page,cdp,width,height,'down');
    assert((await scrollState(page)).top>130,'Still scrolls after equip');
    for(let n=0;n<16&&(await scrollState(page)).top>5;n++)await swipe(page,cdp,width,height,'up');
    await clickExposed(page,cdp,'#invBackBtn');
    await page.locator('.inv-root').waitFor({state:'detached'});
    await openInventory();
    await page.locator('#inventory-grid [data-inv-item-key]').first().waitFor();
    await swipe(page,cdp,width,height,'down');
    assert((await scrollState(page)).top>130,'Still scrolls after full Inventory reopen');
    if(width===390){
      assert.equal(await page.locator('#stats-bar .inv-resource svg').count(),3,'Existing resource symbols displayed');
      await clickExposed(page,cdp,'#ahDevFreshRoot .ah-devfresh-toggle');
      await page.locator('#ahDevFreshControls').waitFor({state:'visible'});
      const buttons=page.locator('#ahDevFreshControls .ah-devfresh-actions button');
      assert.equal(await buttons.count(),3,'Developer On/Reset/Off preserved');
      const panel=await page.locator('#ahDevFreshControls').boundingBox();
      const scroller=await page.locator('.inv-scroll').boundingBox();
      assert(panel.y+panel.height<=scroller.y,'Expanded top Dev Fresh leaves a dedicated band');
      await clickExposed(page,cdp,'#ahDevFreshControls button[data-kind="dock"]');
      await page.locator('#ahDevFreshRoot[data-dock="bottom"]').waitFor();
      const bottomToggle=await page.locator('#ahDevFreshRoot .ah-devfresh-toggle').boundingBox();
      const bottomScroll=await page.locator('.inv-scroll').boundingBox();
      assert(bottomScroll.y+bottomScroll.height<=bottomToggle.y,'Bottom dock no longer covers the scrolling inventory');
    }
    console.log(`PASS Inventory ${width}×${height}: native CDP swipes moved scrollTop ${moved.top}, last reachable at ${reached.top}/${reached.space}, chrome/Back/Dev Fresh, inspection/filter/equip/reopen.`);
  }finally{await ctx.close();}
}
}finally{await browser.close();}
