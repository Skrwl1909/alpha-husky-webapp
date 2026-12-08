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
- Ownership uses the pet UUID, while species/form uses its catalog key. The free initial `husky` (Husky Pup in the starter flow) is not the purchasable `defaultpup`. Neither an art filename nor a level proves an evolution binding. The test catalog has `defaultpup_pet → default_alpha_pet` and `icywolf_pet → icywolf_alpha_pet`; those are **fixture relationships**, not production verification. No #376 candidate animation is needed to explain or execute a canonical evolution.
- The old evolution candidate copied skills, passive levels, pending/allocated points and legacy bonuses but changed the UUID, switched the equipped slot, replaced base stats, and reset current XP. UUID-keyed mastery, trained/scouting pet references, Echo equipment, Arena tickets and accepted Tactical Ops snapshots must not be silently rewritten or orphaned. Report only the candidate's actual changes, including any real decreases in effective stats.
- Reopening or recovery must display authoritative state without replaying the reveal. No new UI should suggest success before the write is confirmed.

## Evidence boundaries

- Repository source and isolated runtime results can establish code behavior, not current production catalog contents. Production registry is not tracked at the repository root. Obtain the exact runtime rows (source plus target) before making any claims about live eligibility or binding new evolved artwork.
- Browser Guest and Telegram signed test identities in isolated QA are not physical Telegram. Controlled screenshots/recordings with fixture costs are not live transactions. No production activation is authorized.

### Verified art for QA and registry gaps

| Identity | Stock CDN as resolved by existing type serializer | Evolution evidence |
| --- | --- | --- |
| `husky` (starter Husky Pup) | 200, 1024² established stock portrait | No source entry in this fixture; do not attach a paid Default Pup path. |
| `defaultpup` (adoptable Default Pup) | Direct type-derived URL 404 | Distinct juvenile master exists. In fixture only: `default_alpha_pet`; its direct type-derived URL 404. |
| `icywolf` | 200, 1024² established stock portrait | Fixture only: `icywolf_alpha_pet`; direct target URL 404. |
| `darkhuskypup` | 200, established stock portrait and existing PetSprite identity | Fixture: `darkhusky_alpha_pet`; both stage portraits available, practical isolated QA case. |

Candidate master art depicts visibly different adult proportions and silhouette. Its visual suitability does not prove an identity mapping. The WebApp should use explicit server-resolved catalog art and retain an honest fallback if absent, never substitute the juvenile image as the evolved form.
