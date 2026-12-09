# World Map V3 Direct Production Integration RC1

Scope: static frontend only. Source packet R2 SHA-256
`746a469737bd62a9df90e561b1f3fd332bef48cd7ece227ac333a5ec132ca408`;
runtime input SHA-256
`6b2637f859b5a6741ce1e81c8f80e5b43403d1cd19a122da2cc791530aa8c0e1`.
Merge base: `decd101a076e8e3b93af6180ab89e63ba3672199` (Tactical Arena #389).
The 254-file release manifest is `docs/world-map-v3-runtime.sha256`.
The four regions, twenty-four angles per region, WebP images, atlases and
projection data are unchanged from R2. No authoring source, generator, archive
or private QA fixtures are part of the public runtime.

## How it ships and rolls back
- V3 is the default; V2 remains the native host and interactive fallback.
  No V3 asset is fetched before opening the map. A native V2 click during
  startup wins. The host shows V3 only after the world art has decoded.
- `?map_v3=0` forces interactive V2. A global `window.__AH_WORLD_MAP_V3__ = false`
  set before map entry also wins over `?map_v3=1`.
- Emergency release switch: set `WORLD_MAP_V3_RELEASE = false` in
  `js/map_sections_v2.js`, bump its cache suffix in `index.html` and deploy
  through the existing Vercel pipeline. Or revert this frontend PR. This is a
  new frontend deployment, not an instant remote kill signal; sessions may
  need to reopen to fetch the new HTML and cache key. No VPS restart or
  rollback of account data is needed. Check that normal and forced-ON URLs
  now issue zero requests to `/world-map-v3/24v-rc1/`.
- Frontier Intel only reads the existing native catalog/runtime/objective,
  World Exploration, Tactical Foundation and Pets. The native
  MapActivityRouter continues to own access and dispatch. No session token or
  Telegram initData is sent to the renderer.

## QA
- `node tools/verify_world_map_v3_game_session.mjs`: 15 destinations plus
  the separate native World Exploration surface, duplicate entry, stale
  responses, account change, unknown data and cleanup. These use controlled
  callbacks.
- `node tools/verify_world_map_v3_native_browser.mjs`: launches the real game
  host using controlled network responses, with V3 and V2 routes. Covers native
  Forge, World Exploration, four region atlases, failure to native V2, Back,
  re-entry and mobile viewports. It does not claim fifteen authenticated live
  module launches. `MAP_V3_EVIDENCE` can point to a pre-created screenshot folder.
- Physical Telegram and signed old/new accounts: owner QA pending. Suggested
  S26 Ultra check: open World Map normally, rotate Citadel, background/reopen,
  open Forge, return. Check an account with locked Relay-7 and one where
  it is genuinely available; compare Frontier Intel to the current companion,
  objective, Mastery and campaign. Try V2 override separately.

## Selective external game development skills
Adopted the browser QA procedure only: actual controls in desktop/mobile
viewports, canvas check and collected measurements. The official
[Three.js Game Skills](https://github.com/majidmanzarpour/threejs-game-skills)
README describes that workflow (MIT); local code uses the project's existing
Playwright, not external scripts or starter kit. No external code was copied,
installed or run. [Blender MCP](https://github.com/ahujasid/mcp-for-blender),
[Blender Skills](https://github.com/arjun988/blender-skills) and
[pixelfx](https://github.com/patch-gg/pixelfx) do not resolve a verified blocker
in this static atlas integration; no art regeneration or renderer migration.
