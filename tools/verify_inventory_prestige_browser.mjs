/** Verify Inventory rarity styling on the real WebApp, with isolated fixture data. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const baseline=process.argv.includes('--baseline');
const base=process.env.INVENTORY_PRESTIGE_BASE||'9d475610a6d71eb7df33bc25807f2aced5b6fc6f';
if(baseline)assert.equal(execFileSync('git',['rev-parse',base+'^{tree}'],{encoding:'utf8'}).trim(),
  'fb52c6590a7ee760f08fcf8a7e150e425f277554','Use exact reviewed V1.1 tree');
const shots=process.env.INVENTORY_PRESTIGE_SHOTS;
const artDir=process.env.INVENTORY_PRESTIGE_ART_DIR;
const origin='https://app.alphahusky.win';
const cdn='https://res.cloudinary.com/dnjwvxinh/image/upload/equip/';
const asset='/assets/equip/rustfang_weapon.png';
const tiers=['common','uncommon','rare','epic','legendary','mythic'];
const exactItems=[
  {key:'eclipse_raider_helmet',name:'Eclipse Raider Helmet',slot:'helmet',type:'gear',level:6,rarity:'epic',
    checksum:'44eaafc224bb2d9b81bbd123056a9e103104f7ee7005c45cffdac28cc5209bf7'},
  {key:'astral_voidfang_helmet',name:'Astral Voidfang Helm',slot:'helmet',type:'gear',level:7,rarity:'mythic',
    checksum:'9084765701252a0c3198ae27c86e4ba23e5b1792782b7bbcfe44cfb09c7fd927'}
];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.woff2':'font/woff2'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const cached=new Map();
function file(path){
  if(cached.has(path))return cached.get(path);
  let bytes;
  if(baseline){
    try{bytes=execFileSync('git',['show',base+':'+path],{stdio:['ignore','pipe','ignore'],maxBuffer:32*1024*1024});}catch{}
  }else if(existsSync(path))bytes=readFileSync(path);
  cached.set(path,bytes);
  return bytes;
}
const art=new Map(artDir?exactItems.map(item=>{
  const name=item.key+'.png',raw=readFileSync(resolve(artDir,name));
  assert.equal(createHash('sha256').update(raw).digest('hex'),item.checksum,'Expected the verified original PNG from the existing game CDN');
  return [cdn+name,raw];
}):[]);

function fixture(kind){
  const slots=kind==='matrix'
    ? tiers.map(rarity=>({key:'prestige-'+rarity,name:'Rustfang Blade',slot:'weapon',type:'gear',level:1,rarity,stats:{strength:1},icon:asset}))
    : exactItems.map(({checksum,...item},i)=>({...item,icon:art.size?cdn+item.key+'.png':i===0?'/assets/equip/glitchborne_helmet.png':'/assets/equip/frostborn_helmet.png'}));
  return async route=>{
    const req=route.request(),u=new URL(req.url()),p=u.pathname;
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(art.has(req.url()))return route.fulfill({body:art.get(req.url()),contentType:'image/png'});
    if(p.startsWith('/webapp/')||p.startsWith('/mobile/')||p==='/api/character-image'){
      let v={ok:false,reason:'fixture_not_required'};
      if(p==='/mobile/auth/start-new')v={ok:true,session_token:'PRESTIGE_FIXTURE_TOKEN',expires_in:3600,guest_recovery_token:'PRESTIGE_FIXTURE_RECOVERY'};
      if(p==='/webapp/profile')v={ok:true,profile:{uid:'prestige-fixture',nickname:'Northfang',level:18,skin:null}};
      if(p==='/webapp/tutorial/state')v={ok:true,data:{first_signal:{eligible:false,state:'COMPLETED'}}};
      if(p==='/webapp/missions/state')v={ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'}}};
      if(p==='/webapp/inventory/state')v={ok:true,slots,equippedBySlot:{},bones:420,scrap:38,rune_dust:11};
      return route.fulfill({json:v,headers:cors});
    }
    if(u.origin!==origin)return route.abort();
    const path=decodeURIComponent(p.slice(1))||'index.html';
    if(!resolve(path).startsWith(resolve('.')+'/'))return route.fulfill({status:404});
    const bytes=file(path);
    return bytes?route.fulfill({body:bytes,contentType:mime[extname(path)]||'application/octet-stream'}):route.fulfill({status:404});
  };
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
if(shots)mkdirSync(shots,{recursive:true});
async function open(kind,width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  await context.route('**/*',fixture(kind));
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Play as Guest',exact:true}).click();
  await page.getByRole('button',{name:/I saved the code/}).click();
  await page.waitForFunction(()=>window.Inventory?.open&&window.__PROFILE__?.uid==='prestige-fixture');
  await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
  await page.evaluate(()=>window.Inventory.open());
  const cards=page.locator('#inventory-grid .inv-compact-tile');
  assert.equal(await cards.count(),kind==='matrix'?6:2);
  // All fixture cards fit in the first viewport; wait for decode AND paint.
  await page.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('#inventory-grid img')].map(img=>img.decode()));
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  });
  return {context,page,cards};
}
async function inspect(cards){
  return cards.evaluateAll(list=>list.map(el=>{
    const img=el.querySelector('img'),r=el.getBoundingClientRect(),ir=img.getBoundingClientRect();
    const style=getComputedStyle(el);
    const artStyle=getComputedStyle(img);
    return {
      rarity:el.dataset.gearRarity,key:el.dataset.invItemKey,caption:el.querySelector('.inv-rarity-caption')?.textContent?.trim(),
      x:r.left,y:r.top,w:r.width,h:r.height,artW:ir.width,artH:ir.height,
      naturalW:img.naturalWidth,naturalH:img.naturalHeight,src:img.currentSrc,
      animation:[style,artStyle,getComputedStyle(el,'::before'),getComputedStyle(el,'::after')].some(s=>s.animationName!=='none'),
      infinite:el.getAnimations({subtree:true}).some(a=>a.effect?.getTiming().iterations===Infinity),
      border:style.borderColor, background:style.backgroundImage, fit:artStyle.objectFit,
      crest:el.querySelector('.inv-prestige-crest')?.innerHTML||'',
      decorative:el.querySelector('.inv-prestige-crest')?.getAttribute('aria-hidden'),
      pseudo:['::before','::after'].map(p=>{const s=getComputedStyle(el,p);return [s.content,s.clipPath,s.backgroundImage];}),
    };
  }));
}
async function capture(page,filename){
  if(shots)await page.screenshot({path:shots+'/'+(baseline?'before':'after')+'-'+filename+'.png'});
}
try{
  const {context,page,cards}=await open('matrix',390,844);
  try{
    const entries=await inspect(cards);
    assert.deepEqual(entries.map(v=>v.rarity),tiers);
    assert(entries.every(x=>x.naturalW>0&&x.src.endsWith(asset)&&x.fit==='contain'));
    assert(entries.every(x=>!x.animation&&!x.infinite),'Inventory rarity ornament must be static');
    assert.equal(new Set(entries.map(x=>x.src)).size,1,'Visual tier comparison must use exactly the same art');
    for(const key of ['w','h','artW','artH'])assert(Math.max(...entries.map(x=>x[key]))-Math.min(...entries.map(x=>x[key]))<=1,key+' must not vary by rarity');
    if(!baseline){
      assert.equal(new Set(entries.map(x=>JSON.stringify([x.border,x.background,x.pseudo,x.crest]))).size,6,'Each tier has a visually different static frame');
      const decorated=entries.filter(x=>x.crest);
      assert(decorated.length>=3&&decorated.every(x=>x.decorative==='true'),'High rarity iconography is static and hidden from assistive tech');
      assert.equal(new Set(decorated.map(x=>x.crest)).size,decorated.length,'Tier iconography must differ visually');
    }
    await capture(page,'six-tiers');
    if(shots){
      await page.addStyleTag({content:'.inv-rarity-caption { visibility:hidden !important }'});
      await capture(page,'six-tiers-blind');
    }
    console.log((baseline?'BEFORE':'PASS')+' Inventory rarity comparison: six tiers, identical icon/crop/tile sizes, no animation.');
  }finally{await context.close();}

  for(const [w,h] of [[320,690],[360,780],[390,844],[430,932]]){
    const {context,page,cards}=await open('catalog',w,h);
    try{
      const entries=await inspect(cards);
      assert.deepEqual(entries.map(x=>x.key),exactItems.map(x=>x.key));
      assert(entries.every(x=>x.naturalW>0&&x.x>=0&&x.x+x.w<=w+.5&&!x.animation&&!x.infinite));
      assert(Math.abs(entries[0].w-entries[1].w)<=1&&Math.abs(entries[0].h-entries[1].h)<=1,'Catalog card dimensions differ by rarity');
      if(art.size){
        assert.deepEqual(entries.map(x=>[x.naturalW,x.naturalH]),[[913,960],[244,271]]);
        assert.deepEqual(entries.map(x=>x.src),exactItems.map(x=>cdn+x.key+'.png'));
        await capture(page,'catalog-'+w);
      }
      console.log(`${baseline?'BEFORE':'PASS'} Catalog ${w}px: ${art.size?'original Eclipse + Astral Voidfang illustrations loaded':'deterministic local layout fixture; exact CDN art smoke is opt-in'}.`);
    }finally{await context.close();}
  }
}finally{await browser.close();}
