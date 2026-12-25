// Emits valid Tiled JSON (.tmj) Relay Frontier encounters from genuine RF assets.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "assets/world_exploration/relay_frontier_tiled");
mkdirSync(outDir, { recursive: true });

const ART = {
  rf_outpost_deck: { image: "../relay_fringe_01/relay_floor.webp", w: 1254, h: 1254 },
  rf02_floor_01: { image: "../relay_fringe_02/AH_RF02_005_Floor_Tile_V01_Chunk_01.png", w: 6326, h: 3218 },
  rf02_floor_03: { image: "../relay_fringe_02/AH_RF02_005_Floor_Tile_V01_Chunk_03.png", w: 4236, h: 3219 },
  rf02_vault_floor: { image: "../relay_fringe_02/AH_RF02_017_Relay_Vault_Floor_V01.png", w: 1504, h: 1504 },
  rf02_crate: { image: "../relay_fringe_02/AH_RFP_031_Steel_Crate_V01.png", w: 1504, h: 1504 },
  rf02_terminal: { image: "../relay_fringe_02/AH_RFP_028_Broken_Terminal_V01.png", w: 1456, h: 1555 },
  rf02_conduit: { image: "../relay_fringe_02/AH_RF02_006_Floor_Conduit_V01.png", w: 1844, h: 1228 },
  rf02_machinery: { image: "../relay_fringe_02/AH_RF02_012_Damaged_Machinery_V01.png", w: 1504, h: 1504 },
  rf02_vault_wall: { image: "../relay_fringe_02/AH_RF02_016_Relay_Vault_Wall_V01.png", w: 1943, h: 1165 },
  rf02_pedestal: { image: "../relay_fringe_02/AH_RF02_018_Relay_Pedestal_V01.png", w: 1476, h: 1534 },
  rf02_generator: { image: "../relay_fringe_02/AH_RFP_027_Generator_V01.png", w: 1844, h: 1228 },
  rf02_light: { image: "../relay_fringe_02/AH_RFP_043_Cyan_Signal_Light_V01.png", w: 1504, h: 1504 },
  rf02_warning: { image: "../relay_fringe_02/AH_RFP_039_Warning_Stripe_V01.png", w: 2606, h: 868 },
  rf02_surge_emitter: { image: "../relay_fringe_02/AH_RF02_010_Surge_Lane_Emitter_V01.png", w: 1504, h: 1504 },
  rf02_hazard_marking: { image: "../relay_fringe_02/AH_RF02_011_Hazard_Floor_Marking_V01.png", w: 1504, h: 1504 },
  rf02_carrier: { image: "../relay_fringe_02/AH_RF02_001_Carrier_Entry_V01.png", w: 1844, h: 1228 },
  rf02_vault: { image: "../relay_fringe_02/AH_RF02_015_Relay_Vault_Entrance_V01.png", w: 1844, h: 1228 },
  rf02_barrier: { image: "../relay_fringe_02/AH_RFP_033_Fractured_Barrier_V01.png", w: 1844, h: 1228 },
  rf02_debris: { image: "../relay_fringe_02/AH_RF02_021_Debris_V01.png", w: 1844, h: 1228 },
  rf02_wall: { image: "../relay_fringe_02/AH_RF02_002_Industrial_Wall_Segment_V01.png", w: 1844, h: 1228 },
  rf02_support: { image: "../relay_fringe_02/AH_RFP_029_Collapsed_Support_V01.png", w: 1844, h: 1228 },
  rf02_cache: { image: "../relay_fringe_02/AH_RF02_013_Cache_Container_V01.png", w: 1844, h: 1228 },
};

const prop = (name, type, value) => ({ name, type, value });
let nextObjectId = 1;
const oid = () => nextObjectId++;

function rect(name, type, x, y, w, h, properties = []) {
  return { id: oid(), name, type, x, y, width: w, height: h, rotation: 0, visible: true, properties };
}
function point(name, type, x, y, properties = []) {
  return { id: oid(), name, type, x, y, width: 0, height: 0, rotation: 0, visible: true, point: true, properties };
}
function propObj(name, type, key, cx, cy, dw, dh, extra = []) {
  return rect(name, type, cx - dw / 2, cy - dh / 2, dw, dh, [
    prop("textureKey", "string", key),
    prop("displayWidth", "int", dw),
    prop("displayHeight", "int", dh),
    ...extra,
  ]);
}

