# Tactical Arena Prototype V1: engine and matchup evidence

**GO for isolated playtest only. HOLD for production multiplayer or ranked play.** Relay Control is the recommended opening preset because it changed the best line in actual comparisons and ended some drawn-out elimination matchups much earlier. The review does not establish live competitive fairness, player enjoyment, or a universal role/build ordering.

## Scope and boundaries

- Both sides are new, three-unit QA squads assembled from the existing #384 authored 12-point Atlas fixtures, Pack Mastery and frozen projected attributes (including gear) and the #386 Feral/Trickster/Mystic role adapter. Reach and Control deploy Howler/CNC/companion; Guard deploys Howler/Shadow/companion to actually exercise its protection and healing investment. Undeployed nodes do not contribute. The same role comparison keeps projected attributes and gear identical. These **are not snapshots imported from live or ranked accounts**. A future public contract still needs server-authenticated snapshot ownership, entitlement and canonical profile signatures.
- The QA authority obtains its own setup from an allowlist, then uses the genuine Tactical Ops initiative scheduler, movement/target legality, damage/mitigation, healing, cooldown and status code. Opponent moves use the same command reducer in the actor's perspective, so ally-only kit effects are not silently disabled on the away side. The planner scores legal existing move and skill outcomes; it adds no effects. Determinism comes from the same setup + accepted player-command tape. Replay only replays accepted commands, never accepts an arbitrary serialized state, and has no irreversible effects.
- No production frontend mount, API, account credential, database, reward, PvP mode, or ruleset change. No Pet Arena passives, matchup multipliers, wagers, ranking, matchmaking or prizes. Existing PvE scenario tags, asymmetrical HOUNDS telegraphs, mission-specific reinforcements, reward calculations and recognition of a real account are intentionally not reused. The QA engine wraps exposed combat primitives and the campaign roster builder; this is not a claim the pinned PvE worker hosts a new production Arena endpoint.
- Objective A: elimination; after 12 rounds a surviving stalemate is drawn. Objective B: Relay Control; at the end of a round, the squad with more living units on the six central cells scores one point. Equal occupancy is contested. First to three or elimination wins. At round 12, score breaks a stalemate or the result is a draw. The symmetrical scoring wrapper is experimental, not a rebalance of existing Tactical Ops.
- The real meter comparator falls back to unit ID for exact meter and speed ties. IDs are pinned to physical sides for transparent paired tests, not selected from client data. In all matrix setups, west Howler had the first activation. Mirroring intentionally exposes this systematic asymmetry. Do not treat a pair as independent or choose a single starting side for a balance claim.

## Reproduce

From the repo root, after npm ci:

```sh
node tools/tactical-arena-prototype/verify-engine.mjs /tmp/tactical-arena-matrix.json
```

The source gate drove 44 full bouts, 794 human-side legal commands end to end. It checked 20 wins, 20 losses, four draws, 36 elimination endings, four relay wins and four cap endings. It also checks forged skill, out-of-bounds move, stale turn, extra payload, second action after a recorded move, terminal immutability, exact replay, freeze and side controls. All event/damage totals are measured gross HP and can exceed starting totals due to actual healing.

| Same recorded policy, with sides swapped | Elimination west / east | Relay west / east |
| --- | --- | --- |
| Reach vs Reach | Win R4 / loss R4 | Loss R6 / win R6 |
| Control vs Control | Win R5 / loss R5 | Win R5 / loss R5 |
| Guard vs Guard | Draw R12 / draw R12 | Draw R12 / draw R12 |
| Reach vs Control | Win R5 / loss R5 | Loss R6 / loss R6 |
| Reach vs Guard | Loss R8 / win R8 | Win by relay R6 / R4 |
| Control vs Guard | Win R11 / R6 | Win by relay R4 / R3 |

### Decisions that matter

- **Pursue vs disrupt.** With the same west Reach/Feral and Control/Trickster opponent, elimination pressure wins in round 5 while losing 240 HP gross. On the relay, following the same pressure policy loses in round 6 despite holding the score lead 1:0. The tempo policy wins by elimination in round 5 while ahead 2:0 and loses 254 HP instead of 319. The defensive policy also wins by elimination in round 5 at 1:1 and loses 223 HP. Neither finished by reaching three relay points. The objective opens other viable alternatives within the same actual kit; taking the area isn't enough if the squad collapses.
- **Block healing rather than match it.** Guard vs Guard draws at 12 rounds in both objectives. Control vs Guard is often much shorter with Relay (three or four rounds vs six or eleven in elimination); forcing Shadow to reposition or clear a contested tile competes with the action budget used to heal and guard. No proof of endless recovery because the time cap holds, but the control mirror and relay still need a human playtest before ranking.
- **Companion role is a meaningful lever, not a solved ranking.** With a Control squad and the same frozen companion attributes, paired vs an unchanged Trickster lineup, Trickster wins west mirrors; Feral and Mystic lose both orientations under these fixed policies. Mystic’s loss from west Relay still earned two relay points, exemplifying objective tempo without sufficient combat pressure. This scenario favors initiative disruption; it does not contradict the matched #386 PvE evidence or authorize a global nerf.
- **Missed opening actions have a cost.** With the same Reach/Feral elimination setup, replacing the first two action opportunities with hold (while retaining only legal movement) changed win R5/240 HP to win R6/314 HP. That is a policy counterfactual, not proof a single action caused all 74 HP difference.
- Choose Relay Control for owner mobile playtest with a mirrored Reach/Control match and a Guard matchup. Keep both presets for diagnosis. Before shipping, check initiative tie treatment with identical mirrored inputs and test Guard-vs-Guard human choices; do not change the existing companion balance on 44 deterministic bouts.
