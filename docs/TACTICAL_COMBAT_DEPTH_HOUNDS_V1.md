# Tactical Combat Depth: squad coordination, pass 1

**Decision: HOLD for rollout.** The integration candidate below is intentionally
not selected by any existing server route. No per-mission AI, no changes to
player commands, accepted reports, rewards, stat tables, Pet Arena, or Arena
3v3. Do not promote the earlier Relay-only Target Lock PRs as this milestone.

## Narrowest reusable rule set

- Bulwark may trade an otherwise empty action for occupying a real melee
  choke point and using its ordinary self-only Guard. No aura, interception,
  new damage reduction, or claim of line-of-sight protection.
- Disruptor can use ordinary Signal Jam against a unit approaching its own
  Marksman, provided the target and path are legal. It does not replace a
  valuable existing attack or abandon a configured objective.
- Skirmisher may follow actual DEF_DOWN from Aim or SPD_DOWN from Signal Jam.
  Objective priority remains dominant. Once an existing threat is queued, the
  worker cannot switch the target. The current reaction window still applies.
- The existing Marksman policy stays intact. More speculative firing lanes
  produced 116 vs 50 warnings in Breach, but just 4 vs 2 consequential actions.

## Results

The main matrix was 7 encounter configurations × 21 profile/strategy comparisons
× 5 choices, plus 12 equal-gear PET A/B trials (747). A separate opening-tempo
sweep ran 588 cases (147 repeat baseline + 441 new). These are deterministic
driver policies on the real engine, not a claim about human difficulty.
Six selected Field baselines matched the exact pinned legacy/Atlas worker
battle states for every command. The compiled candidate and baseline use the
usual worker stdin/stdout and existing engine; check replay parity separately
from history pinning and backend persistence.

| Encounter | Baseline vs narrow candidate: hits/status actions, damage, warnings (21 each) |
|---|---|
| Breach | 2 / 10 / 50 → 2 / 10 / 50 |
| Relay Under Fire with Trace | 5 / 59 / 59 → 5 / 59 / 59 |
| Relay Under Fire without Trace | 2 / 22 / 70 → 2 / 22 / 70 |
| Dead Relay Guardian | 13 / 186 / 127 → 13 / 186 / 127 |
| Advanced Squad Survival, pursuit | 16 / 132 / 168 → 8 / 128 / 184 |
| Advanced Squad Survival, attrition | 18 / 336 / 151 → 19 / 305 / 179 |
| Advanced Field Intercept | 8 / 113 / 69 → 8 / 113 / 69 |

- In pursuit, fresh direct attack doubled incoming damage (18 → 36) with
  5 rounds either way; fresh control stayed 0 HP lost. In attrition, fresh
  direct took 17 → 31, fresh control stayed at 0. An advanced reach build that
  previously avoided damage on the objective line took 36 in attrition:
  caution, not a general difficulty improvement.
- Both survival layouts activated body-block. Jam changed selected plans,
  but activation of a role is not evidence of that plan landing. A broader
  Skirmisher crossfire changed 12 no-Trace plans but reduced real actions
  from 2 to 1, and was removed from the candidate.
- Breach: 12/63 enemies died within 1–2 allied skill damage events; 61/63
  died without a real damaging/status action. All had an activation. In
  ordinary windup the first activation may be a warning, and the attack can
  fail before the actor receives another activation. Damage is not the only
  lever. Opening initiative matters: a diagnostic +2 SPD changed actual
  connected actions in Relay 5 → 14 and pursuit 16 → 29, but hurt the quality
  of Intercept (8 → 1; one escape), so do not ship a global adjustment.
- Smaller opening-only head start for one Marksman raised actual actions in
  two Hold configurations (5 → 7 and 2 → 7) and both Survival layouts
  (16 → 17 and 18 → 20). Not enabled; tune the opening queue explicitly and
  preserve intervention opportunities. A move-first scheduling diagnostic
  did not raise actual actions in the four base scenarios.
- Existing build payoff: on fixed advanced gear, Relay objective line was
  4 rounds / 11 HP lost for no loadout vs 4 / 0 for Control, including a
  confirmed CNC Suppress interrupt; Vanguard/reach also finished 4 / 0 by a
  different command line. In fresh Relay, direct 8 / 15, control 6 / 0, objective
  4 / 11 (one hostile eliminated). Observer run only, not forced progression.
- Equal-gear Icy Wolf Pack Mastery A/B: 8-round direct Hold, 31 vs 0 damage;
  the control and goal routes were 0 in both. This is a choice about how to
  solve an encounter, not a universal stat or type advantage.

## PET identity and future architecture

Pet Arena uses Feral > Trickster > Mystic > Feral via attack power ±10%; it
should not be ported as a tactical multiplier. Tactical Ops already projects
species-sensitive stats but sends no archetype in its exact V2/V3 DTOs, gives
each pet Bite/Hamstring, and uses existing per-owned-pet A/B Mastery. Reuse the
authoritative species catalog for a versioned role at acceptance, not display
names or a new tree. A species resolver round-trip with literal stored
`arena_type` can fall back to Feral; test that before a migration. Preserve
Bite/Hamstring and existing A2/mastery mappings first. Test equal-stat roles:
Feral occupies and guards the path, Trickster uses Hamstring and mobility,
Mystic creates a tempo/armor window through existing effects. DEF_DOWN does
not strip GUARD. Let roles affect what a team can do, not guarantee the result.

A future asynchronous 3v3 can reuse immutable, server-accepted build
projections and the same deterministic legal action/intent pipeline. Do not
copy HOUND name/slot discovery onto player or PET builds. Keep controller/role
selection outside the engine, and use ordinary combat state transitions once
both teams are accepted. No matchmaking, ranking or mode code in this change.

## Operational gate

The developer commands `node tools/hounds-coordination/motifs.mjs` and
`node tools/hounds-coordination/build-worker.mjs <out>` run against the
existing project. Worker generation is for review only. The new planner is
not togglable by a network command, and the existing worker entry points do
not select it. A later acceptance must add a distinct worker binding for new
runs only and preserve old worker digests for resume and rollback, verify
current Atlas admission, and rerun full CI/settlement, reproducible browser
build and handset QA. The candidate adds optional source hooks, so a local
frontend rebuild currently differs in bytes; the tracked production frontend
is unchanged. Do not replace a live worker or switch active attempts. No new
preview site, account, staging or client build has been published.

**Next bounded iteration:** vary authored opening queue, one role at a time,
with the shared screen/jam policy. Compare Breach and one existing objective
map. Promote only if two distinct legal responses confer visible tradeoffs
without requiring a fixed Atlas loadout or extending a fight for its own sake.