function tileset() {
  const tiles = Object.entries(ART).map(([key, art], id) => ({
    id,
    image: art.image,
    imagewidth: art.w,
    imageheight: art.h,
    type: key,
    properties: [prop("textureKey", "string", key)],
  }));
  return {
    columns: 0,
    firstgid: 1,
    grid: { orientation: "orthogonal", width: 1, height: 1 },
    margin: 0,
    name: "relay_frontier_props",
    spacing: 0,
    tilecount: tiles.length,
    tileheight: 128,
    tilewidth: 128,
    tiles,
  };
}

function imageLayer(id, name, key, cx, cy, dw, dh, extra = []) {
  return {
    id, name, type: "imagelayer", image: ART[key].image, opacity: extra.find(p => p.name === "alpha")?.value ?? 1,
    visible: true, x: 0, y: 0, repeatx: false, repeaty: false,
    properties: [
      prop("textureKey", "string", key),
      prop("centerX", "float", cx),
      prop("centerY", "float", cy),
      prop("displayWidth", "int", dw),
      prop("displayHeight", "int", dh),
      ...extra,
    ],
  };
}

function objectLayer(id, name, objects) {
  return { id, name, type: "objectgroup", draworder: "topdown", opacity: 1, visible: true, x: 0, y: 0, objects };
}

function mapDoc({ encounterId, displayName, goal, tip, tint, ambience, layers }) {
  return {
    compressionlevel: -1,
    height: 29,
    infinite: false,
    layers,
    nextlayerid: 8,
    nextobjectid: nextObjectId,
    orientation: "orthogonal",
    renderorder: "right-down",
    tiledversion: "1.11.2",
    tileheight: 32,
    tilesets: [tileset()],
    tilewidth: 32,
    type: "map",
    version: "1.10",
    width: 22,
    properties: [
      prop("encounterId", "string", encounterId),
      prop("displayName", "string", displayName),
      prop("goal", "string", goal),
      prop("tip", "string", tip),
      prop("worldWidth", "int", 680),
      prop("worldHeight", "int", 900),
      prop("tint", "string", tint),
      prop("ambience", "string", ambience),
      prop("schema", "string", "relay-frontier-tiled-v1"),
    ],
  };
}

function writeMap(filename, builder) {
  nextObjectId = 1;
  const doc = builder();
  const path = resolve(outDir, filename);
  writeFileSync(path, JSON.stringify(doc, null, 2) + "\n");
  console.log("wrote", path);
}

