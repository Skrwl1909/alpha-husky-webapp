# Tactical Ops Gameplay Evolution V1 — Rook handoff

Local candidate only. Not merged, not deployed, not production-activated.

## Observed problem

Real-engine traces on production baseline `b36f0424` / `coreGameplayVersion <= 4`:

1. **Standard Relay Intercept is a free 3-round rush.** Intermediate CNC+SHADOW objective play won in 3 rounds with 0 damage. Opening ALPHA had 18 move cells and 1 legal attack. Patrol and courier pressure did not create a competing opening.
2. **Objective space is cheap.** Relay Hold became “walk ALPHA onto the approach and strike the nearest Hound.” The Marksman at the far corner was ignored until late. Who holds the relay was not a real choice.
3. **Squad roles did not change the approach.** SHADOW ward was a default opener, not a response to focused pressure. PET mostly sped up the same rush.

Combat Experience V2 improved presentation only. These traces match the founder report that Intercept did not feel substantially different.

## Implemented intervention

**Pack Focus** (`tactical-ops-src/combat/gameplayEvoPolicy.ts`):

- The allied unit that currently owns the critical space becomes the patrol’s preferred target.
- Intercept: exit blocker, otherwise the closest pursuer of the courier.
- Hold: relay occupant, otherwise the nearest approacher.
- Courier escape, skill legality, damage, spawns, objectives, and rewards are unchanged.
- Applied first to `field-relay-intercept`, then the same rule to `field-relay-hold`. The other four Field Ops are untouched.

Readable counterplay, all using existing actions:

- **Guard / support** the focused ally (SHADOW).
- **Peel** the focused ally off the critical space.
- **Break the shooter** (Marksman / Disruptor) so the second threat drops.
- Close inside Marksman minimum range, or hamstring with PET.

## Gates and compatibility

- FE flag `window.__AH_TACTICAL_GAMEPLAY_EVO__` default **false**. Kill switch: set false or `__AH_TACTICAL_GAMEPLAY_EVO_API__.disable()`.
- Flag ON advertises `coreGameplayVersion: 5` on new Field Op starts. Flag OFF keeps the current 1–4 advertisement.
- `coreGameplayVersion <= 4` workers and snapshots are not rewritten.
- Combat rules live only in the new content-addressed worker. Production Field Ops remain server-authoritative.
- Pack Focus cue appears only when the FE flag is on and the mission is Intercept or Hold.

## Evidence

Automated rule check: `tools/gameplay-evo/verify.mjs` PASS. Worker opening step PASS.

A vs B policy matrix, 30 runs per arm per mission, Early / Intermediate / Veteran, CNC+SHADOW and CNC+PET, offense and control builds:

| Mission | Arm | Wins | Avg rounds | Avg damage | Winning policies |
|---|---|---|---|---|---|
| Intercept | A v4 | 28/30 | 3.43 | 0.97 | objective, break-support, blockade |
| Intercept | B v5 | 28/30 | 3.43 | 19.60 | objective, break-support, blockade |
| Hold | A v4 | 28/30 | 8.93 | 10.63 | objective, break-support, peel |
| Hold | B v5 | 29/30 | 6.80 | 38.30 | objective, break-support, peel |

Intercept B keeps Standard win rate and makes rush cost HP. Break-support remains a viable safer line. Hold B makes holding the relay costly, while peel and break-support still win. These are deterministic policy probes, not human fun scores.

Existing regressions: `verify_tactical_intercept_agency.mjs`, `verify_tactical_ops_vnext_scheduler.mjs`, `verify_tactical_depth01_combat.mjs` PASS.

Mobile A/B preview, headless Chrome, Combat Experience V2 on:

- 320 / 390 / 430: battles load, 0 horizontal overflow.
- B shows `PACK FOCUS` cue; A and kill-switch OFF hide it.
- `prefers-reduced-motion` exercised at 320.
- Command dock and preview chrome meet 44 px. Existing 10×7 grid/unit hit cells stay 22–30 px wide, same as current production geometry.

## FE / BE contract

FE baseline: `b36f0424da9e2b3badd8009cb7a44d02a23bcd80`  
BE baseline: `d6249e39283ad6385f0da5f824e76f9d7ab58695`

Worker:

- File: `tactical_gameplay_evo_v5_903e4c1b50956e474fc400d9c3bb6d3f5772bbd971d44f059d934700636ae066.cjs`
- SHA-256: `903e4c1b50956e474fc400d9c3bb6d3f5772bbd971d44f059d934700636ae066`
- Accepts Field Intercept rev2 and Relay Hold rev1 with `reportVersion: 3`, frozen power projection, and recover commands.
- Planner: `planGameplayEvoEnemy`. Cadence: Intercept `screen`, Hold `objective`.

Rook wiring, default OFF:

1. Add a BE env flag, default OFF, e.g. `TACTICAL_GAMEPLAY_EVO_V5`.
2. In `tactical_power_binding.py` / `tactical_vnext_contract.py`, pin this worker SHA only when **all** are true: new Field Op start, FE `coreGameplayVersion == 5`, BE flag ON, mission is `field-relay-intercept` or `field-relay-hold`.
3. Keep current v4 worker pins for every other start and for any `coreGameplayVersion <= 4` request.
4. Resume uses the frozen `workerSha256` already stored on the accepted run.
5. Do not change settlement, rewards, receipts, or idempotency. `continue_operation_mission_in_user` still rejects client combat reports.

If FE flag is turned on before BE wiring, version-5 starts must fail closed rather than silently running v4 rules under a v5 label.

## Rollback

1. Set `window.__AH_TACTICAL_GAMEPLAY_EVO__ = false` or call the kill switch.
2. Turn the BE env flag OFF so new starts pin the previous worker.
3. Leave the v5 worker bytes available until every accepted v5 run finishes or is abandoned.
4. No data migration.

## Founder playtest checklist

1. Open `ab-preview/` over HTTPS. Combat Experience V2 stays on for A and B.
2. Play Intercept A, then B, Intermediate CNC+SHADOW. On B, confirm the PACK FOCUS cue and that a free rush now draws fire.
3. On B Intercept, try at least two lines: rush the courier, and break the Marksman first.
4. Play Hold A, then B. On B, decide who holds, whether to peel, and whether to shoot the Marksman.
5. Switch Early and Veteran CNC+PET presets. Confirm Standard remains finishable.
6. Confirm A still feels like the current live Intercept/Hold rules.

Human playtest, physical devices, and live BE pin remain unverified.
