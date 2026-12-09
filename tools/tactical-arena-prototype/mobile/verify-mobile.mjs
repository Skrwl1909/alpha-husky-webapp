import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer as viteServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startArenaHost } from './serve.mjs';

const cwd=fileURLToPath(new URL('../../../', import.meta.url));
const evidence=process.env.ARENA_EVIDENCE_DIR&&resolve(process.env.ARENA_EVIDENCE_DIR);
if(evidence)await mkdir(evidence,{recursive:true});
const host=await startArenaHost();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
const vite=await viteServer({root:cwd,configFile:false,server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'});
const engine=await vite.ssrLoadModule('/tools/tactical-arena-prototype/engine.ts');
const setup={playerBuild:'guard',enemyBuild:'control',playerRole:'feral',enemyRole:'mystic',objective:'relay',side:'east'};
const pageErrors=[], unexpected=[];
let observed=engine.createArena(setup), session, count=0, last;
try{
  const allowedHost=new URL(host.base).host;
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    ...(evidence&&process.env.ARENA_RECORD==='1'?{recordVideo:{dir:evidence,size:{width:390,height:844}}}:{}),
  });
  const page=await context.newPage();
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('request',r=>{if(new URL(r.url()).host!==allowedHost)unexpected.push(r.url());});
  assert.equal((await fetch(host.base+'/api/catalog')).status,403);
  const key={'x-arena-invite':host.invite,'Content-Type':'application/json'};
  assert.equal((await fetch(host.base+'/api/start',{method:'POST',headers:{...key,Origin:'https://foreign.invalid'},body:'{}'})).status,403);
  assert.equal((await fetch(host.base+'/api/start',{method:'POST',headers:key,body:JSON.stringify({...setup,units:[]})})).status,400);
  assert.equal((await fetch(host.base+'/tools/tactical-arena-prototype/engine.ts',{headers:key})).status,404);
  await page.goto(host.base+'/#invite='+host.invite);
  for(const [label,value] of [['Your build','guard'],['AI build','control'],['Your companion','feral'],['AI companion','mystic'],['Win condition','relay'],['Your starting side','east']])await page.getByLabel(label).selectOption(value);
  await page.locator('#setup article').first().locator('.lineup li').nth(2).waitFor();
  assert.match(await page.locator('#setup article').first().innerText(),/Shadow/i);
  assert.match(await page.locator('#setup article').last().innerText(),/Dampen/i);
  if(evidence)await page.screenshot({path:resolve(evidence,'arena-prepare.png')});
  const deployed=page.waitForResponse(r=>r.url().endsWith('/api/start'));
  if(evidence)await page.waitForTimeout(800);
  await page.getByRole('button',{name:'Deploy',exact:true}).tap();
  const s=await (await deployed).json();
  session=s.id;
  assert.deepEqual(s.battle,JSON.parse(JSON.stringify(observed.battle)));
  await page.locator('.board').waitFor();
  assert.equal(await page.locator('.tile[data-objective=true]').count(),6);
  assert.ok(await page.locator('.tile[data-legal=true]').count());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  if(evidence)await page.screenshot({path:resolve(evidence,'arena-deploy.png')});
  const url=host.base+'/api/match/'+session;
  const snapshot=await (await fetch(url,{headers:key})).json();
  for(const data of [{revision:-1,action:0},{revision:0,action:99999},{revision:0,action:0,unitId:'1:1'}]){
    const invalid=await fetch(url,{method:'POST',headers:key,body:JSON.stringify(data)});
    assert.ok([400,409].includes(invalid.status));
    assert.deepEqual(await (await fetch(url,{headers:key})).json(),snapshot);
  }
  while(!observed.result && count<120){
    const choices=engine.chooseTurn(observed);
    assert.ok(choices.length);
    for(const command of choices){
      const {legal}=engine.viewArena(observed);
      const index=legal.findIndex(({name,...candidate})=>JSON.stringify(candidate)===JSON.stringify(command));
      assert.notEqual(index,-1);
      const a=legal[index], promise=page.waitForResponse(r=>r.url()===url&&r.request().method()==='POST');
      if (a.type==='skip')await page.getByRole('button',{name:'End turn',exact:true}).tap();
      else {
        await page.getByRole('button',{name:a.type==='move'?'Move':a.name,exact:true}).tap();
        const targets=page.getByLabel('Legal target');
        await targets.selectOption(String(index));
        await page.getByRole('button',{name:a.type==='move'?'Move to tile':'Confirm action',exact:true}).tap();
      }
      const response=await promise;
      assert.equal(response.status(),200,await response.text());
      last=await response.json();
      observed=engine.stepArena(observed,command);
      assert.deepEqual(last.battle,JSON.parse(JSON.stringify(observed.battle)));
      assert.deepEqual(last.score,observed.score);
      count++;
      assert.equal(last.revision,count);
      if(count===4){
        const returned=page.waitForResponse(r=>r.url()===url&&r.request().method()==='GET');
        await page.reload();
        const resumed=await (await returned).json();
        assert.deepEqual(resumed,last);
        await page.getByText('QA match restored.',{exact:true}).waitFor();
        await page.locator('.board').waitFor();
      }
      if (evidence)await page.waitForTimeout(470);
      if (observed.result)break;
    }
  }
  assert.ok(observed.result, 'Complete duel should reach a terminal engine result');
  assert.deepEqual(last.result,observed.result);
  await page.getByText({victory:'Victory',defeat:'Defeat',draw:'Draw'}[observed.result.outcome],{exact:true}).waitFor();
  assert.equal(await page.locator('.timeline li').count(),8);
  if(evidence){
     await page.locator('#report').scrollIntoViewIfNeeded();
     await page.screenshot({path:resolve(evidence,'arena-result.png')});
     await page.waitForTimeout(1700);
  }
  await page.getByRole('button',{name:'Mirror starting side'}).tap();
  assert.equal(await page.getByLabel('Your starting side').inputValue(),'west');
  await context.close();
  assert.deepEqual(pageErrors,[]);
  assert.deepEqual(unexpected,[]);
  const result={viewport:[390,844],legalCommands:count,result:observed.result,score:observed.score,round:observed.battle.round,requestFailures:pageErrors,nonLocalRequests:unexpected};
  if(evidence)await writeFile(resolve(evidence,'arena-mobile-evidence.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await vite.close();
  await host.close();
}