writeMap("rf_tiled_split_gallery.tmj", () => mapDoc({
  encounterId: "rf_tiled_split_gallery",
  displayName: "Split Relay Gallery",
  goal: "Clear the gallery nests",
  tip: "Use crate cover on the bend. Shooters arrive after the first pack.",
  tint: "#8bdfff",
  ambience: "#7accdf",
  layers: [
    imageLayer(1, "ground", "rf_outpost_deck", 340, 450, 820, 1000, [prop("depth", "int", 0), prop("tint", "string", "#95acb3")]),
    objectLayer(2, "props", [
      rect("floor_plate", "floor", 20, 20, 640, 860, [prop("textureKey", "string", "rf02_floor_01"), prop("displayWidth", "int", 690), prop("displayHeight", "int", 890), prop("depth", "int", 1), prop("alpha", "float", 0.67), prop("tint", "string", "#9bb4bc")]),
      propObj("carrier_plate", "prop", "rf02_carrier", 340, 168, 280, 186, [prop("depth", "int", 3)]),
      propObj("gen_west", "generator", "rf02_generator", 86, 214, 118, 92, [prop("depth", "int", 4)]),
      propObj("gen_east", "generator", "rf02_generator", 594, 214, 118, 92, [prop("depth", "int", 4)]),
      propObj("crate_bend", "prop", "rf02_crate", 214, 508, 92, 92, [prop("depth", "int", 2), prop("solid", "bool", true), prop("solidInset", "float", 0.34)]),
      propObj("crate_lane", "prop", "rf02_crate", 468, 392, 88, 88, [prop("depth", "int", 2), prop("solid", "bool", true), prop("solidInset", "float", 0.34)]),
      propObj("terminal", "prop", "rf02_terminal", 548, 612, 108, 116, [prop("depth", "int", 2)]),
      propObj("barrier_n", "prop", "rf02_barrier", 168, 318, 150, 78, [prop("depth", "int", 2)]),
      propObj("support", "prop", "rf02_support", 512, 268, 132, 88, [prop("depth", "int", 2)]),
      propObj("light_sw", "light", "rf02_light", 108, 748, 72, 72, [prop("depth", "int", 3)]),
      propObj("light_se", "light", "rf02_light", 572, 748, 72, 72, [prop("depth", "int", 3)]),
      propObj("debris", "prop", "rf02_debris", 96, 620, 110, 74, [prop("depth", "int", 2)]),
    ]),
    objectLayer(3, "collision", [
      rect("west_wall", "blocker", 36, 250, 78, 390),
      rect("gallery_lip", "blocker", 250, 430, 168, 46),
      rect("east_nook", "blocker", 548, 330, 86, 150),
    ]),
    objectLayer(4, "hazards", [
      rect("gallery_mouth", "hazard_lane", 292, 248, 96, 168, [
        prop("order", "int", 0), prop("cycleGroup", "string", "gallery"),
        prop("telegraphMs", "int", 1100), prop("activeMs", "int", 240), prop("idleMs", "int", 1900),
        prop("damage", "int", 4), prop("startDelayMs", "int", 1600), prop("color", "string", "#e39b52"),
      ]),
    ]),
    objectLayer(5, "spawns", [
      point("player", "player_spawn", 340, 760),
      point("chaser_a", "enemy", 248, 590, [prop("enemyType", "string", "chaser"), prop("hp", "int", 12), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 700)]),
      point("chaser_b", "enemy", 430, 545, [prop("enemyType", "string", "chaser"), prop("hp", "int", 12), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 900)]),
      point("chaser_c", "enemy", 318, 470, [prop("enemyType", "string", "chaser"), prop("hp", "int", 11), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 1100)]),
      point("shooter_w", "enemy", 150, 286, [prop("enemyType", "string", "shooter"), prop("hp", "int", 13), prop("damage", "int", 3), prop("wave", "int", 1), prop("spawnWhen", "string", "previous_cleared"), prop("afterWave", "int", 0), prop("delayMs", "int", 600)]),
      point("shooter_e", "enemy", 530, 300, [prop("enemyType", "string", "shooter"), prop("hp", "int", 13), prop("damage", "int", 3), prop("wave", "int", 1), prop("spawnWhen", "string", "previous_cleared"), prop("afterWave", "int", 0), prop("delayMs", "int", 800)]),
    ]),
    objectLayer(6, "pacing", [
      point("wave0", "wave", 40, 40, [prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("note", "string", "Gallery pack advancing")]),
      point("wave1", "wave", 40, 64, [prop("wave", "int", 1), prop("spawnWhen", "string", "previous_cleared"), prop("afterWave", "int", 0), prop("note", "string", "Nests opening")]),
    ]),
  ],
}));

