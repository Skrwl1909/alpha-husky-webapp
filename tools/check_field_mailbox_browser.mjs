import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const files=['js/mailbox.js','js/arena.js','css/pet_arena.css'];
const logger=[];
const battle='a'.repeat(32);
const other='b'.repeat(32);
const own={species:'husky_alpha',name:'Husky Alpha',archetype:'feral',level:10,maxHp:40,stats:{}};
const rival={species:'icywolf',name:'Icy Wolf',archetype:'mystic',level:10,maxHp:30,stats:{}};
const winner={winner:'defender',reason:'ko',combatants:{attacker:rival,defender:own},
  steps:[{who:'enemy',dmg:30,playerHp:0,enemyHp:40,playerHpMax:30,enemyHpMax:40}]};
const source=Object.fromEntries(await Promise.all(files.map(async f=>[f,await readFile(f)])));
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=u.pathname;
  if(p==='/') {
    const old=u.searchParams.has('old');
    return res.setHeader('content-type','text/html').end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>.sheet-back{position:fixed;inset:0;background:#12232c;align-items:center;justify-content:center;color:white}.mailbox-sheet{background:#13202a}</style>
      <div class="ah-badge" data-badge="hub"></div><button id="open">Open Mailbox</button>
      <script src="/js/arena.js"></script><script src="/js/mailbox.js"></script>
      <script>const api=async (p, body)=>{let r=await fetch(p+(p.includes('?')?'&':'?')+${JSON.stringify(old?'old=1':'on=1')},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});let x=await r.json();if(!r.ok)throw Object.assign(Error(x.code),{status:r.status});return x};
        Arena.init({apiPost:api});window.ensureArenaLoaded=async()=>true;Mailbox.init({apiPost:api});
        document.getElementById('open').onclick=()=>Mailbox.open();</script>`);
  }
  if(source[p.slice(1)])return res.setHeader('content-type',p.endsWith('.css')?'text/css':'text/javascript').end(source[p.slice(1)]);
  if(!p.startsWith('/webapp/')){res.statusCode=404;return res.end();}
  let raw='';for await(const chunk of req)raw+=chunk;const b=JSON.parse(raw||'{}');logger.push([p,b]);
  const status=(u.searchParams.has('old')&&p.startsWith('/webapp/field-mailbox/'))?404:200;
  let dto;
  if(status===404)dto={ok:false,code:'FIELD_MAILBOX_OFF'};
  else if(p.endsWith('/mailbox/state'))dto={ok:true,data:{messages:[{id:'legacy',kind:'news',title:'Existing mailbox message'}]}};
  else if(p.endsWith('/field-mailbox/state'))dto={ok:true,canEnableTelegram:true,telegramEnabled:false,unread:2,before:null,reports:[
     {id:battle,created:1600000000,won:true,rankDelta:10,unread:true,reward:{petXp:25,shards:1}},{id:other,created:1600000000,won:false,rankDelta:-4,unread:true}]};
  else if(p.endsWith('/field-mailbox/read'))dto={ok:true,read:true};
  else if(p.endsWith('/field-mailbox/preferences'))dto={ok:true,telegramEnabled:b.enabled};
  else if(p.endsWith('/pet-arena/state'))dto={ok:true,pets:[{...own,id:'mine'}],passives:[],selectedPetId:'mine',equippedPetId:'mine',freeLeft:2,available:true,canQueue:true,rankingAvailable:true};
  else if(p.endsWith('/async/defense'))dto={ok:true,mode:'automatic',defense:own};
  else if(p.endsWith('/async/replay'))dto={ok:true,battle,unranked:false,role:'defense',result:winner};
  else dto={ok:false,code:'UNEXPECTED'};
  res.statusCode=status;res.setHeader('content-type','application/json').end(JSON.stringify(dto));
}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
  const old=await browser.newPage();
  await old.goto(origin+'/?old');await old.getByRole('button',{name:'Open Mailbox'}).click();
  await old.getByText('Existing mailbox message').waitFor();
  assert.equal(await old.getByText('Companion defense reports').count(),0);
  await old.close();
  const stale = await browser.newPage({viewport:{width:390,height:780}});
  await stale.goto(origin);
  await stale.evaluate(() => { window.Arena = {open:async()=>{throw Error("stale open must not be called")}}; });
  await stale.getByRole('button',{name:'Open Mailbox'}).click();
  await stale.getByRole('button',{name:'Watch defense replay'}).first().click();
  await stale.getByText('Reopen the Mini App to load defense replays. This report stays unread.').waitFor();
  assert(!logger.some(([p]) => p.endsWith('/field-mailbox/read') || p.endsWith('/async/replay')));
  await stale.close();
  console.log("FIELD_MIXED_CACHE_PASS stale Arena leaves the report unread");
  for(const width of [320,390,430]) {
    logger.length=0;
    const page=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await page.route('https://**/*',r=>r.abort());
    await page.goto(origin);
    await page.getByRole('button',{name:'Open Mailbox'}).click();
    await page.getByText('Companion defense reports').waitFor();
    await page.getByText('Received 25 Pet XP + 1 shard',{exact:false}).waitFor();
    await page.getByText('Existing mailbox message').waitFor();
    assert.equal(logger.filter(([p])=>p.endsWith('/read')||p.endsWith('/preferences')).length,0);
    await page.getByRole('button',{name:'Enable private Telegram reminders'}).click();
    await page.getByRole('button',{name:'Turn reminders off'}).click();
    await page.getByRole('button',{name:'Mark read'}).last().click();
    const acknowledged=page.waitForResponse(r=>r.url().includes('/field-mailbox/read')&&r.request().postDataJSON()?.battle===battle);
    await page.getByRole('button',{name:'Watch defense replay'}).first().click();
    await page.locator('.pa-arena-view').waitFor();
    assert.equal((await acknowledged).status(),200);
    const sent=logger.filter(([p])=>p.endsWith('/read')).map(([,b])=>b.battle);
    assert.deepEqual(sent,[other,battle]);
    assert.deepEqual(logger.filter(([p])=>p.endsWith('/async/replay')).map(([,b])=>b),[{battle}]);
    assert(!logger.some(([p])=>/\/queue$|(?:ranked-)?start$/.test(p)));
    console.log('FIELD_BROWSER_PASS',width,'mail + opt-in/off + exact replay + no new battle');
    await page.close();
  }
} finally {await browser.close();await new Promise(r=>server.close(r))}
