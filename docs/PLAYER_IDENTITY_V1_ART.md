# Unified Player Identity V1 — approved-source derivatives

## Scope and coverage
Authoritative inventory: `SKINS_CATALOG` in backend `webapp_dashboard.py`,
blob `f9720d39721bf73260fd86e66da2c3e652d87c91`, plus the unequipped Default
identity. Believe Holder uses the default canonical key from
`webapp_supporter.py`; environment overrides and privately issued custom skins
were not inferred from public filenames. Frontend baseline is `5328957f`.

| Equipped skin key | Verified source used for portrait pair | Output |
|---|---|---|
| default | Same art as Lunar Howl; separate equipment key | Shared pair |
| lunarhowl | Approved Signal Atlas face and bust; preserve existing Lunar Howl full-body | Local WebP pair |
| frostborn | Local Frostborn approved full-body | Local WebP pair |
| shardglass | Local Shardglass Ronin approved full-body | Local WebP pair |
| biohazard | Local Biohazard approved full-body | Local WebP pair |
| blue_moon_hunter | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| ghost_ledger_alpha | Catalogue-linked local Ghost Ledger Alpha teaser, already active in Recovery Wheel | Local WebP pair |
| iron_howler | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| vault_warden_alpha | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| dominion_alpha | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| unbroken_alpha | Catalogue default Cloudinary canonical animation with revision, frame 0 | Local WebP pair |
| token_supporter | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| believe_holder | Catalogue default Cloudinary canonical animation with revision, frame 0 | Local WebP pair |
| pack_recruiter | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| raider_warlord | Local Raider Warlord approved full-body | Local WebP pair |
| shardborn_wardener | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| bloodmoon_whisper | Versioned Cloudinary canonical animation, frame 0; invalid placeholder fallback URL not used | Local WebP pair |
| pack_veteran | Versioned Cloudinary canonical animation, frame 0 | Local WebP pair |
| coldncursed_warden | Versioned Cloudinary preview art | No equipped output: authoritative `preview_only` |

Coverage: **18 equipped identity IDs** (the 17 equip-capable catalogue keys
plus virtual Default), **17 distinct visual sets** (Default shares the Lunar
Howl pair). Approved visual masters cover all 18 IDs in the inspected default
catalogue. ColdNCursed Warden is the separate, non-equippable preview. Unregistered MP4 labels such as ASHCLAW, NOMADS_GUARD, X_HOUND,
STORMVAIN, RUINWARDEN, SHADOW_AGENT and MOONLAB_ROGUE did not become playable
skin keys just because they exist in the asset directory. SHARDGLASS_RONIN,
LUNARHOWL and FROSTBORN MP4s are existing presentation assets, not identity
masters for the new compact components. Combat sprites are a **separate**
existing channel and not replaced by portraits for any skin. Shared player
presentation must call the catalogue's normal Full Body and battle contracts;
no inference from skin image to animation compatibility.

## What was changed
Static derivatives only: explicit per-source rectangular framing, transparent
canvas overhang where a safe area was necessary and uniform Lanczos resize.
No mirroring, relighting, repainting, stretch, client-side art compositing, new
rendering dependency or animation. Default/Lunar Howl portrait uses the
approved Atlas imagery; its viewer-left iris is cyan, viewer-right amber,
unmirrored (Howler's right and left, respectively). The existing armor/skin
image is not altered. Other skins keep their source iris/hood/mask details;
in particular none were artificially unmasked or made brighter.

`PLAYER_IDENTITY_V1_ASSET_PROVENANCE.json` lists exact crop rectangles,
source hashes/dimensions/frame counts, the static frame selected, output
hashes and sizes. The browser registry `/js/player_identity_art.js` uses only
local static paths and explicitly known full-body URLs; no CDN download is
initiated by the registry. Large canonical source files remain outside the
new runtime package. Avatar and portrait share no downloaded source at
runtime; each surface should request only its chosen variant.

## Final optical sizing
All 17 visual sets were compared against `19ecfeb` at 24, 32, 40 and 48
actual CSS pixels in the same dark circular housing (Chromium DPR 1). Nine
avatars received tighter square framing from the identical pinned canonical
pixels: Biohazard, Bloodmoon Whisper, Blue-Moon Hunter, Frostborn, Ghost Ledger
Alpha, Iron Howler, Raider Warlord, Shardglass and Vault Warden Alpha. The other
avatars, including unmirrored Default/Lunar Howl, and every larger portrait are
byte-identical. Dark hooded or masked skins keep their approved silhouettes;
contrast was not fabricated by changing eye effects or skin details. Evidence
captures a local avatar component fixture, not authenticated production or S26.

## Character Factory handoff (when new/unknown art is required)
- Exact authoritative equipped skin key and the approved full-body source
  URL/revision and SHA-256. Include any authoritative aliases deliberately;
  do not derive an alias from a nickname, path substring or display name.
- Canonical front/three-quarter, neutral clear read, both ears/hood within
  outline; include the canonical mask, facial details and chest/shoulder
  markings appropriate to that skin. Keep orientation and asymmetrical
  details intact. If the full-body source cannot produce a clean face,
  supply approved clean ≥512×512 head master and ≥768×960 bust master,
  alpha backgrounds preferred. Do not use a faction/companion asset as a
  substitute or invent missing facial details.
- Export static RGBA WebP avatar 128×128 (target ≤15 KiB) and portrait
  256×320 (target ≤35 KiB). Keep ears and eyes legible inside the central
  circular safe area at 24–48 CSS px; retain shoulders and identifying
  armor in bust at 112–160 CSS px. Check flat dark navy and light contrast,
  no letters/badges baked in, no image transforms in the consumer beyond
  aspect-preserving fit. Overlay frames belong to the component, never the art.
- Supply optional authored combat manifest through the existing Tactical Ops
  Character Factory contract independently. Static identity art does not
  enable combat frames, equip a skin, authorize a grant or alter snapshots.
- Validate pinned source/output hashes and one head/portrait at actual
  mobile size; use a neutral fallback if approval or asset truth is unknown.
  Historical records without recorded skin identity stay neutral. Do not
  project a current skin retroactively into archived battles.

## Reproduction
Use Python 3 + Pillow (development only). Place canonical CDN masters in a
local directory named by source URL basename; obtain them only from the
catalogue URLs recorded in the provenance JSON. Run:

```sh
python3 tools/build_player_identity_art.py --masters /path/to/pinned-masters --out /tmp/identity-rebuild
python3 tools/build_player_identity_art.py --verify-only
```

The builder refuses unpinned source bytes. Pillow/libwebp encoder versions
may change compressed bytes; the verification command checks the committed
production files, not unreviewed rebuilds. Compare the rebuilt output and
review visual framing before intentionally updating any pin. No updater
downloads masters or runs during WebApp boot.