writeMap("rf_tiled_crossfire_pit.tmj", () => mapDoc({
  encounterId: "rf_tiled_crossfire_pit",
  displayName: "Crossfire Surge Pit",
  goal: "Break the crossfire",
  tip: "Leave a lane before it surges. The machinery island is cover.",
  tint: "#b3d9ff",
  ambience: "#ffa950",
  layers: [
    imageLayer(1, "ground", "rf_outpost_deck", 340, 450, 820, 1000, [prop("depth", "int", 0), prop("tint", "string", "#7c9cac")]),
    objectLayer(2, "props", [
      rect("floor_plate", "floor", 20, 20, 640, 860, [prop("textureKey", "string", "rf02_floor_03"), prop("displayWidth", "int", 690), prop("displayHeight", "int", 890), prop("depth", "int", 1), prop("alpha", "float", 0.67)]),
      propObj("emitter_w", "emitter", "rf02_surge_emitter", 168, 188, 92, 92, [prop("depth", "int", 3)]),
      propObj("emitter_c", "emitter", "rf02_surge_emitter", 340, 168, 92, 92, [prop("depth", "int", 3)]),
      propObj("emitter_e", "emitter", "rf02_surge_emitter", 512, 188, 92, 92, [prop("depth", "int", 3)]),
      propObj("mark_w", "prop", "rf02_hazard_marking", 168, 470, 86, 86, [prop("depth", "int", 2), prop("alpha", "float", 0.9)]),
      propObj("mark_c", "prop", "rf02_hazard_marking", 340, 520, 86, 86, [prop("depth", "int", 2), prop("alpha", "float", 0.9)]),
      propObj("mark_e", "prop", "rf02_hazard_marking", 512, 470, 86, 86, [prop("depth", "int", 2), prop("alpha", "float", 0.9)]),
      propObj("island", "prop", "rf02_machinery", 340, 430, 124, 98, [prop("depth", "int", 3), prop("solid", "bool", true), prop("solidInset", "float", 0.3)]),
      propObj("conduit_w", "prop", "rf02_conduit", 168, 640, 78, 210, [prop("depth", "int", 2)]),
      propObj("conduit_e", "prop", "rf02_conduit", 512, 640, 78, 210, [prop("depth", "int", 2)]),
      propObj("gen_w", "generator", "rf02_generator", 78, 760, 112, 88, [prop("depth", "int", 4)]),
      propObj("gen_e", "generator", "rf02_generator", 602, 760, 112, 88, [prop("depth", "int", 4)]),
      propObj("cache", "prop", "rf02_cache", 340, 690, 108, 78, [prop("depth", "int", 2)]),
      propObj("light_w", "light", "rf02_light", 96, 300, 68, 68, [prop("depth", "int", 3)]),
      propObj("light_e", "light", "rf02_light", 584, 300, 68, 68, [prop("depth", "int", 3)]),
    ]),
    objectLayer(3, "collision", [
      rect("south_lip_w", "blocker", 48, 820, 150, 36),
      rect("south_lip_e", "blocker", 482, 820, 150, 36),
    ]),
    objectLayer(4, "hazards", [
      rect("lane_west", "hazard_lane", 118, 230, 100, 540, [prop("order", "int", 0), prop("cycleGroup", "string", "pit"), prop("telegraphMs", "int", 980), prop("activeMs", "int", 250), prop("idleMs", "int", 1500), prop("damage", "int", 5), prop("startDelayMs", "int", 1100)]),
      rect("lane_mid", "hazard_lane", 290, 250, 100, 500, [prop("order", "int", 1), prop("cycleGroup", "string", "pit"), prop("telegraphMs", "int", 980), prop("activeMs", "int", 250), prop("idleMs", "int", 1500), prop("damage", "int", 5), prop("startDelayMs", "int", 1100)]),
      rect("lane_east", "hazard_lane", 462, 230, 100, 540, [prop("order", "int", 2), prop("cycleGroup", "string", "pit"), prop("telegraphMs", "int", 980), prop("activeMs", "int", 250), prop("idleMs", "int", 1500), prop("damage", "int", 5), prop("startDelayMs", "int", 1100)]),
    ]),
    objectLayer(5, "spawns", [
      point("player", "player_spawn", 340, 790),
      point("shooter_w", "enemy", 150, 360, [prop("enemyType", "string", "shooter"), prop("hp", "int", 13), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 900)]),
      point("shooter_e", "enemy", 530, 380, [prop("enemyType", "string", "shooter"), prop("hp", "int", 13), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 1100)]),
      point("chaser_n", "enemy", 340, 300, [prop("enemyType", "string", "chaser"), prop("hp", "int", 12), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 800)]),
      point("chaser_flank_w", "enemy", 120, 700, [prop("enemyType", "string", "chaser"), prop("hp", "int", 12), prop("damage", "int", 3), prop("wave", "int", 1), prop("spawnWhen", "string", "elapsed"), prop("elapsedMs", "int", 2400), prop("delayMs", "int", 400)]),
      point("chaser_flank_e", "enemy", 560, 700, [prop("enemyType", "string", "chaser"), prop("hp", "int", 12), prop("damage", "int", 3), prop("wave", "int", 1), prop("spawnWhen", "string", "elapsed"), prop("elapsedMs", "int", 2400), prop("delayMs", "int", 500)]),
    ]),
    objectLayer(6, "pacing", [
      point("wave0", "wave", 40, 40, [prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("note", "string", "Crossfire online")]),
      point("wave1", "wave", 40, 64, [prop("wave", "int", 1), prop("spawnWhen", "string", "elapsed"), prop("elapsedMs", "int", 2400), prop("note", "string", "Flankers entering")]),
    ]),
  ],
}));

