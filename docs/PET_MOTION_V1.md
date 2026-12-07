# Pet Motion V1 — Rusty Pup
Base: `2756ed27` (Frost & Ember #372). One frontend pilot. No game-rule, server, or result change.

## Pilot and pipeline

Rusty Pup (`rustypup`, registry alias `rustypup_pet`) is a standard early adoption (150 Bones in the current catalogue) and previously had no server-listed sheet. Confirmed canonical 1024×1024 transparent illustration from the existing Cloudinary pet catalogue. The cheapest Husky is not replaced or implicitly assigned any sprite. Existing Howlbyte, Dark Husky Pup and Dark Husky Alpha sheets keep their numeric row format and rules.

The rig keeps the original lenses, scratches, plate colors and silhouette. Its ten hand-masked parts have separate pivots, foot trajectories and articulated shoulders, head and tail poses. Attack has separate wind-up, contact and recovery; Hurt recoils and closes the apertures, Sleep tucks the head, Defeat loses lens illumination and folds down. The atlas stays grounded at y=176 (0-based frame coordinates, within 1 px at alpha >22). Alpha padding is preserved on all sides. A 192×192 crop at native size is intentional; the 1536×1344 WebP has 54 used frames across seven rows. Rusty naturally faces left. The active arena side determines facing without changing any underlying pet.

Reproduce on CPU with Pillow 13.0.0 (local encoder webp version can affect byte-for-byte output) and optional FFmpeg for the A/B video:

```sh
curl -fL 'https://res.cloudinary.com/dnjwvxinh/image/upload/pets/rustypup.png' -o /tmp/rustypup.png
python tools/produce_pet_motion.py /tmp/rustypup.png
python tools/verify_pet_motion_atlas.py
python tools/preview_pet_motion.py /tmp/rustypup.png /tmp/rusty-pup-ab.mp4
```

`tools/pet-motion/rustypup.json` contains the source SHA256, mask vertices, pivots, clip metadata and action key poses. Generator rejects a changed original. The secondary-motion channels for Idle, Walk and Sleep are deterministic. A new pet needs its own part masks, gait and key poses, and a real visual review; do not copy this skeletal shape or add catalog entries before pilot acceptance. No generation code or bulk source art is downloaded at runtime. The atlas is fetched only when a matching sprite is visible and motion is enabled. Reduction of motion, invalid sheet or errors keep the static pet.

## State mapping and scope

| Surface | State source |
|---|---|
| My Pets | Existing active-pet presentation uses Idle; inventory list stays compact. |
| Adoption | Existing art/detail component; Idle and user-initiated cosmetic Walk preview. No adoption action inferred. |
| Armory | Idle on confirmed equipped profile; keeps existing static art until the sheet is ready. |
| World Exploration | Idle for selected scout. Walk during an actual projected checkpoint change. Reduced motion follows the static route presentation. |
| Pet Arena | Actual replay events determine Attack, Hurt, Victory and Defeat. Recorded dodges are not hits. Skip applies only the existing result and selects a held terminal pose for a bundled actor. No synthetic damage; no rule, reward or request change. |
| Sleep | Preview only. There is no authoritative sleeping state exposed by these surfaces. |
| Tactical Ops | Audited, unchanged. Frozen combat companion data carries instance ID, display name and art; no immutable catalogue species key in that view. No name or art-URL matching. Uses the current battlefield presentation. |
| Legacy Arena Pixi | Not loaded by the current page. No parallel implementation. |

## Verification and rollback

- `tools/verify_pet_motion_atlas.py`: metadata, size budget, ground contact, alpha padding, distinct poses.
- `tools/verify_pet_sprite_renderer_browser.mjs`: exact identity, legacy metadata, decode/error fallback, one-shots and held frame, offscreen and detached handling, reduced motion.
- `tools/verify_pet_motion_integration.mjs`: actual affected UI with isolated read/receipt data; no production mutations or physical Telegram tests.
- Existing Arena, War Table, Armory and First Session regression checks are still required. The historical release proof runs on its original pinned tree.
- Before accepting, review A/B and physically try Rusty in the existing Telegram: open My Pets and Armory, move the assigned scout one checkpoint, watch a duel then skip one. Check motion readability and return navigation. Physically verify reduced motion on a supported device.
- Frontend rollback is the preceding accepted FE deploy/revert. No migration or save cleanup.
