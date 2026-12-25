# Package 3: Relay Frontier — Content Authoring Evolution

Independently integrable candidate for Rook. **Do not merge, deploy, or activate without owner approval.** Existing production rooms are unchanged.

## Baseline and branch

| Item | Value |
| --- | --- |
| Exact commit baseline | `7efbfccd56a12104387335b81d3e375bc6eb1bbc` |
| Branch | `cursor/pkg3-relay-frontier-tiled-e2de` |
| Runtime | Phaser `4.2.1` at `vendor/phaser/4.2.1/phaser.min.js` (unchanged) |
| New runtime engine dependencies | **0** |
| Production activation | **OFF** by default |

Preserved production rooms (byte-identical to baseline):

- Relay Fringe 01 — `js/exploration_room.js`
- Relay Fringe 02 / Deep Carrier — `js/relay_fringe_02_room.js`
- Relay Frontier V1 — `js/relay_frontier_room.js` (Carrier Outpost, Surge Conduit, Vault Lockdown)
- Shared kernel / FX — `js/action_sector_runtime.js`, `js/relay_frontier_fx.js`

New Tiled JSON encounters (gated):

| Encounter id | Map | Topology / pacing |
| --- | --- | --- |
| `rf_tiled_split_gallery` | `assets/world_exploration/relay_frontier_tiled/rf_tiled_split_gallery.tmj` | L-bend gallery, crate cover, delayed shooter nests after the first pack |
| `rf_tiled_crossfire_pit` | `assets/world_exploration/relay_frontier_tiled/rf_tiled_crossfire_pit.tmj` | Three staggered surge lanes, machinery-island cover, shooters first then flank chasers |
| `rf_tiled_vault_ring` | `assets/world_exploration/relay_frontier_tiled/rf_tiled_vault_ring.tmj` | Vault ring around a solid pedestal, Sentinel + flank shooters, sequential pulse segments, timed reinforcement |

These encounters reuse RF02 actors, Frontier Strike/Rend/Howl, mobile stick + keyboard, and Frontier FX. They are local playable authoring rooms. They do **not** call Frontier settlement endpoints and do **not** replace the authenticated three-stage expedition.

## Feature flag / kill switch

Registry: `window.AlphaRelayFrontierTiledRegistry`

Default: **disabled**. Production Hub / World Exploration continue to open only the existing rooms.

Enable for a candidate session (any one):

```js
window.AH_RELAY_FRONTIER_TILED = true;
// or
localStorage.setItem("ah.rf.tiled.v1", "1");
// or open a verification page with ?rfTiled=1
```

Kill switch (wins over every enable path):

```js
window.AH_RELAY_FRONTIER_TILED = false;
localStorage.setItem("ah.rf.tiled.kill", "1");
localStorage.setItem("ah.rf.tiled.v1", "0");
```

Open a gated encounter after scripts are present:

```js
await AlphaRelayFrontierTiledRegistry.open("rf_tiled_split_gallery", { combatProfile });
```

Rook can later wire `ensureLoaded()` from boot loaders. This package does **not** edit `js/boot_loaders.js`, `js/world_exploration.js`, `index.html`, or any existing room file.

## Tiled JSON schema contract (`relay-frontier-tiled-v1`)

Maps are orthogonal, non-infinite Tiled JSON (`.tmj` or `.json`). Loader: `js/relay_frontier_tiled_loader.js`.

### Map properties

| Name | Type | Meaning |
| --- | --- | --- |
| `schema` | string | `relay-frontier-tiled-v1` |
| `encounterId` | string | Stable room id |
| `displayName` | string | HUD title |
| `goal` | string | Clear-state goal copy |
| `tip` | string | Default combat tip |
| `worldWidth` / `worldHeight` | int | Physics / camera bounds (authored encounters use 680×900) |
| `tint` | string | Arena stroke color (`#8bdfff`) |
| `ambience` | string | Light-pool color |

### Required layers

