# Alpha pair combat motion: source pose handoff

**Scope:** existing Pet Arena replay, Husky Alpha and Icy Wolf Alpha only.
Not Tactical Arena. Do not add new species, passives, attacks, lore or stats.
Keep canonical body, coat marks, eyes, ears, muzzle, tail and proportions: use
the checked-in **husky_alpha.webp** and **icywolf_alpha.webp** in
**images/pet_progression/v1/** as the locked neutral views. The checked-in bake
manifest records their hashes; no source portrait or costume gets replaced.

## Deliverable: four missing beat-pairs per companion

Deliver same-camera, transparent source PNGs registered to a square
1536 × 1536 canvas. Artwork can remain side/three-quarter facing left; the
existing duel renderer mirrors the other side. Keep camera and body scale
equal to neutral. Don't crop around each pose or move the whole sprite to show
travel. These are source key poses, not a request to draw an entire atlas.

| Beat | Source poses to deliver | Required visible anatomy |
|---|---|---|
| ATTACK | 1. Loaded stance, jaw just open; 2. Forward contact, near front paw grounded and far shoulder readable. | Matching muzzle profile, separate lower jaw/inner mouth, far shoulder/front leg beneath ruff, flexed rear hock. No translation of one neutral portrait. |
| HURT | 1. First visible contact recoil with near forepaw planted; 2. Catch/recovery before neutral. | Clear weight into the rear legs, flexed distal joint, ruff still attached, neck under jaw preserved. The attacker reaches contact before the target flinches. |
| DODGE | 1. One grounded avoidance pose with weight to one side; 2. Recovered stance. | Far foreleg and planted support paw visible, hips counterbalance chest, long Icy Wolf ruff does not stretch, Husky curl stays curled. Show directional avoidance without a jump or fade. |
| DEFEAT | 1. Weight loss, forelegs coming down; 2. Settled side/low-contact silhouette. | Grounded chest, supporting joints plausibly folded, overlapping belly/paws/far hocks backed with real artwork. No wound/blood or closing the eyes on a still-standing pet. |

For each authored PNG, deliver an editable layered file or transparent layers
registered to the full canvas: head (separate jaw and mouth interior for attack),
neck/ruff, torso complete behind all limbs, tail plus root, near/far foreleg
and near/far hindleg, each with upper/lower/paw subdivisions. Carry original
paint through occlusion with ~45 px of hidden overlap, including far shoulder
behind mane and near/far hock. Avoid black strokes at masked cuts. Layers
preserve underlying surface color/lighting. No floor, shadow, frame, glow or
passive mark baked into the pet.

Include a small JSON/list per key with head neck pivot, shoulders, hips,
elbows or hocks, ankles, paw contact centers, floor line and which paw bears
weight. Mark an intentionally lifted paw separately. The starting view's
vertical contact reference is around 90% of Husky's master height and 85% of
Icy Wolf's, not a shared floor in the unregistered source canvases. Normalize
the source layers to the respective existing registrations before motion
baking; preserve the render-time floor and camera.

## Review gate before activation

1. Check silhouettes against each neutral on dark and light backgrounds;
   compare stripe/coat continuity and all visible paw shapes frame to frame.
   No extra limbs, inflated skull, stretched joints, doubled outlines, visible
   internal alpha seam, or invented art on the opposite side.
2. Place on Frostbound Ring at actual 390 px stage size and slow playback with
   the authored floor/pins visible. A planted pad cannot slide during a contact
   interval; max drift <= one atlas pixel (not just a fixed joint marker).
3. Compare in isolate first, then one same recorded hit/miss/KO A/B. Distinct
   poses must read without the existing word caption. Evasion happens before
   visual contact; recoil happens at contact; sustained KO remains settled.
   No new trigger or change to the receipt, HP, log or replay clock.
4. Verify the physical Android Telegram Lite and reduced-motion modes. These
   stay on canonical portraits. Missing/unloaded layers/atlases fall back;
   never substitute art from another species. No gameplay enablement until GO.

**HOLD remains closed:** full lunge/jaw opening, moving evade and true collapse
must remain out until those source keys pass. The existing braced pose pilot is
not promoted to complete animation. The new on-hit release cadence on the
current atlas only reuses known pixels and requires no extra asset bytes.
