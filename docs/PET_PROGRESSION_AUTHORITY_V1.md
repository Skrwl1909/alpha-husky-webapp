# Pet Progression & Evolution V1 — authority audit

Baselines: frontend `217ac00b64479dda785a0798784b238a7efb1938` (Reward Experience #375); backend `d14757d683014fc7c61c40fef626f62830f7dd56` (Pet Arena #27). This is a compatibility record, not a balance specification. All costs and target forms shown to players must come from the server's loaded registry.

## XP: one stored counter, multiple award paths

| Source | Active path | What happens |
| --- | --- | --- |
| WebApp Feed and Pet (also canonical Telegram callbacks) | `pet_actions.apply_feed_action` / `apply_pet_action` → final `pets.add_pet_xp` definition | +1 companion XP to equipped pet; level ×20 with rollover and +1 pending stat point per gained level. Separate server cooldowns, 30 s default; use response state rather than a frontend fixed timer. |
| Existing Den training | `alpha_den._grant_pet_training_reward` → same `add_pet_xp` for its accepted trainee | Level ×20. Existing training configurations award 30/45/100 XP, with their existing claim conditions. |
| Telegram daily/legacy Feed callers | `main.py` → `add_pet_xp` | +1 under existing rules. |
| Ranked Pet Arena win | `arena.py` terminal winner settlement → final `pets.award_pet_xp` definition for queued pet | 25 XP base plus integer wager/8. Level ×100 with rollover and +1 pending point per gained level. |
| Shadow Spar | `arena._add_pet_xp_inplace` in existing eligible receipt | Adds XP to that pet, does **not** evaluate level-up. Existing reward gates remain. |

Both helper names are defined twice in `pets.py`; the later definition of each is the exported function. The two names are **not** interchangeable. Example: Lv.1 at 19 XP, +1 through care reaches Lv.2 at 0 XP; +1 through ranked helper leaves Lv.1 at 20 XP. Shadow Spar may leave a stored XP amount past the displayed care threshold. A progress bar should represent its own threshold, not predict a level-up from an Arena receipt. No rate changed.

## State, assets and presentation

- Effective pet stats already incorporate canonical species seed, capped legacy training, allocated points, archetype growth and damped legacy bonuses. Do not substitute raw `stat_bonus` or sum these values again in the frontend.
- Arena passive metadata and costs already live on the server; reuse the existing Arena entry point. Tactical Ops uses the equipped pet's canonical snapshot and its archetype role; Arena passive levels are not Tactical Ops upgrades. Pack Mastery Signature Evolution is a separate progression, not a change to pet form.
- Ownership uses the pet UUID, while species/form uses its catalog key. The free initial `husky` (Husky Pup in the starter flow) is not the purchasable `defaultpup`. Neither an art filename nor a level proves an evolution binding. The supplied production snapshot confirms `defaultpup_pet → default_alpha_pet` and `icywolf_pet → icywolf_alpha_pet`, but contains no `husky_pet` or `husky_alpha_pet` row. No #376 candidate animation is needed to explain or execute a canonical evolution.
- The old evolution candidate copied skills, passive levels, pending/allocated points and legacy bonuses but changed the UUID, switched the equipped slot, replaced base stats, and reset current XP. UUID-keyed mastery, trained/scouting pet references, Echo equipment, Arena tickets and accepted Tactical Ops snapshots must not be silently rewritten or orphaned. Report only the candidate's actual changes, including any real decreases in effective stats.
- Reopening or recovery must display authoritative state without replaying the reveal. No new UI should suggest success before the write is confirmed.

## Evidence boundaries

- This audit read a copy of the production registry supplied by the owner, SHA-256 `340000004d8b8f9c15a7e6fc03909a3b429a08a740766432a1773ba0112d5b76`. It is not bundled, edited or used as live storage. Signed requests exercised this snapshot with isolated seeded pet levels and materials.
- Browser Guest and Telegram signed test identities in isolated QA are not physical Telegram. Controlled screenshots/recordings with fixture costs are not live transactions. No production activation is authorized.

### Production snapshot and static art

| Exact owned type | Catalog relationship | Portrait handling |
| --- | --- | --- |
| `husky` (free Husky Pup) | No path in supplied registry | Existing stock portrait; no borrowed Default Pup art. |
| `defaultpup` → `default_alpha` | Verified in both directions | Local static portrait for both missing stock URLs. |
| `icywolf` → `icywolf_alpha` | Verified in both directions | Keep the working juvenile stock portrait; local static adult fallback. |
| `rustypup` → `rustfang` | Verified in both directions | Keep working juvenile stock portrait; local static adult fallback, not Forge/equip art. |

These four 384px portraits come from the checked supplied master PNGs. No animation, ownership, eligibility or stat is inferred from a portrait. Explicit working server portraits still take precedence. The other missing direct CDN adult portraits are Robo Alpha and Shadow Alpha; use honest fallback unless the right art is supplied.

All 17 catalog links are structurally valid, each with Lv.15 and 50,000 Bones + 500 Scrap + 75 Rune Dust. Signed isolated HTTP ran all 17: 16 settled once under concurrent confirmation with no loss of stable owned ID or attached references; Alpha Spirit (limited preview) is held because `spirit_guard` is not implemented by the existing Arena passive registry. It does not debit. This is not approval to change the passive or release the route.

### Starter proposal (not in this release)

Use the existing dormant Feral identity `husky_alpha`, not paid Default Alpha. Add distinct `husky_pet → husky_alpha_pet` entries only after design and adult portrait approval. Proposed milestone: Lv.5, 400 Bones, 50 Scrap, no Rune Dust or new passive. Keep the default starter grant and adoptable Default Pup unchanged. The isolated signed overlay preserved the equipped ID and attached state, retained level, reset current XP, debited once, and produced the expected real stat changes. It was not written to production or to the supplied catalog.