1. `ground` — `imagelayer` and/or `floor` objects. Properties: `textureKey`, `centerX`, `centerY`, `displayWidth`, `displayHeight`, `depth`, `alpha`, optional `tint`.
2. `props` — objects typed `prop`, `generator`, `emitter`, `light`, or `floor`. Properties: `textureKey`, `displayWidth`, `displayHeight`, `depth`, `alpha`, `solid`, `solidInset`, `role`.
3. `collision` — `blocker` rectangles. These are the authored cover / wall volumes.
4. `hazards` — `hazard_lane` rectangles. Properties: `order`, `cycleGroup`, `telegraphMs`, `activeMs`, `idleMs`, `damage`, `startDelayMs`, `color`.
5. `spawns` — `player_spawn` point plus `enemy` points. Enemy properties: `enemyType` (`chaser`\|`shooter`\|`sentinel`), `hp`, `damage`, `delayMs`, `wave`, `spawnWhen` (`start`\|`elapsed`\|`previous_cleared`), `elapsedMs`, `afterWave`.
6. `pacing` — `wave` points with the same spawn timing fields plus optional `note`.

Object `type` (Tiled class) is authoritative. Custom properties may be Tiled's array form or a plain object. Texture keys must resolve through `AlphaRelayFringeActors.art` or `rf_outpost_deck` (`assets/world_exploration/relay_fringe_01/relay_floor.webp`).

A new map needs **zero** Phaser runtime edits. Add the `.tmj`, register it in `AlphaRelayFrontierTiledRegistry.ROOMS`, and keep the flag off until Rook activates it.

## Solo-dev authoring guide (Tiled)

1. Install Tiled 1.10+ and open one of the existing `.tmj` files as a template (`File → Open`).
2. Keep orientation **Orthogonal**, tile size 32×32, and `infinite` off. Set map properties `worldWidth=680`, `worldHeight=900` unless the encounter needs a different camera box.
3. On `ground`, point the image layer at a genuine Relay floor (`relay_floor.webp`, `AH_RF02_005_*`, or `AH_RF02_017_Relay_Vault_Floor_V01.png`) and set `textureKey`.
4. On `props`, insert rectangle objects. Set class/`type` to `prop` / `generator` / `emitter` / `light`. Set `textureKey` to an RF02 key such as `rf02_crate`, `rf02_generator`, `rf02_surge_emitter`. Mark cover with `solid=true`.
5. On `collision`, draw `blocker` rectangles for walls and unwalkable masses. Leave a readable path from the player spawn.
6. On `hazards`, draw `hazard_lane` rectangles. Give lanes that should fire in sequence the same `cycleGroup` and increasing `order`.
7. On `spawns`, place one `player_spawn` point and enemy points. Put the first pack on `wave=0` / `spawnWhen=start`. Later packs use `previous_cleared` or `elapsed`.
8. On `pacing`, add one `wave` object per wave with the same timing fields and a short `note`.
9. Export as JSON map (`.tmj`). Save under `assets/world_exploration/relay_frontier_tiled/`.
10. Run `node tools/verify_relay_frontier_tiled_schema.mjs` after adding the filename to that script, then play with the flag on.

Do not introduce new art, a second engine, or edits to `js/relay_frontier_room.js` / `js/relay_fringe_02_room.js` to add an encounter.

## Genuine Relay Frontier asset references

Floors:

- `assets/world_exploration/relay_fringe_01/relay_floor.webp`
- `assets/world_exploration/relay_fringe_02/AH_RF02_005_Floor_Tile_V01_Chunk_01.png`
- `assets/world_exploration/relay_fringe_02/AH_RF02_005_Floor_Tile_V01_Chunk_03.png`
- `assets/world_exploration/relay_fringe_02/AH_RF02_017_Relay_Vault_Floor_V01.png`

Props / emitters / generators (RF02 production keys):

- `rf02_carrier`, `rf02_vault`, `rf02_vault_wall`, `rf02_pedestal`
- `rf02_crate`, `rf02_terminal`, `rf02_conduit`, `rf02_machinery`, `rf02_cache`
- `rf02_generator`, `rf02_light`, `rf02_warning`, `rf02_surge_emitter`, `rf02_hazard_marking`
- `rf02_barrier`, `rf02_debris`, `rf02_wall`, `rf02_support`

