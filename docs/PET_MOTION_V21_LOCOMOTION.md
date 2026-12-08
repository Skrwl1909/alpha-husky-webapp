# Pet Motion V2.1: Default Pup locomotion quality gate

**HOLD.** The articulated study is better than the V2 pixel-displacement trial and has mathematically planted contact targets in constant horizontal travel. It is **not** a production walk asset for the existing map tween. This commit does not register a new Walk strip or touch a runtime file. The three juvenile Idle clips, fallback, and held evolved bindings in #376 are unchanged.

## What was tried

- Exact juvenile master and supplied pose references; no generated replacement and no crossfade of full silhouettes. The original alpha-cleaning and catalog artwork are retained. Art SHA-256 for the ZIP used: `670b7dade60518690ac7f174e35df095c8cc9e375f1e390ae45055d06200a612`.
- Independent head, torso, tail, and four perspective-aware leg masks. Each leg has a proximal joint, elbow/hock and ankle (proxies for its projected bones), and a separately oriented foot in a continuous piecewise skin mesh. Pivots were authored against the source silhouette. Upper overlaps are hidden under torso or adjoining fur, not replaced with a whole pose. The first rigid-cut attempt exposed joints and duplicated paw edges; the shared-joint skin mesh makes movement more coherent.
- Authored lateral sequence (near fore → far hind → far fore → near hind, with each leg's swing following a 69% stance). At least two stance paws in all 32 sampled frames. A planted ankle moves backward relative to the body at the same speed as the body's forward track; the result is stationary in map space on the horizontal test track. Hip oscillation is independent of contact.
- With 36 rig px/cycle, a 192 px frame and a 44 px drawable interior, the map stride is **8.25 CSS px/cycle**. A 1.65 Hz review pace travels ~13.6 CSS px/s. At full precision the stance targets have 0 px horizontal/vertical drift during same-support frame pairs. That number is for the **ankle pivots**, not a proof of photometric every-pixel stability. Nearest-frame playback can add up to one 32nd of a stride (~0.26 CSS px), before whole-pixel display rounding.

## Actual map gate

The check runs the unmodified `WorldExplorationPath.renderRoute` with Pack boundary → Carrier trace geometry (1725,1175 → 1870,1020), canonical World dimensions 3200×1800, and its actual 46 px marker and 0.82 s eased tween. It uses a local fixture, not a live progression event. No physical Telegram test.

| Viewport | Projected travel | Cycles/s required, average | Observed peak equivalent* |
|---:|---:|---:|---:|
| 320 | 21.22 CSS px | 3.14 | ~11.8 |
| 360 | 23.90 CSS px | 3.53 | ~12.2 |
| 390 | 25.85 CSS px | 3.82 | ~14.0 |
| 430 | 28.53 CSS px | 4.22 | ~22.8 |

*Peak sampled over a two-frame window on the local Chromium run; timing dependent. The average does not depend on sampling jitter. Even horizontal-only phase matching in the video leaves the diagonal component uncorrected.*

At full size the visible remaining anatomy gap is around the rear ankle at toe-off: the shadow-side hock/cuff is simply not visible in the source, so the skin mesh pinches where the lifted toe should roll. At map size the larger problem is timing: feeding route distance straight into the frame cursor creates an unnatural burst, while keeping constant cadence causes sliding. Neither is a reasonable production default. Do not roll out this rig to the other forms or author downstream live clips against a rejected leg standard. Keep the existing static travel fallback.

The lowest-risk next experiment is a **presentation-only** route preview at controlled visual cadence: derive the phase from projected motion, include vertical compensation for diagonal travel (or use appropriate authored directions), keep authoritative checkpoint timing unchanged, snap or fall back immediately if the marker is not visible or play must finish before a route update. Compare that with merely settling into Idle at the destination. No state or economy work is needed.

## Precisely what to ask from the artist

- **Master:** 1024×1024 (or larger) layered PSD or registered transparent PNGs from the same juvenile three-quarter view. Fixed lighting, relative sizes, feet and registration; no shadow baked into the cutouts. Keep the current muzzle/flank/eye art. Layers at shared canvas coordinates: clean torso/neck with chest behind head; head with separate ears only if needed; tail plus tail root; LF/RF/LH/RH with upper, foreleg/hock and paw. Keep near/far markings and the same four paws. Supply ~30–45 px overlap above limbs at 1024px, especially under both hind hocks, and extend each paint surface through the occlusion. No extra visible fur outline at internal cuts. Label near vs far explicitly.
- **Most valuable missing patch:** near hind ankle/hock and far hind ankle/shadow side through toe-off. Supply one bent-hock and one clean planted reference per hind leg, heel/paw pads matching the master. A larger whole-body re-render does not solve this.
- **If handing off poses instead of a rig:** same canvas and camera; 8 ordered keys across one loop (four touchdowns and four opposing passing/toe-off poses), with marked ankle centers/pads, floor line, root, and sequential world contact location. Include a frame with the rear leg clear of the torso, not merely the two silhouettes Walk A/B. Keep all body masses and limb count stable.
- **Only after the walk passes:** Attack needs windup, loaded support, contact and recovery (one contact pose with aligned frame anchor); Hurt needs recoil, braced catch and recovery; Victory needs ready, focused lift and settle; Defeat needs collapse support, low transitional silhouette and settled pose. Same layers/camera/anchor and no unrelated form changes. Event timing will come from existing authoritative replay, never from art.

## Reproduce

```sh
CHROMIUM_PATH=/path/to/chromium node tools/verify_defaultpup_walk_map_v21.mjs /tmp/defaultpup-gait
python tools/produce_defaultpup_gait_v21.py 'AH_DEFAULT_PUP_PUP.zip' /tmp/defaultpup-gait \
  --film --map-image /tmp/defaultpup-gait/map-underlay.png
```

The comparison includes the rejected V2 motion trial (not enabled in the game), the layered loop at target cadence, slow motion with green planted/amber swinging foot targets, the existing marker size, and the original accelerated map movement. Generated sheets and cutouts are review-only. No deploy/merge or live evolution bindings.
