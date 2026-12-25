// Relay Frontier Tiled JSON loader. Parses orthogonal Tiled maps (.tmj/.json)
// into a Phaser 4.2.1 encounter spec. No extra engine, no production-room edits.
(function (w) {
  "use strict";

  const RF01_FLOOR = "assets/world_exploration/relay_fringe_01/relay_floor.webp";
  const EXTRA_ART = Object.freeze({
    rf_outpost_deck: RF01_FLOOR,
  });
  const ENEMY_TYPES = Object.freeze(["chaser", "shooter", "sentinel"]);
  const LAYER_NAMES = Object.freeze(["ground", "props", "collision", "hazards", "spawns", "pacing"]);

  const artUrl = key => {
    if (EXTRA_ART[key]) return EXTRA_ART[key];
    const fromRf02 = w.AlphaRelayFringeActors?.art?.[key];
    return typeof fromRf02 === "string" ? fromRf02 : null;
  };

  function propsOf(node) {
    const raw = node?.properties;
    const out = Object.create(null);
    if (!raw) return out;
    if (Array.isArray(raw)) {
      for (const row of raw) {
        if (row && typeof row.name === "string") out[row.name] = row.value;
      }
      return out;
    }
    if (typeof raw === "object") {
      for (const [key, value] of Object.entries(raw)) out[key] = value;
    }
    return out;
  }

  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function str(value, fallback = "") {
    return typeof value === "string" && value ? value : fallback;
  }

  function bool(value, fallback = false) {
    if (value === true || value === "true" || value === 1 || value === "1") return true;
    if (value === false || value === "false" || value === 0 || value === "0") return false;
    return fallback;
  }

  function hexColor(value, fallback) {
    if (typeof value === "number" && Number.isFinite(value)) return value >>> 0;
    const text = String(value || "").trim();
    if (/^0x[0-9a-f]+$/i.test(text)) return Number.parseInt(text, 16) >>> 0;
    if (/^#?[0-9a-f]{6}$/i.test(text)) return Number.parseInt(text.replace("#", ""), 16) >>> 0;
    return fallback;
  }

  function objectKind(obj) {
    return str(obj?.type || obj?.class || obj?.name).toLowerCase();
  }

  function rectOf(obj) {
    const x = num(obj?.x, 0), y = num(obj?.y, 0);
    const width = Math.max(0, num(obj?.width, 0)), height = Math.max(0, num(obj?.height, 0));
    if (obj?.point || (width === 0 && height === 0)) return { x, y, width: 0, height: 0, cx: x, cy: y };
    return { x, y, width, height, cx: x + width / 2, cy: y + height / 2 };
  }

  function walkLayers(layers, visit) {
    for (const layer of layers || []) {
      if (!layer || layer.visible === false) continue;
      if (layer.type === "group") walkLayers(layer.layers, visit);
      else visit(layer);
    }
  }

  function collectTextures(spec) {
    const keys = new Set(["rf_outpost_deck"]);
    for (const floor of spec.floors) keys.add(floor.key);
    for (const prop of spec.props) keys.add(prop.key);
    return [...keys].filter(key => !!artUrl(key));
  }

  function compileMap(map, sourceUrl) {
    if (!map || map.type !== "map" || map.orientation !== "orthogonal") {
      throw new Error("tiled_map_invalid");
    }
    if (map.infinite === true) throw new Error("tiled_infinite_unsupported");
    const mapProps = propsOf(map);
    const worldWidth = Math.max(320, num(mapProps.worldWidth, (map.width || 0) * (map.tilewidth || 32)));
    const worldHeight = Math.max(320, num(mapProps.worldHeight, (map.height || 0) * (map.tileheight || 32)));
    const spec = {
      sourceUrl: String(sourceUrl || ""),
      id: str(mapProps.encounterId, "rf_tiled_unknown"),
      name: str(mapProps.displayName, "Relay Encounter"),
      goal: str(mapProps.goal, "Clear hostiles"),
      tip: str(mapProps.tip, "Move, then Strike."),
      tint: hexColor(mapProps.tint, 0x8bdfff),
      ambience: hexColor(mapProps.ambience, 0x7accdf),
      world: { width: worldWidth, height: worldHeight, spawn: { x: worldWidth / 2, y: worldHeight * 0.78 } },
      floors: [],
      props: [],
      blockers: [],
      hazards: [],
      enemies: [],
      waves: [],
      lights: [],
    };

    walkLayers(map.layers, layer => {
      const layerName = str(layer.name).toLowerCase();
      if (layer.type === "imagelayer") {
        const p = propsOf(layer);
        const key = str(p.textureKey, layerName === "ground" ? "rf_outpost_deck" : "");
        if (!key || !artUrl(key)) throw new Error("tiled_unknown_texture:" + key);
        spec.floors.push({
          key,
          x: num(p.centerX, num(layer.x, 0) + num(p.displayWidth, worldWidth) / 2),
          y: num(p.centerY, num(layer.y, 0) + num(p.displayHeight, worldHeight) / 2),
          w: num(p.displayWidth, worldWidth),
          h: num(p.displayHeight, worldHeight),
          depth: num(p.depth, spec.floors.length),
          alpha: num(p.alpha, layer.opacity == null ? 1 : num(layer.opacity, 1)),
          tint: p.tint == null ? null : hexColor(p.tint, null),
        });
        return;
      }
      if (layer.type !== "objectgroup") return;
      for (const obj of layer.objects || []) {
        if (!obj || obj.visible === false) continue;
        const kind = objectKind(obj);
        const p = propsOf(obj);
        const box = rectOf(obj);
        if (kind === "player_spawn" || layerName === "spawns" && kind === "spawn") {
          spec.world.spawn = { x: box.cx, y: box.cy };
          continue;
        }
        if (kind === "floor" || kind === "deck") {
          const key = str(p.textureKey || p.texture);
          if (!artUrl(key)) throw new Error("tiled_unknown_texture:" + key);
          spec.floors.push({
            key, x: box.cx, y: box.cy,
            w: num(p.displayWidth, box.width || 128),
            h: num(p.displayHeight, box.height || 128),
            depth: num(p.depth, 1), alpha: num(p.alpha, 1),
            tint: p.tint == null ? null : hexColor(p.tint, null),
          });
          continue;
        }
        if (kind === "prop" || kind === "generator" || kind === "emitter" || kind === "light" || layerName === "props") {
          const key = str(p.textureKey || p.texture);
          if (!key) continue;
          if (!artUrl(key)) throw new Error("tiled_unknown_texture:" + key);
          spec.props.push({
            key, x: box.cx, y: box.cy,
            w: num(p.displayWidth, box.width || 96),
            h: num(p.displayHeight, box.height || 96),
            depth: num(p.depth, kind === "light" ? 3 : 2),
            rotation: num(obj.rotation, 0) * Math.PI / 180,
            alpha: num(p.alpha, 1),
            role: kind === "prop" ? str(p.role, "prop") : kind,
          });
          if (kind === "light" || p.role === "light") spec.lights.push([box.cx, box.cy]);
          if (bool(p.solid, false)) {
            const inset = num(p.solidInset, 0.28);
            spec.blockers.push({
              x: box.cx, y: box.cy,
              w: Math.max(18, (box.width || num(p.displayWidth, 64)) * (1 - inset)),
              h: Math.max(18, (box.height || num(p.displayHeight, 64)) * (1 - inset)),
            });
          }
          continue;
        }
        if (kind === "blocker" || layerName === "collision") {
          spec.blockers.push({
            x: box.cx, y: box.cy,
            w: Math.max(8, box.width), h: Math.max(8, box.height),
          });
          continue;
        }
        if (kind === "hazard_lane" || kind === "hazard" || layerName === "hazards") {
          spec.hazards.push({
            id: str(obj.name, "hazard_" + spec.hazards.length),
            x: box.x, y: box.y, w: Math.max(8, box.width), h: Math.max(8, box.height),
            telegraphMs: num(p.telegraphMs, 1050),
            activeMs: num(p.activeMs, 260),
            idleMs: num(p.idleMs, 1700),
            damage: num(p.damage, 5),
            order: num(p.order, spec.hazards.length),
            cycleGroup: str(p.cycleGroup, "default"),
            startDelayMs: num(p.startDelayMs, 1250),
            color: hexColor(p.color, 0xe39b52),
          });
          continue;
        }
        if (kind === "enemy" || (layerName === "spawns" && ENEMY_TYPES.includes(kind))) {
          const type = ENEMY_TYPES.includes(str(p.enemyType || p.type, kind)) ? str(p.enemyType || p.type, kind) : "chaser";
          spec.enemies.push({
            x: box.cx, y: box.cy, type,
            hp: Math.max(1, num(p.hp, type === "sentinel" ? 39 : 12)),
            damage: Math.max(1, num(p.damage, type === "sentinel" ? 6 : 3)),
            delayMs: Math.max(0, num(p.delayMs, 800)),
            wave: Math.max(0, Math.floor(num(p.wave, 0))),
            spawnWhen: str(p.spawnWhen, "start"),
            elapsedMs: Math.max(0, num(p.elapsedMs, 0)),
            afterWave: Math.max(0, Math.floor(num(p.afterWave, 0))),
          });
          continue;
        }
        if (kind === "wave" || layerName === "pacing") {
          spec.waves.push({
            wave: Math.max(0, Math.floor(num(p.wave, spec.waves.length))),
            spawnWhen: str(p.spawnWhen, "start"),
            elapsedMs: Math.max(0, num(p.elapsedMs, 0)),
            afterWave: Math.max(0, Math.floor(num(p.afterWave, 0))),
            note: str(p.note, ""),
          });
        }
      }
    });

    if (!spec.floors.length) {
      spec.floors.push({
        key: "rf_outpost_deck", x: worldWidth / 2, y: worldHeight / 2,
        w: worldWidth + 140, h: worldHeight + 100, depth: 0, alpha: 1, tint: 0x95acb3,
      });
    }
    spec.hazards.sort((a, b) => a.order - b.order);
    spec.textures = collectTextures(spec);
    spec.textureUrls = Object.fromEntries(spec.textures.map(key => [key, artUrl(key)]));
    if (!spec.enemies.length) throw new Error("tiled_missing_enemies");
    return spec;
  }

  async function loadJson(url) {
    const response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok) throw new Error("tiled_fetch_failed:" + response.status);
    return response.json();
  }

  async function loadEncounter(url) {
    const map = typeof url === "object" ? url : await loadJson(url);
    return compileMap(map, typeof url === "string" ? url : "");
  }

  function validateMap(map) {
    const spec = compileMap(map, "");
    const missing = LAYER_NAMES.filter(name => !(map.layers || []).some(layer => String(layer.name || "").toLowerCase() === name));
    return { ok: missing.length === 0, missingLayers: missing, spec };
  }

  w.AlphaRelayFrontierTiledLoader = Object.freeze({
    LAYER_NAMES, ENEMY_TYPES, EXTRA_ART, artUrl, propsOf, compileMap, loadEncounter, validateMap,
  });
})(window);
