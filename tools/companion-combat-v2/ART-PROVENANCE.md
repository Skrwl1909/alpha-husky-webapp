# Frostbound draft pose provenance and rebuild

Original neutral art: checked-in canonical Husky Alpha and Icy Wolf Alpha.
RBF pin trajectories/first four rows: existing companion combat V2 (#388),
reused from its working follow-up without replacing the standing portraits.
No animation used across species or when the canonical art URL does not match.

## Draft visual candidates

The fifth atlas row uses a previously registered canonical recoil frame plus
two source-locked illustrated keys per companion. To explore the missing
posture artwork, OpenAI ImageGen used the existing public game portrait for
each character, not another character/material, an external upload account or
a paid service. Output sheets remain **draft reference**, not canon:
 
- Husky base sheet SHA-256 `a3f1ee2eac693ac3d12fb4fc32745e8430640873328c8993b51a1860e0956e71`.
- Icy Wolf base sheet SHA-256 `fc180de8cc1fcae768ea02e79d86ba12d05a1e351d69f11bf19588bbe558fab6`.

Only the selected lowered brace + settled illustrations are checked in as
registered 192² transparent art sources. The CPU extraction used component-
limited alpha cleanup, local scaling, and published species-specific floor
registration; no portrait translation is used as gameplay animation. The
contact/open-mouth reference remains unshipped (the first plate identity
does not safely interpolate from the canonical head). No extra joint frames
were synthesized between the three distinctly authored keys.

## Rebuild

Run in checkout with Pillow/NumPy/SciPy; no network or GPU:

```sh
OPENBLAS_NUM_THREADS=1 python tools/companion-combat-v2/bake.py > /tmp/frostbound-atlas.json
diff -u tools/companion-combat-v2/manifest.json /tmp/frostbound-atlas.json
```

The builder clips nothing, checks alpha silhouette bounds, verifies registered
KO contact floor alignment, and computes minimum inverse Jacobian of the
existing non-inverted RBF rows. A passing geometry test is not artistic signoff.
Use the existing two-account signed Pack Signal fixture and set
`LIVING_EXPECT_ALPHA_MOTION=1 LIVING_PET_ART_AB=1` with the canonical Alpha test
companions for the visual A/B, immutable tape, and DOM-trigger controls.
No production test, activation or separate gameplay mode is part of this draft.

### Grounded mouth hinge and victory

`jaw.py` annotates each canonical muzzle seam, lower-jaw mask and posterior
hinge at native source scale. It rotates only that jaw cut and paints the tiny
revealed inner-mouth plane; top muzzle, cheek, eyes and coat remain the
registered canon. The available generated full lunge is **not** a runtime frame.
The canonical joint bake maps these layers through the existing braced neck
trajectory. Contact still has the same engine event and frame-5 anchor.
Neutral/recoil/dodge uses canonical source, and victory adds nine planted
lift-and-return keys, bounded by the original alpha/canvas geometry checks.
Victory plays once only when automatic replay reaches a confirmed winner.
Long locomotion evasion, full lunge and additional species remain HOLD.

### Increment: grounded knockout follow-through

- The 7-frame, 24 fps KO row is contact recoil → original brace →
  three local shoulder, ruff, and hip compression frames → newly drawn
  lowered posture → the unchanged final illustration. The settled pose
  still arrives at 250 ms; the 11 replay events, health and result are
  identical to the prior-art control. Starts only for an actual KO, not a
  decision loss, and remains settled. Lite and reduced motion stay static.
- The lowered Husky Alpha and Icy Wolf Alpha keys are opt-in KO-art candidates
  originally drawn with OpenAI image generation using only the existing
  accepted brace and settled frames as visual references. Normalized copies
  retain the original floor (Husky y=175, Icy y=170); original art, contacts
  and neutral identity remain in the repo. No other candidate pose, source
  portraits, or data is rewritten. Registration metadata and SHA256 are
  emitted by the CPU bake. Minimum inverse Jacobian in the planted brace
  transition is 0.8086 for Husky / 0.8211 for Icy; visual QA, not this number
  alone, grades continuity. This is a damped shoulder collapse followed
  by a separately drawn lowered pose, not a physically simulated fall.
- Full lunge and traveling evade remain HOLD. Four-pose experimental sheets
  failed continuity: the Husky's extended key is airborne and does not
  match its support and recovery; the Icy Wolf's body/ruff scale and head
  landmarks drift, and oversized crystals change canonical identity. No
  experimental traveling pose is referenced by the runtime. Use the source
  handoff's independently layered limbs and dedicated recovery keys.
