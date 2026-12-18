# Frostbound Ring V1 — Final Premium Polish

**Local candidate only**, built on Frostbound `63a8b8539dd45988258ddc749846317c1fb404cd`.
Release order is unchanged: first publish and verify exact Identity FE
`4eebee4bbf58a2eb5908f45134c59f4236730fc7`, independently install/verify its
approved additive backend, and complete authenticated S26 acceptance. Only then
reconcile this frontend candidate onto accepted main, repeat narrow checks, and
ask for separate Frostbound GO. The prior Frostbound and Identity refs stay fixed.
The rollback anchor for a future Frostbound release is the accepted Identity
frontend deployment; leave the Identity backend and player data in place.

## What changed

- **Hall of Champions:** more room and light for full companion silhouettes on
  existing podiums, with separated place, points and owner plates. Long names
  stay on one line with an ellipsis when needed; full labels are retained.
  No fabricated champion/owner art for legacy data.
- **Battle Lobby:** one clear Find opponent action immediately after the
  companion; status sits beneath it. Existing ranked, live, practice,
  reconnect, unavailability and empty flows are unchanged.
- **Rival preview:** the equipped companion and rival share the same stage.
  Only portraits with an established native direction are flipped to face in;
  unknown assets keep their orientation. Named eligibility and owner badge
  gating are unchanged. Preview performs no battle-start request.
- **Results:** distinct ornamental treatments for confirmed Victory, Defeat
  and Draw; draw needs no additional image. Same receipt text, HP, authoritative
  rank deltas, earned rewards, Mastery, replay and post-battle actions.
  No guessed winner, payout or rank; no added animations or input delays.
- **Shared surfaces:** coherent controls, borders and status treatments.
  No new/modified image files, libraries, API routes or backend files.

## Local evidence and image decision

Run the existing Arena entry point with deterministic browser fixtures:
```bash
node tools/verify_frostbound_ring_premium_assets.mjs
CHROMIUM_EXECUTABLE=/path/to/chromium FROSTBOUND_CAPTURE=/tmp/frostbound-views node tools/verify_frostbound_ring_premium_browser.mjs
CHROMIUM_EXECUTABLE=/path/to/chromium FROSTBOUND_DUEL_BASE=63a8b85 FROSTBOUND_DUEL_SHOTS=/tmp/frostbound-duels node tools/verify_pet_arena_frostbound_duel_browser.mjs
```
Evidence includes 320/390/430 CSS px, both Lite and Standard, Reduced Motion,
all three outcomes, and practice. Counts are unique successful image response
bodies, not total HTTPS transfer or decoded memory. Animation atlases stay
off in Lite/Reduced Motion. The unchanged full-resolution floor is already
deferred until replay; the two-companion preview reuses portraits already used
elsewhere. Hardware performance and authenticated owner acceptance were not
tested locally. The disposition of every runtime image and its exact hash is
in `FROSTBOUND_RING_PREMIUM_V1_ASSETS.json`.

The original incremental 132,414 B over Identity V1 is the existing kit,
not a cost from this polish. 74,102 B is the 627×364 lobby scene. Re-encoding
from the approved WebP traded fine ice/wolf detail for only ~6–13 KB. Six
lossless graphics offered 1,118 B of pixel-equivalent savings in the tested
encodes. Kept the exact approved assets; no extra network load or lower-quality
Lite variants.

| Local matched path | 63a8b85 | Final polish |
|---|---:|---:|
| Cold lobby, all widths/modes | 159,042 B | 159,042 B |
| Full journey, Lite or Reduced Motion | 780,736 B | 780,736 B |
| Full journey, Standard without Reduced Motion | 1,666,830 B | 1,666,830 B |

The journey includes three champion portraits, My Companion, a named and
anonymous preview, History, and all three verdicts. Standard requested the same
two existing atlases. Runtime changes add 1,744 B of combined gzip (stylesheet,
Arena JS, loader, index). Cold click-to-visible fixture samples were variable
(101–224 ms before, 96–151 ms after); this is not a latency or device-FPS claim.
Matched request bodies and receipt text, HP, stage geometry and replay
controls passed. No mutation was observed on the matched browse/preview/replay
journey. Targeted live/legacy, fallback, orientation and motion regressions
are in the evidence package.

## S26 Telegram Mini App: short acceptance

Do this **after Identity has passed** and Frostbound has its own authorized
release. No new or paid battle required.

1. Open Battle and My Companion normally and in Lite. Companion should be the
   first visual read; Find opponent must be obvious. Check touch navigation
   and no clipping while scrolling on a real Telegram viewport.
2. Open Hall. Compare all three available companion podiums and readable owners
   and scores. Preview a named rival, then an anonymous one; only the named path
   may show an existing owner badge. Check any displayed challenge restriction
   and back navigation; do not press Start.
3. From Battle History load settled Victory, Defeat and Draw replays where
   available. Confirm readable outcomes, correct HP/animation/rank/reward, and
   replay/return/rematch access. No invented payout for missing data or draw.
   Confirm Reduced Motion still keeps all outcome information. Mark unavailable
   existing replay types untested instead of starting another duel.
