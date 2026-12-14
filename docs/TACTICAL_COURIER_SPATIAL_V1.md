# Courier Spatial V1 (draft, no production activation)

One playable route: War Table → Dead Relay → The Courier. Branch from immutable
#432 `2c855b9e83f7f52354a7c21e39c908700566afe3`. The same scene, authoritative
commands, Howl, sound cues, unit assets, contact atlases and settlement remain in
place. No new characters or multi-angle portrait projection.

## Architecture and attribution

- **Cinderbanner**, commit `a3da16da3c180ac66467b0dfd149ec9ac909764c`: adapted
  the substepped critically damped spring in
  [render/camera.js](https://github.com/brepre109/cinderbanner/blob/a3da16da3c180ac66467b0dfd149ec9ac909764c/src/render/camera.js)
  (MIT; copied [notice](third-party/cinderbanner.MIT.txt)). Its rendered battle
  world, textures, input, scene graph and combat simulation are not imported.
  Its renderer assumes its own world coordinates and
  desktop input, where our 70 cells have an existing pointer projection.
- **Glenmoor Story**, commit `f9b3f77b7e091a31fc437246a0c9489913e996c0`,
  [DuelScene.ts](https://github.com/hyunghwan/glenmoor-story/blob/f9b3f77b7e091a31fc437246a0c9489913e996c0/src/game/scenes/DuelScene.ts):
  MIT code, separate asset terms. Adopted the separation of the exchange
  timeline, abort and return as a pattern only. No code, cards, sounds
  or media copied; no second scene, counterattack, hit-stop or pause of the
  authoritative clock. Lens anticipates, lighting occurs once at the actual
  confirmed contact, the framing decays inside the existing recovery window.
- The **Phaser React template** is an MIT starter, not a drop-in encounter.
  **Highground Tactics** was not downloaded or purchased. No assets or code
  taken from either.
- The approved portraits/atlases are not a 3D scene: no safe new rear angles
  can be generated from them. This vertical slice uses a depth-separated
  optical stage, retaining Alpha Husky’s own high-detail ice yard. The far
  ridge and foreground gantry use the same existing image and authored
  masks. The board, units, target anchors, effects and DOM hit regions remain
  together. Camera keyframes run on demand; no second renderer, game loop,
  WebGL context, software depth buffer, fetch for another plate or dependency.
  Three.js may pay off when actual multi-angle tile geometry and full poses
  exist; importing the donor whole would add input and projection risk now.

## Guardrails and rollback

- Only a fresh accepted single-recipient Alpha Strike or Rend in The Courier
  starts a shot. An actual matching HP delta and contact event are required.
  No camera for selected but unconfirmed skills, misses, interruption, ally
  support, Howl, replay, expired frame or another mission.
- Lite, Reduced Motion, forced colors, unsupported motion/masks, failed art,
  no accepted frame, resize, visibility changes and exit retain the #432
  presentation. Escape aborts the framing without touching the battle. The
  cinematic layer never adds a wait, state mutation or click interceptor.
- Production uses the current automatic mobile Lite policy. QA can exercise
  Standard at mobile viewport sizes without claiming physical WebView results.
  Do not override Lite silently to ship the demonstration.
- Reverting this frontend commit and rebuilding restores #432 without a
  backend, game data or save migration. Do not deploy this draft.

## Player-facing QA

`node tools/combat_presentation_qa/courier_spatial.mjs` plays the existing
recorded authority tape via the real browser UI, including all 21 commands
and the recorded settlement. Set `COURIER_SERVE=1` for its isolated manual
guide at the logged loopback URL. No live user account or server writes.
