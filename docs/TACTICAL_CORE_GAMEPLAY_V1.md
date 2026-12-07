# Core Gameplay Consolidation V1

Status: local candidate, not yet certified for release. Baselines: production FE #367 (5682680), BE #25 (f74672f), Breach accepted on physical Telegram. No wider mission rollout, merge or VPS change.

- The existing legal action solver, initiative, threat queue, roles and objectives are shared. Ordinary pressure depends on who owns the space, not on enemy stat inflation. Retain the old warning contract for moving into range, Aim and Jam. Do not apply every immediate attack rule to every mission.
- Initial scope evaluated with the same objective and layout: Dead Relay Hold rev2 (with and without Trace), Advanced Field Intercept rev2, and Advanced Squad Survival attrition rev2. Preserve the accepted Breach worker. Keep Guardian and other checked routes on current workers if the comparison is not yet convincing.
- PET keeps its equipped item and power projection. Trickster keeps initiative control, Feral can Brace before taking a hit, Mystic can Dampen a dangerous enemy without cancelling its intent. The role is derived from the selected owned pet's species, frozen on server acceptance. Pack Mastery still grants reach or movement; Veteran adds recovery reach in exchange for A2 cooldown. Same skill slot, no Arena multiplier. Old snapshots remain on the old kit and worker.
- Existing goals stay legal and do not promise payout: preserve First Recovery Supply, active run, story and Veteran priorities, but surface a contrasting eligible Advanced objective rather than a repeat of the last Field Op where possible. Never add an expired rotation to alternatives.

## Mechanical examples
- Relay Hold with Trace: 5 → 11 real effects across 21 comparable scenarios, total rounds 122 → 120. Without Trace: 2 → 12. Fresh objective play remains competitive; in Traced Hold objective-first still finishes sooner than elimination. Full Pulse cadence was much harsher and not selected.
- Advanced Survival attrition: 18 → 28 effective enemy actions with the SKIRMISHER cadence, rather than 53 with all quick melee. The supported-control route still has unusually high value in the fragile probe. Standard Field and fresh-account unlocks are not changed.
- Advanced Intercept: 8 → 36 effects for the measured screening cadence. Fresh-stat stress probe: direct 4 rounds / 28 damage vs control 3 / 9. That probe is not evidence that fresh accounts can deploy Advanced.
- Advanced PET comparisons start from an identical stat fixture. Archetype effects and A/B Mastery are tested separately from real species stat differences. Target-kill, hold and control are not interchangeable. No retention or enjoyment claim follows from the matrix.
- Keep tested JSON in local work; regenerate with `ARMS=A,C,P,S node tools/core-consolidation/matrix.mjs <output.json>`. Replay matching legal commands against the compiled worker with `node tools/core-consolidation/worker-parity.mjs <output.json> <core-worker.cjs>`.

## Authority
The browser start capability is not permission, roster choice, or a tactical directive. A server-controlled version chooses a worker only on a new eligible acceptance. Field remains on its certified binding when not selected. Existing runs retain both source worker and exact serialized snapshot; no data migration or payout change. Keep both workers when rolling back and turn off only future selection. Ship behind the real source pin and full CI, not just the local matrix. Existing Telegram is the acceptance environment; do not construct a playable archive.