Combat presentation reuses existing RF02 / RF01 sheets already loaded by `AlphaRelayFringeActors.preloadCombat` and Frontier HUD icons under `assets/world_exploration/relay_fringe_01/ui/`.

## Exact changed / added files

Added:

- `js/relay_frontier_tiled_loader.js`
- `js/relay_frontier_tiled_room.js`
- `js/relay_frontier_tiled_registry.js`
- `assets/world_exploration/relay_frontier_tiled/rf_tiled_split_gallery.tmj`
- `assets/world_exploration/relay_frontier_tiled/rf_tiled_crossfire_pit.tmj`
- `assets/world_exploration/relay_frontier_tiled/rf_tiled_vault_ring.tmj`
- `tools/author_relay_frontier_tiled_maps.mjs`
- `tools/verify_relay_frontier_tiled_schema.mjs`
- `tools/verify_relay_frontier_tiled_browser.mjs`
- `integration-packages/pkg3-relay-frontier/INTEGRATION_PACKAGE.md`
- `integration-packages/pkg3-relay-frontier/pkg3-relay-frontier.patch` (unified diff from `7efbfccd56a12104387335b81d3e375bc6eb1bbc` covering the candidate files above except the patch file itself)

Unchanged production files include `js/relay_frontier_room.js`, `js/relay_fringe_02_room.js`, `js/exploration_room.js`, `js/action_sector_runtime.js`, `js/relay_frontier_fx.js`, `js/boot_loaders.js`, `js/world_exploration.js`, `index.html`, and `vendor/phaser/4.2.1/phaser.min.js`.

## Bundle size delta

Measured from the added runtime + maps (tools/docs excluded from the playable payload):

| Payload | Raw KB | Gzip KB |
| --- | ---: | ---: |
| Loader + room + registry | 39.36 | 12.79 |
| Three `.tmj` maps | 97.23 | 7.77 |
| **Playable delta** | **136.58** | **20.57** |
| Playable + authoring/verify tools | 173.30 | 29.92 |

No new art files. No new npm runtime dependencies.

## Verification (this candidate)

Commands:

```bash
node tools/author_relay_frontier_tiled_maps.mjs
node tools/verify_relay_frontier_tiled_schema.mjs
node tools/verify_relay_frontier_tiled_browser.mjs
node tools/verify_relay_frontier_browser.mjs
```

Results:

- Schema: 3/3 maps valid; all referenced assets exist on disk.
- Renderer: **Phaser 4.2.1 · WebGL** (headless Chromium did **not** fall back to Canvas).
- Existing rooms RF01, RF02, and Frontier V1 opened at 320 / 390 / 430 with zero console errors and zero 404s. Frontier V1 still shows `1/3 · Carrier Outpost`. Original Frontier verifier cleared the equipped 390 expedition and passed 320/430 viewports.
- New encounters loaded and played at 320 / 390 / 430: stick movement, Strike cast, ≥44px controls, hazards armed, zero console errors, zero missing assets.
- Frame pacing (rAF, ~1.6s): typically 60 FPS, p50 16.7 ms. Crossfire Pit at 430 px measured 52.6 FPS with rAF p95 33.4 ms in this headless environment; Phaser update p95 stayed ~20 ms.
- Feature flag default OFF and kill switch both blocked launch.

## Independent 1-step rollback

If the patch is applied on top of `7efbfccd56a12104387335b81d3e375bc6eb1bbc`:

```bash
git apply -R integration-packages/pkg3-relay-frontier/pkg3-relay-frontier.patch
```

If the branch is checked out instead, reset to the baseline commit. Kill switch without reverting files:

```js
localStorage.setItem("ah.rf.tiled.kill", "1");
window.AH_RELAY_FRONTIER_TILED = false;
```

Because production entry points were not edited, leaving the flag off is already a no-op rollback for live players.

## Caveats

- New encounters are gated local rooms for content authoring. They do not award Frontier XP and do not change the live three-stage expedition contract.
- Production Hub / World Exploration will not list these rooms until Rook adds an explicit gated entry.
- Headless FPS is environment-sensitive; physical Telegram / S26 feel still needs a device playthrough after Rook activates the flag.
- Tiled infinite maps and non-orthogonal orientations are rejected by the loader.
