/** Real Brief and store against a local, canonical-shaped progression response. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const entry = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { TacticalApp } from '/tactical-ops-src/ui/App.tsx';
import { useBattleStore as store } from '/tactical-ops-src/store/battleStore.ts';
import { loadFoundationProgression } from '/tactical-ops-src/host/foundationProgression.ts';
import { TACTICAL_CSS } from '/tactical-ops-src/styles.ts';
import { stepCampaign } from '/tactical-ops-src/combat/campaignAuthority.ts';

const style = document.createElement('style');
style.textContent = TACTICAL_CSS;
document.head.append(style);

const missionId = 'dead-relay-hold';
const squadIds = ['alpha', 'ally-02', 'pet:qa-pet'];
let canonical = {
  version: 1, revision: 10, completed: true, foundationStage: 'completed',
  operationAuthority:{version:1,missionIds:[missionId]}, vnextStartAvailable:true,
  operations: {
    'broken-signal': { status: 'cleared', missions: {} },
    'dead-relay': { status: 'active', missions: { [missionId]: 'available' } },
  },
  equippedPet: { id: 'qa-pet', name: 'QA Pet', img: 'https://example.test/pet.png' },
  kodaSidegrade: 'A', shadowSidegrade: 'A',
};
const stats={strength:0,agility:0,defense:0,vitality:0,intelligence:0,luck:0};
let worker, run;
window.calls = [];
window.apiPost = async (path, body) => {
  const action = path.split('/tactical-foundation/')[1];
  window.calls.push({ action, body });
  if (action === 'koda-sidegrade' || action === 'shadow-sidegrade') {
    await new Promise(resolve => { window.finishSave = resolve; });
    const key = action === 'koda-sidegrade' ? 'kodaSidegrade' : 'shadowSidegrade';
    canonical = { ...canonical, [key]: body[key], revision: canonical.revision + 1 };
  }
  if (action === 'mission/start') {
    const runId='campaign_verified_v1_dead_relay_hold_'+'1'.repeat(32);
    const pet=canonical.equippedPet;
    run={runId,missionId,squadIds,started:true,packMastery:{},kodaSidegrade:canonical.kodaSidegrade,shadowSidegrade:canonical.shadowSidegrade,
      campaignContext:{version:1,courierTraceAcquired:false},
      rulesContract:{source:'BACKEND_SNAPSHOT',rulesetVersion:'tactical-intent-vnext.0',missionId,missionRevision:1,combatProfileVersion:3,masterySnapshotVersion:1,rewardPolicyVersion:1},
      combatProfileV2:{version:2,mode:'inputs-only',alpha:{level:1,base:stats,gear:stats},pet:{...pet,level:1,effective:stats}},
      combatProfileV3:{version:3,mode:'battle-v1',alpha:{hp:120,atk:28,def:12,spd:14},pet:{...pet,hp:78,atk:18,def:6,spd:13}},
      authority:{version:1,runId,missionId,transport:'recover',objectiveType:'HOLD',rewardMode:'base'}};
    worker=stepCampaign(run);
    canonical={...canonical,revision:canonical.revision+1,operations:{...canonical.operations,'dead-relay':{...canonical.operations['dead-relay'],activeMissionRun:run}}};
    return {ok:true,data:canonical,run};
  }
  if(action==='recover/state'){
    return {ok:true,recover:{runId:run.runId,revision:0,token:'qa-token',battle:worker.battle,threats:worker.cycle.pending.map(t=>t.plan)}};
  }
  return { ok: true, data: canonical };
};
window.fixture = { store, async reload() {
  store.setState({ progression: await loadFoundationProgression() });
}};
store.setState({
  progression: canonical, screen: 'brief', foundationCompleted: true, onboardingEnabled: true,
  progressionStatus: 'ready', selectedMissionId: missionId, selectedSquadIds: squadIds,
});
createRoot(document.getElementById('mount')).render(React.createElement(TacticalApp));
`;

const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', 'lucide-react', 'zustand'] },
  plugins: [{
    name: 'loadout-test-fixture',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url !== '/loadout-test') return next();
        response.setHeader('Content-Type', 'text/html');
        response.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@loadout-test"></script>');
      });
    },
    resolveId: id => id === '/@loadout-test' ? '\0loadout-test' : undefined,
    load: id => id === '\0loadout-test' ? entry : undefined,
  }],
});
await server.listen();

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox'],
});
try {
  for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/loadout-test`);
    const tabs = page.getByLabel('Mission preparation sections');
    const openLoadout = () => tabs.getByRole('button', { name: /LOADOUT/ }).tap();
    const openSquad = () => tabs.getByRole('button', { name: /SQUAD/ }).tap();
    // The first post-Foundation Field Op, with no sidegrades or Atlas points.
    const draft = await page.evaluate(() => {
      const { store } = window.fixture;
      const state = store.getState();
      const saved = { selectedMissionId: state.selectedMissionId, selectedSquadIds: state.selectedSquadIds, progression: state.progression };
      store.setState({ selectedMissionId: 'field-relay-recovery', selectedSquadIds: ['alpha','ally-02','ally-03'],
        progression: { ...state.progression, kodaSidegrade: undefined, shadowSidegrade: undefined } });
      return saved;
    });
    await openSquad();
    const squad = page.getByRole('region', { name: 'Squad', exact: true });
    const cnc = squad.getByRole('button', {name: /CNC/});
    const shadow = squad.getByRole('button', {name: /SHADOW/});
    const pet = squad.getByRole('button', {name: /QA Pet/});
    assert(await squad.getByText(/Reach the relay sooner/).isVisible());
    assert.match(await cnc.innerText(), /Weakens attacks · 3 cells/i);
    assert.match(await shadow.innerText(), /Heals an ally · 3 cells/i);
    assert.match(await pet.innerText(), /Moves 4 cells/i);
    assert(await pet.isDisabled(), "The existing squad cap remains in force");
    await shadow.tap();
    assert(await pet.isEnabled());
    await pet.tap();
    assert.equal(await pet.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await page.evaluate(() => window.calls), [], "Comparison and draft change do not write to the server");
    assert(await squad.evaluate(element => element.scrollWidth <= element.clientWidth + 1 &&
      [...element.querySelectorAll('.t-deploy-squad-picker button')].every(button => button.offsetHeight >= 44 && button.scrollWidth <= button.clientWidth + 1)));
    await page.evaluate(saved => window.fixture.store.setState(saved), draft);
    await squad.getByText(/Protect your holder/).waitFor();
    assert.match(await shadow.innerText(), /Heals nearby allies · radius 1/i);
    if (width === 390) {
      await page.evaluate(() => {
        const { store } = window.fixture;
        const p = store.getState().progression;
        store.setState({ progression: { ...p, equippedPet: null } });
      });
      assert(await squad.getByRole('button', {name: /NO VALID PET EQUIPPED/}).isDisabled());
      await page.evaluate(saved => window.fixture.store.setState(saved), draft);
    }

    await openLoadout();

    const panel = page.getByLabel('Deployed squad and abilities');
    const picker = page.getByLabel('Select unit abilities');
    const deploy = page.getByRole('button', { name: 'DEPLOY SQUAD', exact: true });
    const slots = panel.locator('[data-slot]');
    const slot = id => panel.locator(`[data-slot="${id}"]`);
    const details = page.locator('.t-codex-reference');
    assert.equal(await picker.getByRole('button').count(), 3);
    assert.equal(await picker.getByRole('button', { name: 'ALPHA' }).getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await slots.locator('strong').allTextContents(), ['STRIKE', 'REND', 'HOWL']);
    assert.match(await slot('A1').innerText(), /Cooldown 0\s+Range 1/);
    assert.equal(await panel.getByRole('button', { name: /Vanguard|Disruptor/ }).count(), 0);
    assert.equal(await details.getAttribute('open'), null);
    assert.equal(await page.getByText('Signal Codex', { exact: true }).isVisible(), false);
    const deployRect = await deploy.boundingBox();
    assert(deployRect.height >= 44 && deployRect.y + deployRect.height <= height, `Deploy fits on first loadout view: ${JSON.stringify(deployRect)}`);

    await picker.getByRole('button', { name: /CNC/ }).tap();
    const variants = page.getByLabel('CNC variants');
    const vanguard = variants.getByRole('button', { name: /Vanguard/ });
    const disruptor = variants.getByRole('button', { name: /Disruptor/ });
    assert.equal(await vanguard.getAttribute('aria-pressed'), 'true');
    assert.match(await slot('A2').innerText(), /LUNGE\s+Cooldown 3\s+Range 1/);
    await disruptor.tap();
    await page.waitForFunction(() => window.finishSave);
    assert(await deploy.isDisabled());
    assert(await vanguard.isDisabled());
    assert.equal(await vanguard.getAttribute('aria-pressed'), 'true', 'waits for canonical save');
    await page.evaluate(() => window.finishSave());
    await variants.getByText('Saved · Disruptor').waitFor();
    assert.equal(await disruptor.getAttribute('aria-pressed'), 'true');
    assert.match(await slot('A3').innerText(), /PRESSURE\s+Cooldown 3\s+Range 1–3/);
    assert.equal(await slot('A3').locator('img').count(), 1);
    const save = await page.evaluate(() => window.calls[0]);
    assert.equal(save.action, 'koda-sidegrade');
    assert.equal(save.body.expectedRevision, 10);
    assert.equal(save.body.kodaSidegrade, 'B');
    await tabs.getByRole('button', { name: /SQUAD/ }).tap();
    await page.evaluate(() => window.fixture.reload());
    await openLoadout();
    assert.equal(await disruptor.getAttribute('aria-pressed'), 'true', 'saved choice survives re-entry and canonical read');

    await picker.getByRole('button', { name: 'PET' }).tap();
    assert.deepEqual(await slots.locator('strong').allTextContents(), ['BITE', 'HAMSTRING', 'Unavailable']);
    assert.equal(await variants.count(), 0);
    assert.equal(await panel.locator('.t-loadout-readiness').innerText(), 'Can slow enemies · No ally protection.');
    const fits = await panel.evaluate(element => element.scrollWidth <= element.clientWidth + 1 &&
      [...element.querySelectorAll('button')].every(button => button.offsetHeight >= 44 && button.scrollWidth <= button.clientWidth + 1));
    assert(fits, `${width}px loadout overflow or short touch target`);

    await details.locator('summary').tap();
    assert(await page.getByText('Signal Codex', { exact: true }).isVisible());
    assert(await page.getByLabel('Tactical counter options').isVisible());
    await details.locator('summary').tap();

    if (width === 390) {
      await page.evaluate(() => {
        const { store } = window.fixture;
        const original = store.getState();
        const originalProgression = original.progression;
        const ops = originalProgression.operations;
        store.setState({
          selectedSquadIds: ['alpha', 'ally-02', 'ally-03'],
          progression: { ...originalProgression, operations: { ...ops, 'broken-signal': { status: 'active', missions: {} } } },
        });
        window.restore = () => store.setState(original);
      });
      await picker.getByRole('button', { name: 'SHADOW' }).tap();
      assert(await page.getByText('Variants unlock after Broken Signal.').isVisible());
      assert.match(await slot('A2').innerText(), /MEND\s+Cooldown 2\s+Radius 1/);
      await page.evaluate(() => window.fixture.store.setState({ selectedMissionId: 'field-isolated-hold' }));
      await page.getByRole('heading', { name: 'ISOLATED HOLD' }).waitFor();
      assert.match(await slot('A2').innerText(), /MEND\s+Cooldown 3\s+Radius 1/);
      await page.evaluate(() => window.fixture.store.setState({ selectedMissionId: 'dead-relay-hold' }));
      assert.match(await panel.locator('.t-loadout-readiness').innerText(), /protect allies/);
      await page.evaluate(() => {
        const { store } = window.fixture;
        const s = store.getState();
        const p = s.progression;
        const op = p.operations['dead-relay'];
        store.setState({ progression: { ...p, operations: { ...p.operations, 'dead-relay': {
          ...op, activeMissionRun: { runId: 'legacy-run', missionId: s.selectedMissionId, squadIds: s.selectedSquadIds },
        } } } });
      });
      await page.getByText('Variants locked for this run.').waitFor();
      await openSquad();
      assert.equal(await squad.getByText(/Protect your holder/).count(), 0, 'No draft comparison on a saved run');
      await openLoadout();
      assert.equal(await panel.getByRole('button', { name: /Warden/ }).count(), 0);
      await page.evaluate(() => window.fixture.reload());
      const warden = page.getByRole('button', { name: /Warden/ });
      assert(await warden.isEnabled());
      await page.evaluate(() => { window.finishSave = null; });
      await warden.tap();
      await page.waitForFunction(() => window.finishSave);
      await page.evaluate(() => window.finishSave());
      await page.getByText('Saved · Warden').waitFor();
      assert.equal(await warden.getAttribute('aria-pressed'), 'true');
      const shadowSave = await page.evaluate(() => window.calls.at(-1));
      assert.equal(shadowSave.action, 'shadow-sidegrade');
      assert.equal(shadowSave.body.shadowSidegrade, 'B');
      await page.evaluate(() => window.restore());
    }

    await deploy.tap();
    await page.waitForFunction(() => window.fixture.store.getState().screen === 'battle');
    const start = await page.evaluate(() => window.calls.findLast(call => call.action==='mission/start'));
    assert.equal(start.action, 'mission/start');
    assert.equal(start.body.missionId, 'dead-relay-hold');
    assert.equal(start.body.recoverAuthorityVersion,1);
    assert(await page.evaluate(() => window.calls.some(call => call.action==='recover/state')));
    assert.deepEqual(start.body.squadIds, ['alpha', 'ally-02', 'pet:qa-pet']);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS Loadout ${width}px · ownership, slots, persistence, disclosure, Deploy`);
  }
} finally {
  await browser.close();
  await server.close();
}
