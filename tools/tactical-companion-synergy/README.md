# Tactical Companion Synergy V1

QA only. Match the frozen #384 advanced squad (same Alpha, CNC, 12 Atlas points, Pack Mastery B and PET stats: 79 HP / 19 ATK / 6 DEF / 13 SPD / 5 movement). Change only the recorded Core role, not the portrait or species in the paired fixture. This is a counterfactual engine test, not a claim that the visual Icy Wolf can legally be Feral/Trickster in a saved account. Canonical identity remains the server's responsibility. No Pet Arena matchup multiplier, passive or PvP concept is imported into Tactical Ops.

## Play the existing worker

From repo root:

```sh
npm ci
CORE_DIR=/path/to/existing/release-worker-directory
node tools/tactical-companion-synergy/compare.mjs /tmp/synergy.json "$CORE_DIR"

# Skip a real recorded common prefix, then take over immediately before the attack.
# Both recordings admit this command at the same position and with the same board.
node tools/tactical-companion-synergy/play.mjs /tmp/synergy.json "$CORE_DIR" field-relay-intercept trickster trap on-target
node tools/tactical-companion-synergy/play.mjs /tmp/synergy.json "$CORE_DIR" field-relay-intercept mystic support situational 9
# For Mystic at the fork: skill pet-dampen h1 or skill pet-bite h1.
# Restart or quit. Commands and cursor choices remain in memory, never an account save.
```

Pass the optional final number to preload that many engine-validated commands. To find the decision's index for any case: locate the first A2 command in its `actions` array. Run a competing line on the same setup or use `undo` to try the alternative. Without a worker directory, `compare.mjs` runs on the source engine only (the CI job). With a directory, each command and counterfactual is independently checked against the exact SHA256-pinned Core release worker in #384; battle, telemetry and terminal report are compared, and the fourth command is replayed on each serialized snapshot.

## Results

The comparisons use the same opening board, initiative meters, enemy stats, power, objectives, exit and reinforcement configuration within each layout. These are deterministic policy probes of three encounters, not a ranking of pets or a claim that these policies are optimal. All 63 mainlines won; 1,365 mainline commands, plus same-position Bite counterfactuals and resume retries. HP is **gross HP lost**, not net HP after healing. Effective enemy activations count confirmed enemy damage or status on allies, not warnings or Guard on the enemy itself.

| Operation and behavior | Feral | Trickster | Mystic | Decision demonstrated |
|---|---:|---:|---:|---|
| INTERCEPT · pursue | 2r / 0 HP | 2r / 0 HP | 2r / 0 HP | With this squad, finishing quickly already solves the objective. None of the A2s beat that opening. |
| INTERCEPT · PET screens the exit | 2r / 13 HP | 2r / 13 HP | 2r / 13 HP | Blocking is legal but costlier here. Screening alone does not require a specialist. |
| INTERCEPT · A2 on the Bulwark while the pack secures the route | 2r / 14 HP | 2r / 0 HP | 2r / 10 HP | Same first nine legal commands; replace only the tenth (Bite on Bulwark) at the fork, then reevaluate legal followups using the same policy. Slow deferred its action; Dampen reduced its confirmed hit 14→10; Brace guarded a PET the Bulwark did not target. |
| INTERCEPT · A2 on the courier at the matched trap | 4r / 14 HP | 3r / 14 HP | 4r / 14 HP | Hamstring left the courier at meter 37 instead of 42. The matched same-square Bite pair also finished in 3r / 14 HP, so initiative changed but a quicker capture is not proven. Brace and Dampen on this courier lost one round compared with Bite. |
| HOLD · PET screens relay | 6r / 0 HP | 4r / 0 HP | 6r / 0 HP | The no-A2 line kept the relay holder in position and left the Marksman alive. Feral/Mystic A2 plans stepped off the relay to fight; Trickster left this opportunity unused. |
| SURVIVE · screen | 5r / 33 HP | 5r / 13 HP | 5r / 33 HP | Early control helps exposed positioning; matched Bite line 5r / 19 HP. Conservative squad support: 5r / 0 HP across all roles. |
| SURVIVE · reserve A2 for reinforcement | 5r / 24 HP | 5r / 33 HP | 5r / 33 HP | Brace was active for a real hit (10 instead of the 19 seen exposed in same route). Keeping the enemy alive for a second strike was still worse than Bite plus cleanup: 5r / 19 HP. |

At the trap the start is identical, with courier at (8,0), exit (9,6); occupancy can affect the route after the fork. All targeted variants neutralized the courier; all measured first advances cover four cells overall. The extra courier activation in the 4-round lines did not bring it another cell nearer to extraction. Earlier off-target A2 attempts belong to a different policy, not the single-command A/B. A role skill can deal less damage in exchange for an effect, and requires a reachable legal attack target to use; the comparison does not grant free status effects or waive cooldowns.

**Recommendation:** no balance candidate yet. First validate Brace on a genuinely contested HOLD where short-term protection can prevent a lost relay check, and Hamstring on an INTERCEPT whose outcome depends on a single remaining courier activation. Do not flatten these roles into equivalent unconditional buffs. Consider correcting the shared brief's generic PET HAMSTRING line separately: production Core supplies it only to Tricksters (older worker scope can still have the generic skill).

The offline runner cannot grant XP, progression or rewards, and tests the worker's terminal report, **not** authenticated settlement or physical Telegram. No fresh signed ledger test or new gameplay path is claimed by this branch. Previous signed #384 evidence remains a separate baseline.
