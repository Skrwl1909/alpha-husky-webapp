"""Export real accepted synthetic gateway data; never reads production user stores."""
import hashlib
import json
import os
from pathlib import Path
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer
import test_campaign_preview_store as common
from test_campaign_preview_store import UID, NOW, SQUAD, api, f, c
from test_dead_air_authority import DeadAirFlow, PREFIX, TRACES, request_id
import tactical_campaign_dead_air_v1 as dead

PIN = 'cdb7c8224c19da6916a999218e819a633c395d403cb37a488b660359d217ace8'



class Export(DeadAirFlow, unittest.IsolatedAsyncioTestCase):
    setUp = common.StoreTests.setUp
    write = common.StoreTests.write

    async def test_export(self):
        self.c11_flags()
        self.enterContext(patch.dict(os.environ, {"CAMPAIGN_LADDER_P1": "0", "CAMPAIGN_REPLAY_REWARDS_P2": "0"}))
        self.assertEqual(dead.ENGINE_SHA256, PIN)
        self.assertEqual(hashlib.sha256(dead.ENGINE.read_bytes()).hexdigest(), PIN)
        self.enterContext(patch.object(f, '_now_ts', lambda now=None: NOW if now is None else int(now)))
        self.enterContext(patch.dict(sys.modules, {'webapp_dashboard': SimpleNamespace(
            _get_active_skin=lambda _: 'default', _skin_meta=lambda _: {'id':'default'})}))
        await self.full_cold()
        app = web.Application()
        api.register_tactical_foundation_routes(app)

        async def auth(request, body):
            return UID if request.headers.get('X-QA-Gateway') == 'synthetic' else None

        self.enterContext(patch.object(api, '_authenticated_uid', auth))
        client = await self.enterAsyncContext(TestClient(TestServer(app)))
        steps = []

        async def capture(label, action, body):
            request = {'campaignVersion': 2, **body}
            rsp = await client.post(PREFIX + action, json=request, headers={'X-QA-Gateway':'synthetic'})
            response = await rsp.json()
            self.assertEqual(rsp.status, 200, (label, response))
            self.assertIs(response.get('ok'), True)
            steps.append({'label': label, 'action':action, 'request':request,
                          'response':response, 'status':rsp.status})
            return response

        state = await capture('available', 'state', {})
        self.assertTrue(state['deadAir']['availableToStart'])
        plan = c.DIRECT if PLAN == 'direct' else c.STAGED
        view = await capture('deploy-'+PLAN, 'start', {
            'requestId':request_id('start','1'), 'expectedRevision': state['deadAir']['progressionRevision'],
            'squadIds': SQUAD, 'planId': plan, 'mode': c.CANONICAL})
        run_id = view['combat']['runId']
        await capture('reload-active', 'state', {'runId':run_id})
        commands = json.loads(TRACES.read_text())[PLAN]
        self.assertEqual(len(commands),42 if PLAN == 'direct' else 36)
        resume = None
        for i, command in enumerate(commands, start=1):
            view = await capture(f'action-{i:02d}-{command["type"]}', 'command', {
                'runId':run_id, 'expectedCombatRevision':view['combat']['revision'],
                'token':view['combat']['token'], 'command':command})
            self.assertEqual(view['combat']['revision'],i)
            if i == 15:
                await capture('reload-after-15', 'state', {'runId':run_id})
                resume = {'afterCommands': i, **steps.pop()}
                self.assertEqual(view['combat']['battle'],resume['response']['combat']['battle'])
        self.assertTrue(view['terminal'])
        self.assertEqual(view['combat']['battle']['outcome'],'victory')
        report = await capture('signed-report','settle', self.finish_body(view))
        self.assertEqual(report['deadAir']['canonicalReport']['reportStatus'],'SIGNED')
        final = await capture('reload-signed','state',{})
        self.assertEqual(report['deadAir']['canonicalReport'],final['deadAir']['canonicalReport'])
        self.assertEqual(report['deadAir']['canonicalReport']['carrierId'],'ally-02' if PLAN == 'direct' else 'ally-03')
        # Only synthetic run UUID and short-lived bearer capabilities are replaced.
        # Preserve all recognized scalar/object values, including stats, damage, UI
        # events, result, server revision, request order, and timings untouched.
        tokens = {view['response']['combat']['token']: ('qa-bearer-'+str(view['response']['combat']['revision'])).ljust(32,'_')
                  for view in steps if 'combat' in view['response']}
        substitutions = {**tokens,run_id:'campaign_c11_dead_' + ('0' if PLAN == 'direct' else '1') * 32}

        def clean(x):
            if isinstance(x,dict): return {k:clean(v) for k,v in x.items()}
            if isinstance(x,list): return [clean(i) for i in x]
            return substitutions.get(x,x) if isinstance(x,str) else x

        out = {'schemaVersion':1, 'source': {
            'name':'Pinned Dead Air worker and actual local aiohttp gateway, synthetic strict-store',
            'workerSha256':PIN,
            'gatewaySha256': hashlib.sha256(Path(api.__file__).read_bytes()).hexdigest(),
            'traceSha256':hashlib.sha256(TRACES.read_bytes()).hexdigest(),
            'simulation':False, 'planId':c.DIRECT, 'commandCount':len(commands),
            'squadIds':SQUAD, 'redaction':'synthetic run UUID and bearer tokens replaced consistently',
            'timeUnix':NOW}, 'steps':clean(steps), 'resume':clean(resume), 'cues':[], 'archetypes':[]}
        add_metadata(out)
        OUTPUT.write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')


def add_metadata(out):
    seen = {}
    previous = None
    for i, step in enumerate(out['steps']):
        combat = step['response'].get('combat')
        if not combat:
            continue
        for j, frame in enumerate(combat.get('frames',[])):
            battle = frame['battle']
            units = {u['id']: u for u in battle['units']}
            before = {u['id']:u for u in previous['units']} if previous else {}
            for u in units.values():
                if u['team'] == 'enemy':
                    seen.setdefault(u['id'], {
                        'id':u['id'], 'defId':u['defId'], 'archetype':u.get('archetype'),
                        'firstStepIndex':i, 'firstFrameIndex':j,
                    })
            kinds = {'damage':'hit','defeat':'defeat'}
            damage = [event for event in frame['events'] if event['type']=='damage']
            common = {'stepIndex':i, 'frameIndex':j, 'skillId':frame.get('skillId')}
            if previous and j == 0 and step['request'].get('command',{}).get('type') == 'skill':
                common['actorId'] = previous.get('activeId')
            for e in frame['events']:
                if e['type'] not in kinds: continue
                u = units.get(e['unitId'],{})
                cue = {**common, 'kind':kinds[e['type']], 'targetId':e['unitId'],
                       'targetDefId':u.get('defId'), 'targetArchetype':u.get('archetype'),
                       'hpBefore':before.get(e['unitId'],{}).get('hp'), 'hpAfter':u.get('hp')}
                if 'amount' in e: cue['amount']=e['amount']
                out['cues'].append(cue)
            if frame.get('interrupted'):
                out['cues'].append({**common, 'kind':'interrupt'})
            if len(damage)>1:
                out['cues'].append({**common, 'kind':'multi-hit', 'targetIds':[e['unitId'] for e in damage]})
            previous = battle
        previous = combat['battle']
    out['archetypes'] = list(seen.values())


if __name__ == '__main__':
    PLAN = sys.argv.pop()
    OUTPUT = Path(sys.argv.pop())
    unittest.main()
