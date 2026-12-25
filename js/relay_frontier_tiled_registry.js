// Feature-flagged room registry for Tiled JSON Relay Frontier encounters.
// Default OFF. Production RF01 / RF02 / Frontier V1 stay on their existing loaders.
(function (w) {
  "use strict";

  const FLAG_KEY = "ah.rf.tiled.v1";
  const KILL_KEY = "ah.rf.tiled.kill";
  const ROOT = "assets/world_exploration/relay_frontier_tiled/";
  const ROOMS = Object.freeze([
    Object.freeze({
      id: "rf_tiled_split_gallery",
      sectorId: "relay_frontier_tiled_split_gallery",
      displayName: "Split Relay Gallery",
      mapUrl: ROOT + "rf_tiled_split_gallery.tmj",
    }),
    Object.freeze({
      id: "rf_tiled_crossfire_pit",
      sectorId: "relay_frontier_tiled_crossfire_pit",
      displayName: "Crossfire Surge Pit",
      mapUrl: ROOT + "rf_tiled_crossfire_pit.tmj",
    }),
    Object.freeze({
      id: "rf_tiled_vault_ring",
      sectorId: "relay_frontier_tiled_vault_ring",
      displayName: "Vault Ring Lockdown",
      mapUrl: ROOT + "rf_tiled_vault_ring.tmj",
    }),
  ]);

  const readStore = key => {
    try { return w.localStorage.getItem(key); } catch (_) { return null; }
  };
  const queryFlag = () => {
    try { return new URLSearchParams(w.location?.search || "").has("rfTiled"); } catch (_) { return false; }
  };

  function killed() {
    if (w.AH_RELAY_FRONTIER_TILED === false) return true;
    return readStore(KILL_KEY) === "1" || readStore(FLAG_KEY) === "0";
  }

  function enabled() {
    if (killed()) return false;
    if (w.AH_RELAY_FRONTIER_TILED === true) return true;
    if (readStore(FLAG_KEY) === "1") return true;
    return queryFlag();
  }

  function list() {
    return ROOMS.map(room => ({ ...room }));
  }

  function get(id) {
    const key = String(id || "");
    return ROOMS.find(room => room.id === key || room.sectorId === key) || null;
  }

  function resolveMapUrl(url) {
    const value = String(url || "");
    if (/\.(tmj|json)$/i.test(value)) return value;
    const room = get(value);
    return room ? room.mapUrl : "";
  }

  async function ensureLoaded() {
    const load = w.AHBootLoaders?.ensureRelayFringe02RoomLoaded;
    if (typeof load === "function") await load(w.apiPost, w.Telegram?.WebApp);
    else {
      const inject = src => new Promise((resolve, reject) => {
        if ([...document.scripts].some(script => String(script.src || "").includes(src.split("?")[0]))) return resolve(true);
        const el = document.createElement("script");
        el.src = src; el.onload = () => resolve(true); el.onerror = () => reject(new Error("load_failed:" + src));
        document.head.appendChild(el);
      });
      if (!w.Phaser) await inject("vendor/phaser/4.2.1/phaser.min.js");
      if (!w.AlphaActionSectorRuntime) await inject("js/action_sector_runtime.js");
      if (!w.AlphaSectorCombatConfig) await inject("js/sector_combat_config.js");
      if (!w.AlphaRelayFringe02Room) await inject("js/relay_fringe_02_room.js");
    }
    const inject = src => new Promise((resolve, reject) => {
      if ([...document.scripts].some(script => String(script.src || "").includes(src.split("?")[0]))) return resolve(true);
      const el = document.createElement("script");
      el.src = src; el.onload = () => resolve(true); el.onerror = () => reject(new Error("load_failed:" + src));
      document.head.appendChild(el);
    });
    if (!w.AlphaRelayFrontierFX) await inject("js/relay_frontier_fx.js?presentation=3");
    if (!w.AlphaRelayFrontierTiledLoader) await inject("js/relay_frontier_tiled_loader.js");
    if (!w.AlphaRelayFrontierTiledRoom) await inject("js/relay_frontier_tiled_room.js");
    return w.AlphaRelayFrontierTiledRoom;
  }

  async function open(id, options = {}) {
    if (!enabled()) return false;
    const room = get(id);
    if (!room) return false;
    const api = await ensureLoaded();
    return api.open({
      encounterId: room.id,
      mapUrl: room.mapUrl,
      combatProfile: options.combatProfile,
      onClose: options.onClose,
    });
  }

  w.AlphaRelayFrontierTiledRegistry = Object.freeze({
    FLAG_KEY, KILL_KEY, ROOMS, enabled, killed, list, get, resolveMapUrl, ensureLoaded, open,
    close: options => w.AlphaRelayFrontierTiledRoom?.close?.(options),
    isOpen: () => !!w.AlphaRelayFrontierTiledRoom?.isOpen?.(),
  });
})(window);
