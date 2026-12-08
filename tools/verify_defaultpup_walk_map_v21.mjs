/** Read-only QA: run the existing WorldExplorationPath view on the actual route geometry.
 * No app writes, API, test network, persisted profiles or alternate route behavior.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=fileURLToPath(new URL('..',import.meta.url));
const output=path.resolve(process.argv[2]||'/tmp/pet-v21-map');
const pngAsset=path.join(root,'images/pet_motion/v2/defaultpup-master-1.webp');
const mapAsset=path.join(root,'images/map/base/map.2.0.webp');
const [art,bg]=await Promise.all([readFile(pngAsset),readFile(mapAsset)]);
const browser=await chromium.launch({args:['--no-sandbox'],executablePath:process.env.CHROMIUM_PATH||undefined});
try {
  await mkdir(output,{recursive:true});
  const totals=[];
  for (const width of [320,360,390,430]) {
    const height=Math.round(width*1800/3200);
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>
    *{box-sizing:border-box}html,body{margin:0;background:#101d29}#world{position:relative;width:${width}px;height:${height}px}
    #world img.bg{position:absolute;inset:0;width:100%;height:100%}
    </style><div id="world"><img class="bg" alt="" src="data:image/webp;base64,${bg.toString('base64')}"></div>`);
    await page.locator('img.bg').evaluate(el=>el.decode());
    if(width===390) await page.screenshot({path:path.join(output,'map-underlay.png')});
    await page.addScriptTag({path:path.join(root,'js/world_exploration_path.js')});
    const records=await page.evaluate(async photo=>{
      const desc=(phase)=>({id:'relay_fringe_01',pathOfProof:{configured:true,enabled:true,pathId:'qa-route-fixture',
         phase,selectedScout:{petKey:'defaultpup',petId:'qa',name:'Default Pup',imageUrl:photo},
         config:{origin:{x:1725,y:1175},checkpoints:[{x:1870,y:1020},{x:1990,y:1125}],destination:{x:2080,y:1100}}}});
      const opts={host:document.querySelector('#world'),projection:{worldBounds:{width:3200,height:1800}}};
      WorldExplorationPath.renderRoute({...opts,sector:desc('TRACE_CHOICE')});
      const a=WorldExplorationPath.renderRoute({...opts,previousSector:desc('TRACE_CHOICE'),sector:desc('ENCOUNTER_READY')});
      const marker=a.querySelector('.world-proof-scout-token'), data=[];
      const start=performance.now();
      while (performance.now()-start<950) {
        await new Promise(requestAnimationFrame);
        const r=marker.getBoundingClientRect();
        data.push({t:performance.now()-start,x:r.x,y:r.y,w:r.width,h:r.height});
      }
      return data;
    },'data:image/webp;base64,'+art.toString('base64'));
    const first=records[0],last=records.at(-1);
    const strideScreen=36*44/192;
    const traveled=Math.hypot(last.x-first.x,last.y-first.y);
    let peak=0;
    for (let i=2;i<records.length;i++){
      const a=records[i-2],b=records[i];
      if(b.t>a.t)peak=Math.max(peak,1000*Math.hypot(a.x-b.x,a.y-b.y)/(b.t-a.t));
    }
    assert.equal(Math.round(last.w),46);
    assert.ok(traveled>12);
    const metrics={width,traveledPx:+traveled.toFixed(2),avgHz:+(traveled/.82/strideScreen).toFixed(2),
      peakHz:+(peak/strideScreen).toFixed(2),trace:records};
    totals.push(metrics);
    if(width===390)await page.screenshot({path:path.join(output,'current-world-route-390.png')});
    await page.close();
  }
  await writeFile(path.join(output,'world-route.json'),JSON.stringify(totals,null,2)+'\n');
  console.log(totals.map(({trace,...m})=>m));
} finally {
  await browser.close();
}
