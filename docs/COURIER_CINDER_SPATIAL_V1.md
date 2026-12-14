# The Courier: actual spatial renderer, draft only

The only opted-in encounter is Dead Relay → The Courier. Compare against #432
(A, fixed overhead) and #434 (D, old board plus cinematic camera). Do not merge
this branch or its parents to turn on the candidate.

## Code reuse and assets

- Cinderbanner commit `a3da16da3c180ac66467b0dfd149ec9ac909764c`,
  [MIT](third-party/cinderbanner.MIT.txt): `terrain.js` quad batching and vertex
  material attributes; `camera.js` orthographic look-at basis and screen
  framing; `lighting.js` directional basis and tight light-space shadow
  fit; `sprites.js` camera-facing geometry with feet pivot and mip-free
  multiply contact shadows. These pieces run in the actual Three.js scene.
  The environmental set and the map/data boundary are original Alpha Husky work.
- Three.js 0.180.0, [MIT](third-party/three.MIT.txt), lazily distributed with
  both license notices. No donor terrain art, quests, combat rules, audio,
  font, input adapters, cutscenes, progression or data copied.
- The three small diffuse textures are crops derived from Alpha Husky's own
  #432 canonical `images/tactical_ops/dead_relay_art/v2/relay.webp`, not
  foreign assets. All character pixels come from the current Alpha Husky
  sprites or already equipped directional canvases. No invented 3D faces,
  unauthorised model angles, or portrait-only rig treated as a combat model.

## Integration contracts

- Actual angled orthographic camera, extruded 70-cell ice deck, surrounding
  3D terrain/ravine, structures, radar, depth occlusion, directional and
  practical lights, and one cached shadow map. Each valid tile's projected
  center is shared with the existing accessible button. The camera refuses
  to mount if the analytic projection differs from its GPU camera.
- Ordinary characters are feet-pivot GPU cards with ground shadows. For
  confirmed traversals the cards follow the existing sampled presentation
  path and canonical facing; the world renderer never chooses a path.
  Existing authored attack/impact atlases remain the exact timing and
  authority source. Actors with no supported texture or active special
  attack pose revert to their established DOM visual; the 3D field remains.
- The accepted #434 lens can frame the confirmed attack through both matched
  projections. A warm or cold emissive ground footprint appears only on the matching
  confirmed damage target; it does not predict results. Howl remains in its
  existing renderer. No game rules, server, result, rewards or APK changes.
- Mobile uses lower raster density and a small cached shadow map, no post
  processing, bounded drawing for confirmed movement, and no idle render loop.
  The existing performance class still governs other effects and camera.
  Reduced Motion, forced colors, Save-Data, low memory, failed assets,
  unsupported WebGL or context loss keep the existing projection automatically.
  Physical S26 performance is not implied. The fallback is #434 (including
  its Standard-only camera) and the original #432 route remains available.
- Production bundle and extra lazy bundle are separate:
  `npm run build:tactical-ops`, then `node tools/build_courier_spatial.mjs`.
  No new public stages or viewer infrastructure. Revert this frontend commit
  and rebuild both bundles to rollback after any later approved release.

## Local gated evidence

The existing browser authority harness plays the 21 legal commands and result
from a frozen, isolated authority tape. It contains no live account writes.
Run `node tools/combat_presentation_qa/courier_spatial.mjs` or run with
`COURIER_SERVE=1 COURIER_QA_PORT=4173` and open its local /guide.
The guide's B uses the real runtime. A hides both experimental layers.
For a physical phone, the owner's USB ADB reverse can route port 4173; that
is not physical Telegram WebView acceptance. Preview is not production.
