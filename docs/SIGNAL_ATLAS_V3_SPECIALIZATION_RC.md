# Signal Atlas V3 specialization candidate — RELEASE HOLD

This change adds gameplay, not another art-only release. Alpha, CNC and Shadow retain exactly three actions. Each existing discipline receives a passive, a mutation, a synergy and a capstone (24 new talents). Existing nine actions, ranks, six discipline choices, Heavy/Wide Lunge, Blood Scent, Pack Link, sidegrades, Mastery and Honors Frames remain intact.

## Ownership and economy

The backend catalog is authoritative and exported byte-identically to the browser. Existing account records normalize deterministically to V3; old accepted V1/V2 run snapshots are validated without migration. Point grants stay unchanged: unique server-recorded first clears, one point each. Talents cost 1/1/1/2 points. Both entry nodes must be purchased before their synergy; a capstone additionally requires its designated Rank II action. A complete branch costs at most 8 points, so it is reachable within the original 12-mission credit set. This is a shared squad budget, not 12 points per hero. No replay farming or new currency.

The one-time hero reset refunds invested ranks, existing paid enhancements and new talent costs, clears that hero's choices and preserves the existing respec-used restriction. New purchases use the existing strict-store, revisioned, idempotent transaction route. Client state is not ownership.

## Combat and version boundaries

Only newly accepted, common-power-bound authoritative missions use the new content-addressed workers when a deployed build contains Atlas talents. Account stats, power projection and initiative are unchanged. The existing public registry/certificate and all historical workers remain byte-identical. The new worker registry is separate and is a candidate, not a public certification claim.

New effects are scoped to Recovery, field HOLD/SURVIVE/INTERCEPT/isolated HOLD/rearguard, Commander, Counterstrike and Last Howl under their public power contracts. Legacy tutorial, client-report chapter/trial activities retain their old combat rules. The inspector states the authoritative-mission scope. This is a release limitation requiring owner review, not evidence of complete coverage of every activity.

The rollback is a compatibility-preserving operational rollback: set `tactical_atlas_activation.json` to `{"version":1,"enabled":false}`. This disables purchases and the new network capability; new runs use V2 growth and historical power workers, while owned nodes and earned/spent points remain stored. Already accepted V3 missions continue on their frozen worker. Do not restore pre-V3 readers while V3 accounts or encounters exist. Full code downgrade is not certified.

## UI and assets

One connected network per hero: Combat Core, three action/rank lanes, two sectors/doctrines, diverging entry nodes that reconnect at synergy/capstone, plus the existing paid/variant nodes. No fourth action. Data-driven dependency layout is stress-tested with 50 synthetic talents, which are never exposed as gameplay. Mobile uses a 360px network with 62px node targets; desktop uses 760px. The existing art pack remains unchanged: both environments, six node families, core bezel, capstone crests, variant icons, inspector shell and identity-state overlays.

No server capability means the existing legacy Atlas UI remains available. Purchases show server-owned state only, with offline/pending/active-run controls and the existing error handling. Physical device acceptance is outstanding.

## Observed local evidence

- 8 pure progression test cases, including all six reachable capstones, migration idempotence, forged records, cost/refund and historical snapshot preservation.
- 5 transaction tests: idempotency, stale/conflicting requests, active-run rejection, zero-cost doctrine and safe rollback semantics.
- 24 controlled engine comparisons isolate each talent's measured HP/status/cooldown consequence. These are controlled fixtures, not full mission traces.
- 24 real Python-authority acceptances and legal commands across six disciplines and four mission families; historical worker resume after account migration.
- Six full legal Recovery victories replayed command-for-command through the actual Python authority.
- Browser source route against real backend mutation functions (synthetic authentication and an empty item catalog): all three heroes at 320/360/390/430/1280, purchases, reload and one-time refund.
- Existing G1 transactions, 432-row fieldcraft matrix and P5 director checks pass.

## Remaining release gates

Full new-mechanic legal activation/settlement coverage across every supported mission, exhaustive balance/power-envelope analysis, complete CI/provenance chain, production-item/equipment fixtures and physical Telegram/Android acceptance are not yet certified. An inherited 34-test Foundation suite fails on the reconciled baseline as well as this candidate because it exercises superseded client-trust contracts; its tests are retained, not weakened. See the backend baseline comparison evidence.

Do not merge or deploy this candidate as PASS. The deployment preflight must refuse activation while its release status is HOLD.
