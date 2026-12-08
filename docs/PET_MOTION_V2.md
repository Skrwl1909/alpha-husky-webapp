# Pet Motion V2 | Frost & Ember

**Status: HOLD for release.** This draft shows motion only where the supplied art supports a stable, reviewable result. It does not ship a complete animation library or activate any evolved appearance. Base: main `217ac00b64479dda785a0798784b238a7efb1938` (#375). Runtime uses the shared PetSprite path from #373; the pilot PR is unchanged.

## What is in this draft

| Kit | Idle | Sleep | Walk / Attack / Hurt / Victory / Defeat | Identity |
|---|---|---|---|---|
| Default Pup juvenile | Draft, visible in existing UI | Preview only | HOLD; first movement attempts retained only in art QA | `defaultpup`, not `husky` |
| Default Pup evolved | Art review | Art review | HOLD | No live binding |
| Icy Wolf juvenile | Draft, visible in existing UI | Preview only | HOLD | `icywolf` |
| Icy Wolf evolved | Art review | Art review | HOLD | No live binding |
| Rusty Pup juvenile | Draft, visible in existing UI | Preview only | HOLD | `rustypup` |
| Rusty Pup evolved | Art review | Art review | HOLD | No live binding |

All six ZIPs and 12 PNG hashes checked; `PET_MOTION_V2_SOURCE.json` records exact provenance. No input pixels were regenerated, recolored or illustrated. Near-silhouette alpha fringe is preserved; detached residue is removed. Idle uses form-specific local deformation of the original texture (ear/head/body/tail controls, pinned floor). Sleep preserves the supplied resting pose and adds subtle localized movement. No live source supplies a sleep event. No animation is created by scaling the whole pet.

First Default Pup gait trials had recognizable cadence but the paws still read as sliding and flexed instead of exhibiting convincing joint transfer. The supplied Walk A/B show distinct occlusion and paw angles; whole-pose crossfades would add double limbs or make them disappear. Attack, Hurt and Victory tests on the neutral master do not reach the character of the reference poses. Defeat is a held author reference frame, not a transition. The next art requirement is overlapping transparent part layers or physically compatible in-between poses; do not propagate the unapproved movement rig to five remaining forms. Existing Arena feedback and map movement remain for clips on HOLD. Arena replays read the same confirmed tape; no HP, result or write path changed.

### Server identity

The private backend's `pets.py` adoption price table and catalog confirm the three juvenile keys. Display name, level and image are **not** identifiers. Exact base `_pet` aliases follow the backend convention, and conflicting explicit species fields cancel local animation. _All_ evolved bindings remain gated: in server code `can_evolve_pet` loads `ALL_ITEMS[f"{pet_type}_pet"]["evolution"]["to"]`, looks up the target in that same registry, and stores the normalized target type on the new pet. The deployment's `all_items.json` is not in either available checkout (the isolated fixture contains only an empty registry). References in stats/archetype tables do not prove a specific evolution target. To close this gate, retrieve the three source records showing `evolution.to` and the three corresponding target records, with canonical `evolved_from` and image references if present. No player data, token, or full database is needed. Independently review the Rusty candidate: the relative silhouette can read younger, not more mature.

### Runtime

Adoption catalog static; open one detail to load one atlas. My Pets follows active record; Armory follows equipped record. World Map uses static route motion if Walk unavailable; the new pose is Idle only at a valid checkpoint. Arena lobby can preview Idle but confirmed-duel stage retains existing presentation. Tactical Ops remains unchanged; its frozen companion contract is insufficient to bind these forms. Removed/offscreen/hidden elements stop ticking; reduced motion and lite mode show optimized static masters without an atlas request. Sheet failure falls back; a failed new master tries original art where present. No assumptions from empty/failed backend responses. No gameplay, evolution, passive, economy, API or checkout change.

Default/Icy/Rusty runtime atlas sizes: **53,980 / 47,976 / 66,420 bytes**, static: **11,468 / 10,022 / 13,634 bytes**. Eight 192×192 frames per strip; one decoded strip about 1.13 MiB RGBA. No atlas request on Adoption gallery. Local loopback Default transfer 3–4 ms (not mobile network speed or physical device measurement).

## Reproduce

Development-only Python with Pillow, NumPy, SciPy; FFmpeg only for video. No GPU, runtime dependencies, generation services or source archives in the game bundle.

```sh
python tools/produce_pet_motion_v2.py PATH/ZIP PATH/checkpoints/AH_DEFAULT_PUP_PUP/checkpoint --rig tools/pet-motion/defaultpup-v2.json
# Repeat in order using the corresponding authored JSON for each source kit.
python tools/export_pet_motion_v2.py PATH/checkpoints
python tools/verify_pet_motion_v2_atlas.py
python tools/preview_pet_motion_v2.py PATH/checkpoints review.mp4
```

Each form's fingerprint includes ZIP, authored rig and pipeline code. Its checksum manifest is atomically updated only after extraction/atlas export. A valid checkpoint skips expensive re-export; missing/corrupted output forces rebuild. Preview atlas JSON uses the existing frame/clip contract and does not register assets in the app. This process does not automatically approve a new form for runtime.

QA uses the real frontend components with isolated catalog/duel responses and an opt-in image comparison against the existing Icy Wolf CDN asset. Raw public `defaultpup.png` returned 404 in this check; no other asset posing as its original. Chromium widths 320/360/390/430: one atlas on detail, active/equipped selection, no cross-form fallback, reduced motion, lite mode, forced load failure, exact existing duel HP/result, no write calls. This is not a live fight, progression mutation or physical Telegram test. Historical #373 animation path (legacy numeric rows, held one-shots, offscreen/error, real consumers with read-only fixtures) remains tested separately.

**Acceptance gate:** Review the six forms and HOLD clips in private art review; confirm authoritative source/target rows, complete locomotion and authored event poses, repeat regression and physically check the existing Telegram Mini App. Rollback before release is dropping this draft; after any future approved deploy it is the preceding frontend build, without save changes.
