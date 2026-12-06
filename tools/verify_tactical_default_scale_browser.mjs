/** Mobile regression for the RC2 Default/Lunar visual-only hotfix.
 * Run the isolated Dead Air transcript in COMBAT_QA_SERVE=1, COMBAT_QA_RC2=1
 * mode and pass its base URL in COMBAT_QA_URL. No live API calls. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const out = process.env.DEFAULT_SCALE_QA_OUT;
if (out) await mkdir(out,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined});
const close = (actual,expected,message) => assert(Math.abs(actual-expected)<.05,`${message}: ${actual} vs ${expected}`);
try {
 for (const width of [320,360,390,430]) {
  const page = await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});
  await page.goto((process.env.COMBAT_QA_URL || 'http://127.0.0.1:4184')+'/?variant=B&skin=default');
  await page.waitForFunction(()=>typeof window.QA?.begin==='function');
  await page.evaluate(()=>window.QA.begin());
  await page.locator('.t-token.alpha canvas[data-unit-skin="default"]').waitFor();
  const read = () => page.evaluate(() => {
   const token=document.querySelector('.t-token.alpha'),canvas=token.querySelector('.t-skinned-actor');
   const box=node=>{const {x,y,width,height}=node.getBoundingClientRect();return {x,y,width,height};};
   const art=box(canvas), css=getComputedStyle(canvas), real=window.QA.state().battle;
   const data=canvas.getContext('2d').getImageData(0,0,128,184).data;
   let top=184;
   for(let i=3;i<data.length;i+=4)if(data[i]>30){top=Math.floor((i-3)/4/128);break;}
   const marker=token.querySelector('.t-p2-active-marker');
   return {art,token:box(token),feet:{x:art.x+art.width/2,y:art.y+art.height*(180/184)},top,
    activeBottom:marker?box(marker).y+box(marker).height:null,
    pointerEvents:css.pointerEvents,board:box(document.querySelector('.t-field')),
    units:[...document.querySelectorAll('.t-token:not(.alpha)')].map(box),
    cells:[...document.querySelectorAll('.t-cell')].map(box),real};
  });
  const patched = await read();
  const baseline = await page.addStyleTag({content:`
   #tacticalOpsRoot .t-token .t-skinned-actor {--t-default-art-scale:1.38!important}
   #tacticalOpsRoot .t-battle .t-token>.t-p2-active-marker {bottom:138%!important}`});
  const original=await read();
  if(out&&width===390)await page.screenshot({path:resolve(out,'default-before.png')});
  await baseline.evaluate(node=>node.remove());
  if(out&&width===390)await page.screenshot({path:resolve(out,'default-after.png')});
  for(const key of ['token','board','units','cells','real'])assert.deepEqual(patched[key],original[key],key);
  for(const dim of ['width','height'])close(patched.art[dim]/original.art[dim],1.4,dim);
  close(patched.feet.x,original.feet.x,'foot x');
  close(patched.feet.y,original.feet.y,'foot y');
  assert.equal(patched.pointerEvents,'none');
  if(patched.activeBottom!=null)assert(patched.activeBottom<=patched.art.y+patched.art.height*patched.top/184,
   JSON.stringify({active:patched.activeBottom,art:patched.art,top:patched.top,token:patched.token}));
  // Compare visible pixels, accounting for each token's different board-row perspective.
  const heightRatio = await page.evaluate(async () => {
   const art=document.querySelector('.t-token.alpha canvas');
   const allies=[...document.querySelectorAll('.t-token.ally:not(.alpha):not(.pet-actor) img.body')];
   const visibleShare = canvas => {
    const {width,height}=canvas,{data}=canvas.getContext('2d').getImageData(0,0,width,height);
    let low=height,high=-1;
    for(let i=3;i<data.length;i+=4)if(data[i]>32){const y=Math.floor((i-3)/4/width);low=Math.min(low,y);high=Math.max(high,y);}
    return (high-low+1)/height;
   };
   const depth = el=>new DOMMatrix(getComputedStyle(el.closest('.t-token')).transform).a || 1;
   const allyHeights=await Promise.all(allies.map(async img=>{
    await img.decode();
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
    c.getContext('2d').drawImage(img,0,0);
    return img.getBoundingClientRect().height * visibleShare(c) / depth(img);
   }));
   if(allyHeights.length!==2)throw Error('Two humanoid companions required for comparison');
   return art.getBoundingClientRect().height * visibleShare(art) / depth(art) /
    (allyHeights.reduce((sum,v)=>sum+v,0)/allyHeights.length);
  });
  assert(heightRatio>=1.37&&heightRatio<=1.46,`player-to-humanoid-squad visible height: ${heightRatio}`);
  console.log(`  ${width}px: player visible height ${(100*heightRatio).toFixed(1)}% of squad mean at matched depth`);
  await page.evaluate(()=>window.QA.equipForQA('lunarhowl'));
  await page.locator('.t-token.alpha canvas[data-unit-skin="lunarhowl"]').waitFor();
  assert.deepEqual(await read(),patched,'Lunar Howl uses exactly the same fit as Default');
  const canvasChecks=await page.evaluate(async()=>{
   const from=document.querySelector('.t-token.alpha .t-skinned-actor');
   const board=document.querySelector('.t-field');
   const scene=document.createElement('div');scene.className='t-choreo-travel';
   const probe=from.cloneNode(false);probe.classList.add('t-choreo-actor');
   probe.style.cssText=`width:${from.offsetWidth}px;left:50%;top:50%;animation:none`;
   board.append(scene);scene.append(probe);
   const tx=el=>new DOMMatrix(getComputedStyle(el).transform);
   const box=el=>el.getBoundingClientRect();
   const near=(a,b)=>Math.abs(a-b)<.05;
   let cases=0;
   try {
    for(const facing of ['front','back','left','right']){
     const sheet=new Image();sheet.src='/images/tactical_ops/default_combat_v1/'+facing+'.webp';await sheet.decode();
     for(let frame=0;frame<20;frame++){
      const ctx=probe.getContext('2d');ctx.clearRect(0,0,128,184);
      ctx.drawImage(sheet,frame%5*128,Math.floor(frame/5)*184,128,184,0,0,128,184);
      if(!ctx.getImageData(0,0,128,184).data.some((a,i)=>i%4===3&&a>30))throw Error('blank authored frame');
      probe.dataset.facing=facing;
      for(const skin of ['default','lunarhowl']) {
       probe.dataset.unitSkin=skin;
       const fit=tx(probe), a=box(probe);
       probe.dataset.unitSkin='frostborn';
       const ref=tx(probe), b=box(probe);
       if(!near(fit.a,1.932)||!near(fit.d,1.932)||!near(ref.a,1)||!near(ref.d,1)||
         !near(a.x+a.width/2,b.x+b.width/2)||!near(a.y+.98*a.height,b.y+.98*b.height))
        throw Error('attack transform/anchor: '+skin+' '+facing+' '+frame);
       cases++;
      }
     }
    }
    return cases;
   }finally{scene.remove();}
  });
  assert.equal(canvasChecks,160);
  await page.close();
  console.log(`PASS ${width}px: Default/Lunar uniform +40% vs first phone-tested fit; unchanged feet, allies, board, controls and state; ${canvasChecks} attack-layer frame checks`);
 }
}finally{await browser.close();}
