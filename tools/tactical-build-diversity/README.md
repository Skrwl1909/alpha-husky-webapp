# Tactical Build Diversity V1 — playable QA release candidate

This branch adds an offline manual play and regression kit to existing Tactical Ops QA. It moves the actual accepted game engine, not a generated tooltip or mock. It is not a player-facing feature, a Telegram deployment, a new service, an Arena rule, or a source of player rewards. The worked signed flows are separately exercised through the existing isolated WebApp API, not through the offline terminal.

## Run without writing to an account

From the repo root, using the existing Node package lock:

```sh
npm ci
node tools/tactical-build-diversity/matrix.mjs /tmp/tbd-matrix.json
node tools/tactical-build-diversity/verify.mjs /tmp/tbd-matrix.json
# Supply the existing QA worker locations. Each binary is checked against its release SHA256.
export ATLAS_WORKER_DIR=/path/to/existing/signed-QA/verified-Atlas-workers
CORE_DIR=/path/to/existing/signed-QA/core-workers
node tools/tactical-build-diversity/play.mjs /tmp/tbd-matrix.json "$CORE_DIR" dead-relay-hold reach
node tools/tactical-build-diversity/play.mjs /tmp/tbd-matrix.json "$CORE_DIR" dead-relay-hold:no-trace control
node tools/tactical-build-diversity/play.mjs /tmp/tbd-matrix.json "$CORE_DIR" field-relay-recovery guard
node tools/tactical-build-diversity/play.mjs /tmp/tbd-matrix.json "$CORE_DIR" field-relay-intercept guard feral
node tools/tactical-build-diversity/play.mjs /tmp/tbd-matrix.json "$CORE_DIR" field-squad-survival:south control
node tools/tactical-build-diversity/replay.mjs /tmp/tbd-matrix.json "$CORE_DIR" /tmp/tbd-worker-results.json
```

Worker binaries are not recompiled by the exact playback gate and must come from the verified existing QA artifacts. The runner uses a fresh process and the frozen state each legal command, checks exact worker/source results and resumes at command 4. The standard PR workflow verifies the source-engine matrix only; pinned-worker replays and signed API/Chromium checks are independent gates. The offline runner shows actual state, telegraphs, available skill IDs and confirmed effects. Enter a move, skill and target, recover, or skip. Illegal commands do not change the run. Undo is an offline A/B convenience in memory only; it does not exist in live play.

## What was matched

Five fixtures (HOLD with and without Courier Trace, RECOVER, INTERCEPT, SURVIVE Attrition), three 12-point builds and four action policies, plus nine cohort-matched companion runs. Match same initial attributes, gear contribution, positions and roster for each trio. Pet comparisons replace SHADOW with equal-stat companions and hold the Atlas and Mastery selections fixed within that cohort. Atlas/Mastery setups are legal seeded QA snapshots, not acquisitions made through a player's UI. The field RECOVER tests use the certified stock Atlas worker, not the Core override (which does not scope RECOVER). No formulas, mission data, AST, UI, rewards, account access or balance changed.

- **Reach:** Vanguard / Pursuer / Sentinel; reach and positioning tools.
- **Control:** Howlkeeper / Disruptor / Medic; suppress and interrupt.
- **Guard:** Vanguard / Pursuer / Medic, 8 of 12 points in Medic, pack heal plus GUARD on MEND; no assumption it wins on every layout.

| Objective, same control policy | Reach: rounds / incoming HP | Control | Guard |
|---|---:|---:|---:|
| HOLD with Trace | 5 / 0 | 6 / 0 | 5 / 0 |
| HOLD without Trace | 7 / 0 | 6 / 0 | 7 / 0 |
| RECOVER | 2 / 0 | 2 / 0 | 2 / 0 |
| INTERCEPT | 3 / 14 | 3 / 13 | 3 / 14 |
| SURVIVE Attrition | 5 / 0 | 5 / 0 | 5 / 0 |

The positioning and pacing matter, not raw squad power. With Control in RECOVER, the objective can be recovered in two rounds without killing the hostile; attacking first took four rounds and one kill in the fixed comparison. SURVIVE's uncontrolled attack policy took 36–39 HP across builds; the control policy took 0 with the same five-round timer. That is a policy effect, **not** proof that Control is the strongest build. Guard's MEND restored 14 HP on INTERCEPT and its capstone applied protection, but it did not outperform Control on speed or incoming damage. Playing Guard as reactive sustain on the tested Attrition policy did worse than preventing contact. RECOVER is too forgiving in this setup to separate all three builds.

Feral used Brace, Trickster Hamstring, Mystic Dampen in matched HOLD, all won in 5 rounds with 14, 11 and 10 gross incoming HP respectively. INTERCEPT and SURVIVE tied on gross incoming damage in the tested Guard/companion cohort, despite different legal moves. These are not universal species rankings or human playtest results.

## Verified boundaries

- All 69 runs won under the measured policies. This tests tradeoffs among viable paths, not challenge difficulty.
- Exact replays: 69 completed tapes / 1,513 legal commands; equal starts and command-4 resume parity.
- The separate actual signed QA playback verifies reward settlement and duplicate protection; the offline runner explicitly never credits currency or XP.
- A Chromium touchscreen test at 390 px opened stock War Table/brief, drove 23 legal RECOVER moves and obtained the real signed payout for a seeded existing QA account. This is not a physical Telegram test, and is distinct from the equal-12-point paired replays.
- No winning preset should be added to the live prep page from these results alone. A human A/B should ask players to vary actual route/timing; future Arena work can reuse deterministic scenarios, frozen loadout snapshots and same-power controls without copying PvE mechanics.
