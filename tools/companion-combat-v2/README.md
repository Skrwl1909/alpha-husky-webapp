# Companion Combat Experience V2: art pilot

Scope: **Husky Alpha (husky_alpha) and Icy Wolf Alpha (icywolf_alpha) only.**
No species, identity, stats, balance, HP, passives, rewards, replay clock or queue
logic changed. This branch is a candidate for visual review, not automatic rollout.

## Animation quality gate

* **Idle:** separately keyed head, subtle thorax compression and tail motion.
  Husky reads alert with a freer tail; Icy Wolf reads lower and more collected.
* **Attack:** planted braced snap, with anticipation, neck-driven contact and
  recovery (10 authored frames at 24 fps). The jaw stays closed; this does not
  invent a second strike or change a replay event.
* **Hit:** head recoils while ribcage takes weight. **Dodge:** downward withdrawal,
  not a hop or full body slide. Four paw contact pivots stay in place throughout.
* **Passives:** faint hot Blood Rage and cool Void Howl floor rings only on the
  side associated with a confirmed event. Existing exact icons/log remain.
* **HOLD: a collapse / KO pose.** Retain #385's still defeat indication. These
  portraits don't contain occluded belly, upper hind leg and rear shoulder
  pixels. For real authored KO, request kneel/initial weight loss and separate
  settled silhouette, identical artwork viewpoint and registered floor. For
  a bigger jumping attack request jaw/mouth interior, closed/open muzzle,
  unobstructed shoulder segments and bent-far-leg support frames. A full
  portrait transform or crossover to a visually mismatched master fails this gate.
* No walk, juvenile, atlas-archetype swap or global Pet Motion V2 rollout.

## Build and verify

The offline bake uses the registered approved source textures, hand-placed
rigid head pivot and local deformation field, pinned paws and authored
single-silhouette trajectories. It takes its narrow stationary constraints
from Pet Motion V2.1. No full-portrait key crossfades; no rejected motion clips
from #376 were imported. Locator validation rejects clipping or low Jacobian
(inverted/collapsed contours). The visible result still requires human review;
non-inverted pixels are not proof that anatomy looks convincing.

```
OPENBLAS_NUM_THREADS=1 python tools/companion-combat-v2/bake.py > /tmp/companion-bake.json
diff -u tools/companion-combat-v2/manifest.json /tmp/companion-bake.json
npx playwright install chromium
node tools/companion-combat-v2/verify.mjs
```

Python bake uses NumPy, SciPy and Pillow on CPU. Browser verify requires full Git
history containing 666dc6d2. COMPANION_MOTION_REVIEW=/tmp/arena-review opt-in
captures 390 px A/B frames. PET_ARENA_CHROMIUM is an optional executable override.

The fixture is the exact observed 10-event replay from the pinned BE #28 engine
scenario already used to review #385. It is isolated from real accounts. Local
HTTP fixture returns the replay from the existing read route; all write endpoints
are rejected. CI verifies actual click-through, per-event HP/log/receipt parity,
same final KO, no mutating calls, reduced/Lite/asset-error modes and actual replay
animation dispatch. It does not attest to live settlement, Telegram device
performance or player sentiment.

No transfer outside a duel, none in Lite or reduced-motion mode, and no atlas
mounts for unknown/noncanonical art. Both atlases together are **586,046 bytes**
compressed, ~11.25 MiB RGBA decoded. Runtime is the existing PetSprite canvas
with opt-in per-clip frame counts and lazy paint. Mid-replay preferences fall
back to canonical art; hidden/offscreen renderers pause. No app dependency added.
Review on physical Telegram before considering rollout.

## Follow-up: contact timing only

The hit target holds its authored neutral cell for four frames so the first
recoil lands with the attacker's contact by design (frame 5 at 24 fps, about
208 ms into the visual beat). Evasion already leaves sooner and is unchanged.
This is an opt-in read of the same atlas cell, not a new timer, atlas, hue or
rule. Confirmed HP, log and passive cues still update at the existing replay
event. More expressive attack/evasion and true KO remain HOLD. See
[registered source pose brief](POSE-HANDOFF.md).
