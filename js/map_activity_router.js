(function (global) {
  "use strict";

  let configuredAdapter = Object.create(null);

  function configure(adapter = {}) {
    if (!adapter || typeof adapter !== "object") return API;
    configuredAdapter = Object.assign({}, configuredAdapter, adapter);
    return API;
  }

  function resolveNode(nodeId, context) {
    const wantedId = String(nodeId || "").trim();
    const suppliedNode = context.node;
    if (suppliedNode && String(suppliedNode.id || "").trim() === wantedId) return suppliedNode;

    if (typeof context.getNode === "function") {
      const resolved = context.getNode(wantedId);
      if (resolved) return resolved;
    }

    const nodes = Array.isArray(global.DATA?.nodes) ? global.DATA.nodes : [];
    return nodes.find((node) => String(node?.id || "").trim() === wantedId) || null;
  }

  function warn(message, error) {
    try {
      if (error) console.warn(message, error);
      else console.warn(message);
    } catch (_) {}
  }

  function call(context, name, ...args) {
    const fn = context[name];
    if (typeof fn !== "function") return undefined;
    return fn(...args);
  }

  function openBuilding(context, node, buildingId) {
    return call(context, "openBuilding", buildingId, node.name, node.desc);
  }

  async function ensureRuntime(context, adapterName, globalName) {
    const adapterEnsure = context[adapterName];
    if (typeof adapterEnsure === "function") return await adapterEnsure();
    const globalEnsure = global[globalName];
    if (typeof globalEnsure === "function") return await globalEnsure();
    return false;
  }

  function requestFullscreen(context) {
    try {
      if (typeof context.requestFullscreen === "function") context.requestFullscreen();
      else global.requestTelegramFullscreen?.();
    } catch (_) {}
  }

  async function openAlphaDen(context, node, buildingId) {
    if (typeof context.openAlphaDen === "function") {
      const opened = await context.openAlphaDen(node);
      if (opened !== false) return opened;
    } else {
      try {
        await ensureRuntime(context, "ensureAlphaDen", "ensureAlphaDenLoaded");
        if (typeof global.AlphaDen?.open === "function") {
          global.AlphaDen.open();
          return true;
        }
      } catch (error) {
        warn("[AlphaDen] load/open failed", error);
      }
    }

    if (typeof context.onAlphaDenUnavailable === "function") {
      context.onAlphaDenUnavailable(node);
      return false;
    }
    return openBuilding(context, node, buildingId);
  }

  async function openRecoveryFromHub({ canProceed, onNavigate } = {}) {
    const context = configuredAdapter;
    const allowed = () => typeof canProceed !== "function" || canProceed();
    if (!allowed() || typeof context.isNodeUnlocked !== "function") return false;
    if (!resolveNode("abandoned_wallets", context)) await call(context, "loadRecoveryCatalog");
    const node = resolveNode("abandoned_wallets", context);
    if (!allowed() || node?.buildingId !== "abandoned_wallets_vault" ||
        node.action !== "building_enter" || !call(context, "getRegion", node.region)) return false;
    if (!context.isNodeUnlocked(node)) {
      if (typeof context.openLocked !== "function") return false;
      onNavigate?.();
      await context.openLocked(node);
      return true;
    }
    await ensureRuntime(context, "ensureSlots", "ensureSlotsLoaded");
    if (!allowed() || !context.isNodeUnlocked(node) || typeof global.Slots?.open !== "function") return false;
    onNavigate?.();
    // Slots owns the server state check, disabled actions and any offline message.
    await global.Slots.open({ buildingId: node.buildingId, name: node.name, desc: node.desc });
    return true;
  }

  function independentDestination(node) {
    const id = String(node?.id || "");
    const buildingId = String(node?.buildingId || id);
    const action = node?.action;
    if ([id, buildingId].includes("phantom_nodes")) return "influence";
    if ([id, buildingId].includes("blood_moon_tower") || action === "open_bloodmoon") return "bloodmoon";
    if ([id, buildingId].includes("oracle_void_doorway") || action === "open_oracle") return "oracle";
    if ([id, buildingId].includes("burned_archive") || action === "open_burned_archive") return "archive";
    if ([id, buildingId].includes("edge_of_chain") || action === "open_siege") return "siege";
    if ([id, buildingId].includes("dead_relay_exchange") || action === "open_signal_broker") return "relay";
    if ([id, buildingId].includes("howl_treasury") || action === "open_howl_treasury") return "treasury";
    if ([id, buildingId].includes("alpha_den") || action === "open_alpha_den") return "den";
    return null;
  }

  // A map entry is not permission to start gameplay. Destinations retain all
  // eligibility, progression, economy and challenge checks.
  function entryAccess(nodeId, suppliedNode) {
    const node = resolveNode(nodeId, { ...configuredAdapter, node: suppliedNode });
    if (!node) return "unknown";
    const destination = independentDestination(node);
    if (destination === "relay") {
      if (global.WorldExploration?.getSnapshot?.()?.valid !== true) return "unknown";
      const allowed = global.WorldExploration?.canOpenDeadRelay?.();
      return allowed === true ? "ready" : allowed === false ? "locked" : "unknown";
    }
    if (destination) return "ready";
    if (node.action === "coming_soon") return "sealed";
    if (typeof configuredAdapter.isNodeUnlocked !== "function" || !node.action) return "unknown";
    return configuredAdapter.isNodeUnlocked(node) ? "ready" : "requirements";
  }

  async function open(nodeId, options = {}) {
    const context = Object.assign({}, configuredAdapter, options || {});
    const id = String(nodeId || "").trim();
    const node = resolveNode(id, context);
    if (!node) {
      warn(`[MapActivityRouter] Unknown map node: ${id || "(empty)"}`);
      return false;
    }

    const buildingId = String(node.buildingId || node.id || "");
    const destination = independentDestination(node);
    const unlocked = typeof context.unlocked === "boolean"
      ? context.unlocked
      : (typeof context.isNodeUnlocked === "function" ? !!context.isNodeUnlocked(node) : true);

    if (context.closeMap !== false && typeof context.closeMap === "function") {
      await context.closeMap({ source: `building:${buildingId}` });
    }

    // These runtime overrides intentionally precede metadata and region-lock handling.
    if (destination === "influence") {
      const title = String(node.name || buildingId).replaceAll("_", " ");
      if (typeof global.Influence?.open === "function") return global.Influence.open(buildingId, title);
      warn("[Influence] module not ready");
      return openBuilding(context, node, buildingId);
    }

    if (destination === "bloodmoon") {
      try {
        await ensureRuntime(context, "ensureBloodMoon", "ensureBloodMoonLoaded");
        if (typeof global.BloodMoon?.open === "function") {
          requestFullscreen(context);
          return global.BloodMoon.open();
        }
      } catch (error) {
        warn("[BloodMoon] load/open failed", error);
      }
      return openBuilding(context, node, buildingId);
    }

    if (destination === "oracle") {
      try {
        await ensureRuntime(context, "ensureOracle", "ensureOracleLoaded");
        if (typeof global.Oracle?.open === "function") return global.Oracle.open();
      } catch (error) {
        warn("[Oracle] load/open failed", error);
      }
      return openBuilding(context, node, buildingId);
    }

    if (destination === "treasury") {
      if (typeof global.HowlTreasury?.open === "function") return global.HowlTreasury.open();
      return openBuilding(context, node, buildingId);
    }

    if (destination === "archive") {
      if (typeof context.openArchiveNodeSheet === "function") return context.openArchiveNodeSheet(node);
      return openBuilding(context, node, buildingId);
    }

    if (destination === "den") {
      return await openAlphaDen(context, node, buildingId);
    }

    if (destination === "relay") {
      if (!global.WorldExploration?.canOpenDeadRelay?.()) {
        global.WorldExploration?.showDeadRelayLocked?.();
        return false;
      }
      if (typeof global.SignalBroker?.open === "function") return global.SignalBroker.open();
      return openBuilding(context, node, buildingId);
    }

    if (destination === "siege") {
      try {
        await ensureRuntime(context, "ensureSiege", "ensureSiegeLoaded");
        if (typeof global.Siege?.open === "function") {
          requestFullscreen(context);
          return global.Siege.open();
        }
      } catch (error) {
        warn("[Siege] load/open failed", error);
      }
      if (!unlocked) return await call(context, "openLocked", node);
      return false;
    }

    if (!unlocked) return await call(context, "openLocked", node);

    if (
      id === "abandoned_wallets" ||
      (
        node.action === "building_enter" &&
        (buildingId === "abandoned_wallets_vault" || node.buildingId === "abandoned_wallets_vault")
      )
    ) {
      try {
        await ensureRuntime(context, "ensureSlots", "ensureSlotsLoaded");
        if (typeof global.Slots?.open === "function") {
          return global.Slots.open({ buildingId: node.buildingId || buildingId, name: node.name, desc: node.desc });
        }
      } catch (error) {
        warn("[RecoveryTerminal] load/open failed", error);
      }
      return openBuilding(context, node, buildingId);
    }

    if (node.action === "coming_soon") return openBuilding(context, node, buildingId);

    if (
      id === "broken_contracts" ||
      node.action === "open_broken_contracts" ||
      node.buildingId === "broken_contracts_hub"
    ) {
      if (typeof global.BrokenContracts?.open === "function") {
        return global.BrokenContracts.open({ buildingId: node.buildingId || node.id, name: node.name, desc: node.desc });
      }
      return openBuilding(context, node, node.buildingId || buildingId);
    }

    if (id === "moon_lab" || (node.action === "building_enter" && node.buildingId === "moonlab_fortress")) {
      try {
        await ensureRuntime(context, "ensureFortress", "ensureFortressLoaded");
        if (typeof global.Fortress?.open === "function") return global.Fortress.open();
      } catch (error) {
        warn("[Fortress] load/open failed", error);
      }
      return openBuilding(context, node, buildingId);
    }

    if (
      id === "testnet_wastes_dojo" ||
      id === "testnet_wastes" ||
      (node.action === "building_enter" && node.buildingId === "testnet_wastes_dojo")
    ) {
      try {
        await ensureRuntime(context, "ensureDojo", "ensureDojoLoaded");
        if (typeof global.Dojo?.open === "function") return global.Dojo.open();
      } catch (error) {
        warn("[Dojo] load/open failed", error);
      }
      return openBuilding(context, node, buildingId);
    }

    if (
      id === "alpha_network_hq" ||
      node.buildingId === "faction_hq" ||
      node.action === "open_faction_hq" ||
      node.buildingId === "alpha_network_hq_shop"
    ) {
      if (typeof global.FactionHQ?.open === "function") return global.FactionHQ.open();
      if (typeof global.Shop?.open === "function") return global.Shop.open();
      return openBuilding(context, node, buildingId);
    }

    if (
      id === "vault_forge" ||
      node.action === "open_forge" ||
      node.gameplay?.type === "forge"
    ) {
      const forgeBuildingId = node.buildingId || node.id || "forge";
      return global.Forge?.open?.({ buildingId: forgeBuildingId, name: node.name, desc: node.desc });
    }

    if (node.action === "building_enter" && node.buildingId) {
      return call(context, "openBuilding", node.buildingId, node.name, node.desc);
    }

    const region = typeof context.getRegion === "function" ? context.getRegion(node.region) : null;
    if (region && (region.desc || node.desc) && typeof context.openRegionSheet === "function") {
      return context.openRegionSheet(node, region);
    }
    return call(context, "openRegion", node.region);
  }

  const API = Object.freeze({ configure, open, entryAccess, openRecoveryFromHub });
  global.MapActivityRouter = API;
})(window);
