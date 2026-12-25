// Node-only schema check for Relay Frontier Tiled JSON encounters.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const maps = [
  "rf_tiled_split_gallery.tmj",
  "rf_tiled_crossfire_pit.tmj",
  "rf_tiled_vault_ring.tmj",
];
const requiredLayers = ["ground", "props", "collision", "hazards", "spawns", "pacing"];
const context = { window: {}, console };
context.window = context;
context.AlphaRelayFringeActors = {
  art: Object.fromEntries([
    ["rf02_floor_01", "assets/world_exploration/relay_fringe_02/AH_RF02_005_Floor_Tile_V01_Chunk_01.png"],
    ["rf02_floor_03", "assets/world_exploration/relay_fringe_02/AH_RF02_005_Floor_Tile_V01_Chunk_03.png"],
    ["rf02_vault_floor", "assets/world_exploration/relay_fringe_02/AH_RF02_017_Relay_Vault_Floor_V01.png"],
    ["rf02_crate", "assets/world_exploration/relay_fringe_02/AH_RFP_031_Steel_Crate_V01.png"],
    ["rf02_terminal", "assets/world_exploration/relay_fringe_02/AH_RFP_028_Broken_Terminal_V01.png"],
    ["rf02_conduit", "assets/world_exploration/relay_fringe_02/AH_RF02_006_Floor_Conduit_V01.png"],
    ["rf02_machinery", "assets/world_exploration/relay_fringe_02/AH_RF02_012_Damaged_Machinery_V01.png"],
    ["rf02_vault_wall", "assets/world_exploration/relay_fringe_02/AH_RF02_016_Relay_Vault_Wall_V01.png"],
    ["rf02_pedestal", "assets/world_exploration/relay_fringe_02/AH_RF02_018_Relay_Pedestal_V01.png"],
    ["rf02_generator", "assets/world_exploration/relay_fringe_02/AH_RFP_027_Generator_V01.png"],
    ["rf02_light", "assets/world_exploration/relay_fringe_02/AH_RFP_043_Cyan_Signal_Light_V01.png"],
    ["rf02_warning", "assets/world_exploration/relay_fringe_02/AH_RFP_039_Warning_Stripe_V01.png"],
    ["rf02_surge_emitter", "assets/world_exploration/relay_fringe_02/AH_RF02_010_Surge_Lane_Emitter_V01.png"],
    ["rf02_hazard_marking", "assets/world_exploration/relay_fringe_02/AH_RF02_011_Hazard_Floor_Marking_V01.png"],
    ["rf02_carrier", "assets/world_exploration/relay_fringe_02/AH_RF02_001_Carrier_Entry_V01.png"],
    ["rf02_vault", "assets/world_exploration/relay_fringe_02/AH_RF02_015_Relay_Vault_Entrance_V01.png"],
    ["rf02_barrier", "assets/world_exploration/relay_fringe_02/AH_RFP_033_Fractured_Barrier_V01.png"],
    ["rf02_debris", "assets/world_exploration/relay_fringe_02/AH_RF02_021_Debris_V01.png"],
    ["rf02_wall", "assets/world_exploration/relay_fringe_02/AH_RF02_002_Industrial_Wall_Segment_V01.png"],
    ["rf02_support", "assets/world_exploration/relay_fringe_02/AH_RFP_029_Collapsed_Support_V01.png"],
    ["rf02_cache", "assets/world_exploration/relay_fringe_02/AH_RF02_013_Cache_Container_V01.png"],
  ]),
};
vm.createContext(context);
vm.runInContext(readFileSync(resolve(root, "js/relay_frontier_tiled_loader.js"), "utf8"), context);
const loader = context.AlphaRelayFrontierTiledLoader;
assert.equal(typeof loader.compileMap, "function");

const compiled = [];
for (const file of maps) {
  const path = resolve(root, "assets/world_exploration/relay_frontier_tiled", file);
  const map = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(map.type, "map");
  assert.equal(map.orientation, "orthogonal");
  assert.equal(map.infinite, false);
  for (const layer of requiredLayers) assert.ok(map.layers.some(row => row.name === layer), file + " missing " + layer);
  const result = loader.validateMap(map);
  assert.equal(result.ok, true, file + " " + result.missingLayers);
  const spec = result.spec;
  assert.ok(spec.enemies.length >= 3, file);
  assert.ok(spec.props.length >= 6, file);
  assert.ok(spec.world.spawn.x > 0 && spec.world.spawn.y > 0, file);
  for (const url of Object.values(spec.textureUrls)) {
    assert.ok(existsSync(resolve(root, url)), "missing asset " + url);
  }
  compiled.push(spec);
}

assert.notEqual(compiled[0].blockers.length, compiled[1].blockers.length);
assert.ok(compiled[1].hazards.length >= 3);
assert.ok(compiled[2].enemies.some(row => row.type === "sentinel"));
assert.ok(compiled[0].enemies.some(row => row.wave === 1));
assert.deepEqual(compiled.map(row => row.id), [
  "rf_tiled_split_gallery",
  "rf_tiled_crossfire_pit",
  "rf_tiled_vault_ring",
]);
console.log("PASS tiled schema", compiled.map(row => ({
  id: row.id, enemies: row.enemies.length, hazards: row.hazards.length,
  blockers: row.blockers.length, props: row.props.length, textures: row.textures.length,
})));
