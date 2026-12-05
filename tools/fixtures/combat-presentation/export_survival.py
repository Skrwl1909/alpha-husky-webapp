"""Capture a complete Field Squad Survival from the real isolated strict-store gateway.

Run using the existing RC2 campaign QA fixture and authoritative backend modules.
No production accounts, credentials or edits to the worker.
"""
import hashlib
import json
import os
from pathlib import Path
import unittest
from unittest.mock import patch

from test_op02_handoff import HandoffTests, req, START_RULE
from test_campaign_preview_store import SQUAD, f
import tactical_mission_authority as authority

MISSION = "field-squad-survival"
PIN = "5336ca505f26d1d21c9f8ca0e04f2dd45a12ea27b2d8493c33004181e3d8e258"


class Export(HandoffTests):
    async def test_export_motion(self):
        await self.open(False)
        self.assertEqual(hashlib.sha256(authority.SURVIVAL_ENGINE.read_bytes()).hexdigest(), PIN)
        self.enterContext(patch.object(f, "_now_ts", lambda value=None:
            f.field_rules.ROTATION_EPOCH + 88 * 86400 + 43200 if value is None else int(value)))
        before = (await self.post("state"))["data"]
        fields = dict(cycleId=before["fieldOps"]["board"]["cycleId"], approach="standard",
                      reportVersion=3, directiveTier="standard")
        params = dict(missionId=MISSION, squadIds=SQUAD, fieldOptions=fields,
                      recoverAuthorityVersion=1, rulesetVersion=START_RULE, missionRevision=2)
        launch = await self.post("mission/start", dict(requestId=req("motion_survival"),
                                                      expectedRevision=before["revision"], **params))
        run_id = launch["run"]["runId"]
        start = dict(requestId=req("motion_resume"), expectedRevision=launch["data"]["revision"], **params)
        resume = await self.post("mission/start", start)
        self.assertEqual(resume["run"]["runId"], run_id)
        self.assertFalse(resume["run"]["started"])
        initial = await self.post("recover/state", {"runId": run_id})
        view = initial["recover"]
        steps = []
        script = json.loads(Path(os.environ["MOTION_SURVIVAL_COMMANDS"]).read_text())
        for command in script:
            self.assertEqual(view["battle"]["outcome"], "ongoing")
            body = dict(runId=run_id, expectedRevision=view["revision"], token=view["token"], command=command)
            response = await self.post("recover/command", body)
            steps.append(dict(request=body, response=response))
            view = response["recover"]
        self.assertEqual(view["battle"]["outcome"], "victory")
        key = req("motion_settle")
        finish = dict(requestId=key, expectedRevision=launch["data"]["revision"],
                      runId=run_id, rulesetVersion=START_RULE)
        result = await self.post("mission/continue", finish)
        self.assertEqual(result["settlementReceipt"]["status"], "CONFIRMED")
        self.assertEqual(result["fieldResult"]["xpGranted"], 8)
        self.assertEqual(result["fieldResult"]["bonesGranted"], 16)
        after = self.economy()
        self.assertEqual((await self.post("mission/continue", finish))["settlementReceipt"],
                         result["settlementReceipt"])
        self.assertEqual(self.economy(), after)
        subs = {run_id: "field_motion_qa", key: "motion-settle-qa"}
        for item in [initial, *[x["response"] for x in steps]]:
            state = item["recover"]
            subs[state["token"]] = ("synthetic-" + str(state["revision"])).ljust(32, "_")

        def scrub(obj):
            if isinstance(obj, dict):
                return {k: scrub(v) for k, v in obj.items()}
            if isinstance(obj, list):
                return [scrub(x) for x in obj]
            return subs.get(obj, obj) if isinstance(obj, str) else obj

        output = dict(workerSha256=PIN, missionId=MISSION, initial=initial,
                      resume=resume, steps=steps, result=result)
        Path(os.environ["MOTION_SURVIVAL_OUT"]).write_text(json.dumps(scrub(output), separators=(",",":")) + "\n")
