# Squad Defense map authoring (offline)
The game consumes the validated canonical JSON files under `tactical-ops-src/data/maps/`. Tiled is optional authoring software, not a runtime dependency. Existing Tactical Ops maps are unaffected.

The supported schema is `{id, cols, rows, relay, integrity, placementCells, paths, arrivals, artKey?}`. Finite orthogonal maps have at least 3×3 and at most 1000 cells. Named routes may share tiles, end beside the relay and use adjacent orthogonal cells. Arrival times are integer multiples of 100ms; kind is runner, skirmisher, disruptor or bulwark. A placement cannot intersect a route or relay. The simulator validates each map on construction.

Run these from this directory:
```sh
node test-tiled-defense-export.mjs
node defense-map-to-tiled.mjs ../../tactical-ops-src/data/maps/relay-rt-14x11.json my-level.tmj
# Open/edit my-level.tmj with Tiled's object tools
node tiled-defense-export.mjs my-level.tmj candidate-map.json
```
The included `relay-rt-14x11.tmj` is an exact exported copy of the live candidate's canonical map; round-trip semantic parity verified. Edit elsewhere and review the resulting JSON before including it. The V1 example demonstrates the old 10×7 geometry, with illustrative millisecond arrivals only.

Tiled convention: top-level custom properties `id`, `integrity`, optional `artKey`; layers `Relay` (one point at a cell centre), `Paths` (named orthogonal polylines through cell centres), `Placement` (cell-aligned rectangles), `Arrivals` (points at lane entrances with lane/atMs/wave/kind properties). Terrain/decorations do not implicitly introduce collision or new rules. No external scripts or editor-specific runtime metadata are loaded in the game.
