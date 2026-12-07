// Compiled host navigation only. Transport and Arena mount are fixtures; no battle is simulated here.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const bundle = await readFile(new URL('../js/tactical_ops.js', import.meta.url));
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/js/tactical_ops.js') {
    res.setHeader('Content-Type', 'application/javascript');
    return res.end(bundle);
  }
  if (url.pathname !== '/') { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', 'text/html');
  return res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <body>
    <script src="/js/tactical_ops.js"></script>
    <script>
      window.apiPost = async (path) => {
        if(path !== '/webapp/tactical-foundation/state') throw Error('Unexpected write ' + path);
        return {ok: true, data: {
          version: 1, revision: 0, foundationStage: 'completed', completed: true,
          operations: {'broken-signal': {status:'active',missions:{'broken-signal-breach':'available','broken-signal-recover':'locked','broken-signal-commander':'locked'}}},
          equippedPet: location.search !== '?empty' ?
            {id:'fixture-pet', name:'Fixture Raven', img:'https://example.invalid/fixture.webp'} : null
        }};
      };
      window.ensureArenaLoaded = async () => {
        if (window.failArena) throw Error('Script unavailable');
        window.Arena = {open({petId,tab,onReturn}) {
          window.forward = {petId, tab, warTableOpen: window.TacticalOps.getState().open};
          const b = document.createElement('button');
          b.textContent = 'Back to War Table';
          b.onclick = () => { b.remove(); onReturn(); };
          document.body.append(b);
        }};
      };
      window.TacticalOps.init({apiPost: window.apiPost});
      window.TacticalOps.open();
    </script>`);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_EXECUTABLE || undefined, args: ['--no-sandbox']});
  for (const width of [320,390,430]) {
    const page = await browser.newPage({viewport:{width,height:780},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
    await page.goto(url,{waitUntil:"domcontentloaded"});
    const card = page.getByRole('region',{name:'Equipped companion'});
    const action = card.getByRole('button',{name:'Review Arena passives'});
    await action.waitFor({timeout:4500}).catch(async error => { console.error(errors, await page.locator("body").innerText()); throw error; });
    assert.equal(await card.getByText('Fixture Raven').count(),1);
    assert.equal(await card.getByText(/Arena passives are for Pet Arena duels only/).count(),1);
    await page.evaluate(() => window.failArena = true);
    await action.tap();
    await card.getByRole('alert').waitFor();
    assert.equal(await page.evaluate(() => window.TacticalOps.getState().open),true,'failed optional loader may not close War Table');
    await page.evaluate(() => window.failArena = false);
    await action.tap();
    assert.deepEqual(await page.evaluate(() => window.forward), {petId:'fixture-pet',tab:'passives',warTableOpen:false});
    await page.getByRole('button',{name:'Back to War Table'}).tap();
    await action.waitFor({timeout:4500}).catch(async error => { console.error(errors, await page.locator("body").innerText()); throw error; });
    assert.equal(await card.evaluate(el=>el.scrollWidth <= el.clientWidth+1),true,'no card overflow');
    await page.goto(url+'/?empty',{waitUntil:"domcontentloaded"});
    await page.getByRole('navigation',{name:'Tactical command sections'}).waitFor();
    assert.equal(await page.getByRole('region',{name:'Equipped companion'}).count(),0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('PASS War Table to Pet Arena: frozen state unchanged; owned equipped ID forwarded, explicit return, missing pet and load error at 320/390/430.');
} finally {
  await browser?.close();
  server.close();
}
