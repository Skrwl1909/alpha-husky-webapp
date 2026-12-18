"""Emit actual local Pet Arena HTTP DTOs for frontend contract QA; never production.

Run from the reviewed backend source with its test dependencies available.
PLAYER_IDENTITY_REFERENCE and PLAYER_IDENTITY_PAIR_QA are the same pinned source
lookup variables needed by the existing backend identity test.
"""
import argparse
import json
from pathlib import Path
import os
import sys
import unittest

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("--legacy", action="store_true", help="Use exact backend main handlers instead of review handlers")
args = parser.parse_args()
if args.legacy:
    sys.path.insert(0, os.environ["PLAYER_IDENTITY_REFERENCE"])

import test_player_identity_projection as proof


class Export(proof.Integration):
    async def export_contract(self):
        # API-boundary fixture only. The verification worker remains entirely isolated.
        self.selector = "d" * 96
        rank_status, rank = await self.request("ranking")
        named_status, named = await self.request("async/preview", {"rankSelector": self.selector, "mode": "ranked"})
        anon_status, anon = await self.request("async/preview", {"rival": self.handle, "mode": "ranked"})
        assert rank_status == named_status == anon_status == 200, (rank_status, named_status, anon_status)
        assert named["ranked"]["available"] is True, named.get("ranked")
        assert anon["ranked"]["available"] is True, anon.get("ranked")
        assert "ownerIdentity" not in anon
        rival = next(row for row in rank["rows"] if not row["you"])
        assert rival["challengeSelector"] == self.selector
        if args.legacy:
            assert "ownerIdentity" not in named and "ownerIdentity" not in rival
        else:
            assert named["ownerIdentity"] == rival["ownerIdentity"] == {"skinKey": "lunarhowl"}
            assert rival["companion"] == {"species": "icywolf", "level": 10}
        for path, before in self.before.items():
            assert path.read_bytes() == before
        args.output.write_text(json.dumps({"ranking": rank, "named": named, "anonymous": anon}, sort_keys=True)+"\n")


if __name__ == "__main__":
    result = unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([Export("export_contract")]))
    raise SystemExit(not result.wasSuccessful())
