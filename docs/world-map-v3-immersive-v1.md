# World Map V3 · Immersive Experience V1
## Scope
Independent frontend-only follow-up to World Map V3 #390, based on FE #391 merge `1a20cf6c737e17e9a56b3d01b5a9850824d4dda9`. No backend, economy, player save, map geometry, new assets, dependencies, or native router changes. Existing production asset geometry, 24-view regional atlases, and real V2 fallback remain intact. The standalone art viewer keeps its diagnostic controls.
## Play
- Tap a region on the world, then tap a landmark to inspect it. Quickly tap the same marker again to enter. **Enter** is the alternative for keyboard, assistive controls and slow taps.
- Drag anywhere on the regional artwork, including from a marker, and pinch to zoom. A cancel, movement beyond 12 CSS px, pinch, another marker, or a 380 ms timeout cannot complete a double tap. A successful dispatch still uses the existing single-flight native router.
- Reset restores the view; +/- supplement pinch. **Places** lists the current region's markers. **Intel** reveals companion, Pack Mastery and mission history only when opened. Return to the Frontier to use **Map V2**.
- Confirmed closed locations stay visibly locked and cannot Enter. Unknown state is not treated as a new permission; the native router still decides eligibility. An unsuccessful native route remains on the map. Back dismisses Intel/Places/inspection first, then returns to the world and finally closes the map.
- Presentation takes the full available map viewport; the native dock remains outside it. Extra Telegram chrome insets are calculated after accounting for space the parent already reserved. Reduced motion and Canvas2D atlas memory/pixel limits are unchanged.
## Verification
```sh
(cd world-map-v3/24v-rc1 && sha256sum --strict -c ../../docs/world-map-v3-runtime.sha256)
node tools/verify_world_map_v3_game_session.mjs
node tools/verify_world_map_v3_native_browser.mjs
node tools/verify_first_session_atlas_map_browser.mjs
```

The native test runs the actual War Table-era app shell and same-origin production renderer with controlled HTTP responses. It does not run a live Telegram account. Cases cover mobile 320/390/430, 844×390 landscape, simulated Telegram fullscreen insets, CDP rotation/pinch/tap versus drag over a marker, unobstructed native navigation and actual native Forge/World Exploration handoff, keyboard alternative, V2 query/kill/failing-asset fallback and a delayed embed. See immutable CI and external before/after proof for the release candidate. Production CDN verification and physical Telegram remain independent gates.

One controlled 390px Chromium sample (#390 → candidate, normal motion): map mount 2.13s → 2.18s, tap to first Citadel artwork 1.04s → 1.02s, map requests through Citadel 41 → 38. The larger canvas expands 358×482 → 378×732 logical pixels; 27 paints in a ~1.75s steady sample in both variants, p95 animation-frame spacing 16.8 → 16.7ms. This is a smoke sample, not device performance or network guarantees.
## Rollout / fallback
Runtime and map-host cache keys use `immersive-v1`. For an individual fallback select **Map V2** or open with `map_v3=0`. V3 failure automatically restores the native V2 map. Emergency global rollback: revert this presentation PR; emergency V3 disable still uses the existing `WORLD_MAP_V3_RELEASE` switch plus a cache-key bump. Neither procedure requires a backend restart.
