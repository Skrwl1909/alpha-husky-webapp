# Tactical Combat Depth — HOUNDS activation diagnosis and release candidate

## Decision
Recommend a backend-first, opt-in release **only for new canonical Breach revision 1 runs** after CI and owner approval. The shared Campaign/Field Ops path has passed deterministic comparisons, but this change does not register a new Field/Atlas worker, change live flags or publish a client preview. Keep Field Ops on the certified workers. No global HP, damage, speed, turn-order or reward changes.

## Breach diagnosis
21 scenarios, same existing encounter; fresh/partial/advanced, legal Atlas builds and three player policies. 63 defeated HOUNDS, 61 had no damaging or status-applying action (12 died after at most 2 allied damaging actions). Of 143 enemy activations:
- 69 moved without a skill: 21 could not attack from any reachable tile; 45 had a legal move-and-skill and 3 a standing shot. The latter 48 include Marksman retreat, Bulwark positioning and Jam approach decisions; a reachable shot is not necessarily a better tactical decision, but geometry alone does not explain the omission.
- 22 were real self-Guard actions, not attacks and not wasted turns by definition.
- 50 announced and spent the action: 29 sources defeated, 19 targets moved, 2 threats resolved (both Jam). No range/invalid-command or hard-interrupt cancellations in this baseline sample. 26 of the warnings advertised ordinary melee Strike.
- 2 activation slots resolved Jam. In 20/21 trials the first HOUNDS were Bulwark → Marksman → Disruptor, after the first player activation. Mere priority/global SPD tuning delivered unstable pressure across modes (and could alter Courier outcomes); do not ship speed or spread a free extra action.

## Candidate decisions
- A selected ordinary Strike / Pulse Shot can resolve from **current** legal range within the existing action budget. No instant move+hit or new damage math.
- Marksman can spend its existing movement before announcing a legal tile-based Aim; no new tracking policy, no silent retarget of an existing lock. Jam and Maul keep the existing reaction scheduler. Resolutions and control interrupts still use real worker events.
- Shared, deterministic screen/Jam/Skirmisher planner: body-block legal melee approaches, not ranged line of sight; existing self-Guard only, existing ATK/SPD_DOWN Jam; Skirmisher follows actual vulnerability when its attack is legal, without abandoning the existing mission directive. No dummy statuses. Bulwark screen and Jam targeting naturally appear in Field Survival; Skirmisher follow-up also has direct board-state coverage, not proof it changes every map.
- Do not select a player build, a faction, or an AI plan via HTTP.

## Comparison (21 scenarios per row)
Effective actions cause at least one damage/status event against the player. This metric excludes warnings and defense. Every A and R scenario won with the whole squad alive. This establishes a mechanical difference, not fun or live adoption.

| Encounter | Effective A → R | Total rounds A → R | Fresh direct / control / objective, R (rounds; damage) |
|---|---:|---:|---|
| Breach | 2 → 29 | 85 → 84 | 4;13 / 4;26 / 4;13 |
| Relay Hold, Trace | 5 → 40 | 122 → 120 | 8;26 / 6;20 / 4;32 |
| Relay Hold, no Trace | 2 → 62 | 124 → 118 | 7;35 / 7;22 / 4;46 |
| Guardian | 13 → 49 | 98 → 103 | 6;42 / 4;28 / 6;42 |
| Advanced Survival, pursuit | 16 → 47 | 105 → 105 | 5;49 / 5;25 / 5;49 |
| Advanced Survival, attrition | 18 → 56 | 105 → 105 | 5;70 / 5;14 / 5;96 |
| Field Intercept | 8 → 36 | 75 → 75 | 4;28 / 3;9 / 4;23 |

Control not universally dominant. It was the clear survival answer in the pursuit matrix, not the Breach answer; relay objective-first trades damage for pace. Same advanced stats, same Hold objective-first policy: base 4 rounds/32 damage; Control 4/25, with real enemy debuffs; Reach 4/22, with a shot five cells away not available to the unranked ability. In pursuit the advanced Disruptor still canceled a real intent; the control discipline did not reduce HP loss below unranked for that matched policy. Signal Jam cooperation alone did not produce a natural hit in R pursuit (10 stock → 0); do not call the Field rollout solved. Making every Jam immediate improved contact but almost doubled summed pursuit damage versus R (682 → 1225) and made fresh attrition much more punishing. Never make heavy melee universally immediate. Jam positioning alone and instantaneous Jam gated on nearby Guard did not improve those traces. A tested range-limited tracking Jam with an allied Marksman restored 7 pursuit and 17 attrition Jam effects; it also moved attrition total damage from 914 to 1273 and fresh direct from 70 to 101. Keep it out of the release; it is usable evidence for the Field readiness gate, not a new milestone.

## PET: verified rules, outside this patch
Arena Feral > Trickster > Mystic > Feral; +/-10% applies to actual attack power, not to initiative or an entire stat sheet. Tactical uses an authoritative equipped-pet profile and existing Bite/Hamstring plus legal Pack Mastery. Keep shared archetype identity, not Arena multipliers: Feral can defend a lane and absorb pressure, Trickster can buy time/space using slow and mobility, Mystic can enable a control/support window. These are design directions, not current new kit behavior. Do not assume all legacy fields explicitly contain a normalized role; species resolution must be verified. Do not change Pet Arena or implement Arena/PvP here.

## Rollout and rollback
- Legacy production worker 8bf0622315360d8ba96b8d1f125e5c75b58d7de2d0a0ded9d0024e53cc1e8384; source c9ea63994f7c95a5830d57e54d4f153fbac8c24f reproducibly builds it. New worker 53fe018a630c67f4709d3f66c8539928d401d8843bf794ae6a06e890aee026f7. Keep both and retain the original immutable digest test.
- Start with TACTICAL_HOUNDS_ACTIVATION_V1 unset/OFF. On later approved change, acceptance pins the server worker SHA; controlling source never comes from the client. Current run schema, endpoint, tokens, strict settlement and receipts remain unchanged.
- Rollback is OFF **for new runs**. Existing candidate runs must finish against the candidate worker; do not remove the file or restore the old dispatcher until there are no candidate-pinned runs. Never clear saves. Existing baseline starts, resume and other missions continue to use legacy workers.
- Field must pass Atlas/certified worker registration without rebinding existing runs and an explicit pressure envelope validation. Review tactical HUD feedback (ordinary contact vs announced special) on existing Telegram after owner approval; no new environment or published preview.

Local gates: 28/28 compiled Node playthroughs compare resumed states and results; deterministic candidate compile; worker parity after JSON round trip; role/range, warn/reaction and combat regressions; Python strict canonical settlement, concurrent identical retry byte-for-byte and existing worker compatibility across OFF. Full GitHub CI, production VPS and physical Telegram are not verified.
