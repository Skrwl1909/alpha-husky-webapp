# Tactical Arena · Competitive Gameplay V1 (Phase B)

The existing Arena worker, missions, progression and rewards are unchanged. There is no ranking in this release.

- **My Build** remembers your three slots server-side. Saving is private and never replaces the public snapshot. Publishing and updating validates current stats with the same worker and atomically replaces the offer. Share the visible Player build label with a tester. Withdrawing blocks new starts, not accepted duels.
- **Battle** uses the current roster and the chosen opponent’s published snapshot, controlled by AI. A snapshot is versioned by opaque offer ID; a republished or withdrawn offer cannot start using an old preview.
- **Battle History** contains the latest twelve confirmed Phase B results addressed to your account. Attack replays remain available while the existing tape is retained. Defense gets a result summary, not control of or access to the other player's replay. Counter-challenge opens an opponent's currently available version, even if their public build is outside the default list. Training is visibly marked. No unverified defense attribution for older matches.
- History summaries are written in the same SQLite transaction as the authoritative match result, independently of tape retention. Draft and history tables are additive; no user store or economy writes. Old builds ignore the optional API state fields, and the new FE without the BE module shows the original Arena.

## Two-player physical acceptance (after approved deployment)
1. A and B open Tactical Arena → My Build. Change one slot, save privately, close and reopen. Verify it persists and is invisible to the other account.
2. Publish both snapshots and compare the public build names. From Battle, A refreshes and deploys against B's saved squad. B updates or removes their snapshot. A's accepted duel still resumes and finishes unchanged.
3. A opens Battle History (attack and signed replay); B opens History (defense and opposite Relay score), then counter-challenges A's current public build. Neither account sees another account's private build or commands.
4. Retreat from open and closed duels using current War Table controls. An unpublished rival disappears from new offers; existing results remain.

## Local QA
- Existing signed HTTP workflow discovers `tests/tactical_arena_v1/test_competition_signed.py`. It checks private draft, invalid signer and roster, concurrent start dedupe, unpublishing or updating a frozen opponent, defense attribution, permissions, history retention beyond tape eviction and reverse challenge. The original signed tests are unchanged.
- For the two-profile Chromium mode, run `ARENA_QA_COMPETITION=1 ARENA_QA_BACKEND=<local fixture descriptor> ... node tools/verify_tactical_arena_browser.mjs`. Use the existing loopback-only signed fixture host with both `initData` and `opponentInitData` for synthetic accounts. Do not store auth descriptors in the repo, use real accounts, or treat Chromium as physical Telegram verification.
- No cutover before the separately approved BE #30 and FE #392. FE #393 remains an independent map release; preserve both historical provenance verifiers when reconciling the shared test dispatcher.