writeMap("rf_tiled_vault_ring.tmj", () => mapDoc({
  encounterId: "rf_tiled_vault_ring",
  displayName: "Vault Ring Lockdown",
  goal: "Defeat the Vault Sentinel",
  tip: "Circle the pedestal. Pulse segments fire around the ring.",
  tint: "#c0b8ff",
  ambience: "#bca1ff",
  layers: [
    imageLayer(1, "ground", "rf02_vault_floor", 340, 450, 868, 1152, [prop("depth", "int", 1)]),
    objectLayer(2, "props", [
      propObj("vault_gate", "prop", "rf02_vault", 340, 168, 280, 186, [prop("depth", "int", 3)]),
      propObj("wall_w", "prop", "rf02_vault_wall", 150, 392, 150, 250, [prop("depth", "int", 2)]),
      propObj("wall_e", "prop", "rf02_vault_wall", 530, 392, 150, 250, [prop("depth", "int", 2)]),
      propObj("pedestal", "prop", "rf02_pedestal", 340, 400, 150, 104, [prop("depth", "int", 3), prop("solid", "bool", true), prop("solidInset", "float", 0.22)]),
      propObj("gen_w", "generator", "rf02_generator", 82, 222, 118, 92, [prop("depth", "int", 4)]),
      propObj("gen_e", "generator", "rf02_generator", 598, 222, 118, 92, [prop("depth", "int", 4)]),
      propObj("warn_w", "prop", "rf02_warning", 125, 580, 144, 52, [prop("depth", "int", 3)]),
      propObj("warn_e", "prop", "rf02_warning", 555, 580, 144, 52, [prop("depth", "int", 3)]),
      propObj("wall_seg_w", "prop", "rf02_wall", 118, 700, 140, 92, [prop("depth", "int", 2)]),
      propObj("wall_seg_e", "prop", "rf02_wall", 562, 700, 140, 92, [prop("depth", "int", 2)]),
      propObj("light_w", "light", "rf02_light", 105, 745, 72, 72, [prop("depth", "int", 3)]),
      propObj("light_e", "light", "rf02_light", 575, 745, 72, 72, [prop("depth", "int", 3)]),
    ]),
    objectLayer(3, "collision", [
      rect("west_vault", "blocker", 78, 300, 92, 210),
      rect("east_vault", "blocker", 510, 300, 92, 210),
      rect("south_step_w", "blocker", 70, 760, 120, 40),
      rect("south_step_e", "blocker", 490, 760, 120, 40),
    ]),
    objectLayer(4, "hazards", [
      rect("ring_n", "hazard_lane", 250, 250, 180, 70, [prop("order", "int", 0), prop("cycleGroup", "string", "ring"), prop("telegraphMs", "int", 900), prop("activeMs", "int", 240), prop("idleMs", "int", 720), prop("damage", "int", 5), prop("startDelayMs", "int", 1400), prop("color", "string", "#b9abef")]),
      rect("ring_e", "hazard_lane", 430, 330, 78, 170, [prop("order", "int", 1), prop("cycleGroup", "string", "ring"), prop("telegraphMs", "int", 900), prop("activeMs", "int", 240), prop("idleMs", "int", 720), prop("damage", "int", 5), prop("startDelayMs", "int", 1400)]),
      rect("ring_s", "hazard_lane", 250, 500, 180, 70, [prop("order", "int", 2), prop("cycleGroup", "string", "ring"), prop("telegraphMs", "int", 900), prop("activeMs", "int", 240), prop("idleMs", "int", 720), prop("damage", "int", 5), prop("startDelayMs", "int", 1400)]),
      rect("ring_w", "hazard_lane", 172, 330, 78, 170, [prop("order", "int", 3), prop("cycleGroup", "string", "ring"), prop("telegraphMs", "int", 900), prop("activeMs", "int", 240), prop("idleMs", "int", 720), prop("damage", "int", 5), prop("startDelayMs", "int", 1400)]),
    ]),
    objectLayer(5, "spawns", [
      point("player", "player_spawn", 340, 760),
      point("sentinel", "enemy", 340, 355, [prop("enemyType", "string", "sentinel"), prop("hp", "int", 39), prop("damage", "int", 6), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 900)]),
      point("shooter_w", "enemy", 210, 530, [prop("enemyType", "string", "shooter"), prop("hp", "int", 14), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 1200)]),
      point("shooter_e", "enemy", 490, 530, [prop("enemyType", "string", "shooter"), prop("hp", "int", 14), prop("damage", "int", 3), prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("delayMs", "int", 1400)]),
      point("chaser_reinf", "enemy", 340, 640, [prop("enemyType", "string", "chaser"), prop("hp", "int", 13), prop("damage", "int", 3), prop("wave", "int", 1), prop("spawnWhen", "string", "elapsed"), prop("elapsedMs", "int", 3200), prop("delayMs", "int", 400)]),
    ]),
    objectLayer(6, "pacing", [
      point("wave0", "wave", 40, 40, [prop("wave", "int", 0), prop("spawnWhen", "string", "start"), prop("note", "string", "Lockdown engaged")]),
      point("wave1", "wave", 40, 64, [prop("wave", "int", 1), prop("spawnWhen", "string", "elapsed"), prop("elapsedMs", "int", 3200), prop("note", "string", "Flank contact")]),
    ]),
  ],
}));
