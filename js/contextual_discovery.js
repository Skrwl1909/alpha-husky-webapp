(function (global) {
  "use strict";
  const KEY = "ah.contextualDiscovery.v1";
  let saved = { seen: 0, improved: false };
  try { saved = { ...saved, ...JSON.parse(global.localStorage.getItem(KEY) || "{}") }; } catch (_) {}
  let facts = {}, active = null, card = null, paused = false, probing = false, lastProbe = 0, availabilityPromise = null;
  const definitions = [
    { id: "stats", eligible: (f, i) => !!f.improved || !!(i.firstSignal?.eligible && i.firstSignal.state === "COMPLETED"), scout: "Your build grew stronger. Stats shows what changed.", destination: "stats", consumed: 1 },
    { id: "forge", eligible: f => !!f.forge, scout: "Your equipped gear has room to grow. The Forge can improve it with the materials you own.", destination: "forge", consumed: 2 },
    { id: "skin", eligible: f => !!f.skin, scout: "You own another look. Open Skins to make it yours.", destination: "skins", consumed: 4 },
    { id: "daily", eligible: f => !!f.daily, scout: "Looking for a daily trail? The Quest Board has activities to return to.", destination: "quests", consumed: 8 }
  ];
  function persist() { try { global.localStorage.setItem(KEY, JSON.stringify(saved)); } catch (_) {} }
  function coreComplete(inputs) {
    const fs = inputs?.firstSignal || inputs?.tutorial?.first_signal;
    if (fs?.eligible && fs.state === "COMPLETED" && fs.world_discovery) return fs.world_discovery === "done";
    const cp = inputs?.campaign, camp = cp?.campaign;
    if (!cp || cp.ok !== true) return false;
    if (!fs && cp.eligible !== false) return false;
    if (fs?.eligible && fs.state !== "COMPLETED") return false;
    if (cp.eligible && cp.show !== false && !camp?.markLeft) return false;
    return true;
  }
  function resolve(inputs, state, context, seen = saved.seen) {
    if (!coreComplete(inputs) || !context?.safe || context.blocked) return null;
    return definitions.find(d => !(seen & d.consumed) && d.eligible(state, inputs)) || null;
  }
  function visible(id) {
    const el = document.getElementById(id);
    return !!(el && !el.hidden && el.getClientRects().length && global.getComputedStyle(el).visibility !== "hidden");
  }
  function context() {
    const stack = global.AH_NAV?.stack;
    const top = stack?.length ? stack[stack.length - 1] : null;
    return {
      safe: document.visibilityState !== "hidden" && visible("hubBack") && (!top || top === "hubBack")
        && !["tacticalOpsRoot", "missionsModal", "campaignBack", "equipped-root"].some(visible)
        && !global.Onboarding?.isOpen?.() && !global.Awakening?.isOpen?.() && !global.Oath?.isOpen?.(),
      blocked: !global.StoryDelivery?.contextualDiscoveryReady?.()
        || !!(document.getElementById("ahScoutGuide")?.isConnected && document.getElementById("ahScoutGuide").dataset.beat !== "32")
    };
  }
  // A career goal is an optional projection of an existing Forge quote, not
  // another progression record. Never estimate missing materials or rewards.
  const gearMaterials = [["bones", "Bones"], ["scrap", "Scrap"], ["rune_dust", "Rune Dust"]];
  function forgeGoal(data) {
    const amount = value => Number.isSafeInteger(value) && value >= 0;
    let best = null;
    for (const item of Array.isArray(data?.equipped) ? data.equipped : []) {
      if (!item || typeof item.key !== "string" || !item.key || typeof item.name !== "string" ||
          !item.name.trim() || item.name === item.key || typeof item.slot !== "string" ||
          !item.slot || item.slot.toLowerCase() === "pet" || !amount(item.stars) ||
          !amount(item.maxStars) || item.stars >= item.maxStars || item.upgradePreview?.atCap ||
          typeof item.canUpgrade !== "boolean") continue;
      const cost = item.upgradePreview?.cost || item.costNext;
      if (!cost || Object.keys(cost).some(key => !gearMaterials.some(([asset]) => key === asset)) ||
          !gearMaterials.every(([asset]) => amount(cost[asset]))) continue;
      const rows = gearMaterials.filter(([asset]) => cost[asset] > 0).map(([asset, label]) => ({
        asset, label, need: cost[asset], have: item.upgradePreview?.materials?.have?.[asset] ?? data.balances?.[asset]
      }));
      if (!rows.length || rows.some(row => !amount(row.have))) continue;
      const missing = rows.filter(row => row.have < row.need);
      if (item.canUpgrade !== !missing.length || !missing.length) continue;
      if (!best || missing.length < best.missing.length) best = {
        key: item.key, name: item.name.trim(), stars: item.stars + 1, missing
      };
    }
    return best;
  }
  function goalActor() {
    const session = global.__ahAlphaAccountSession;
    const token = session?.sessionToken || session?.session_token;
    return token ? "session:" + token : global.Telegram?.WebApp?.initData || session || null;
  }
  let forgeGoalActor = null, forgeReadEpoch = 0;
  function observe(path, out) {
    if (!out || out.ok !== true) {
      if (path === "/webapp/forge/state") { facts.forgeGoal = null; facts.forge = false; }
      return;
    }
    const data = out.data || out;
    if (path === "/webapp/forge/upgrade") { saved.improved = true; persist(); facts.forge = false; facts.forgeGoal = null; ++forgeReadEpoch; lastProbe = 0; }
    if (path === "/webapp/forge/state") {
      facts.forgeGoal = forgeGoal(data);
      forgeGoalActor = goalActor();
      facts.forge = Array.isArray(data.equipped) && data.equipped.some(it => {
        if (!it?.key || it.canUpgrade !== true || !it.costNext || !(Number(it.stars) < Number(it.maxStars))) return false;
        // Match Forge's unresolved companion guard without depending on its optional release.
        const key = String(it.key).trim(), name = String(it.name || "").trim();
        return !(String(it.slot || "").toLowerCase() === "pet" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key) &&
          (!name || name.toLowerCase() === key.toLowerCase()));
      });
    }
    if (path === "/webapp/skins") {
      const owned = Array.isArray(data.owned) ? data.owned : [];
      const equipped = data.equipped?.skin || data.active || "default";
      facts.skin = Array.isArray(data.skins) && data.skins.some(s => s.key && s.key !== "default" && s.key !== equipped && owned.includes(s.key)
        && !s.preview_only && s.acquisition !== "spins_only" && !["spins", "spins_only"].includes(s.unlock?.kind));
    }
    if (path === "/webapp/quests/state") {
      const board = data.board && !Array.isArray(data.board) ? data.board : data;
      const grouped = board.board && !Array.isArray(board.board) && typeof board.board === "object" ? board.board : board;
      const candidates = [
        ...(Array.isArray(grouped.ready) ? grouped.ready.map(q => ({ ...q, status: q.status || "ready" })) : []),
        ...(Array.isArray(grouped.available) ? grouped.available.map(q => ({ ...q, status: q.status || "available" })) : []),
        ...(Array.isArray(board.board) ? board.board : []),
        ...(Array.isArray(board.quests) ? board.quests : [])
      ];
      facts.daily = candidates.some(q => {
        const category = String(q?.category || q?.type || "").toLowerCase();
        const status = String(q?.status || "").toLowerCase();
        return ["daily", "daily_pack"].includes(category) && ["ready", "available"].includes(status);
      });
    }
    // Re-evaluate only the guide; never perform a gameplay action from a response.
    if (["/webapp/forge/upgrade", "/webapp/forge/state", "/webapp/skins", "/webapp/quests/state"].includes(path)) {
      global.StoryDelivery?.refreshHub?.("next_move_availability");
      refresh();
    }
  }
  async function probe(forNextMove = false) {
    if (availabilityPromise) return availabilityPromise;
    if (!forNextMove && Date.now() - lastProbe < 60000) return;
    const api = global.S?.apiPost || global.apiPost;
    if (typeof api !== "function") return;
    probing = true; lastProbe = Date.now();
    const paths = [[2, "/webapp/forge/state"], [4, "/webapp/skins"], [8, "/webapp/quests/state"]];
    availabilityPromise = Promise.allSettled(paths.filter(([bit]) => forNextMove || !(saved.seen & bit)).map(async ([, path]) => {
      const actor = goalActor(), epoch = forgeReadEpoch;
      try { const out = await api(path, {}); if (actor === goalActor() && (path !== "/webapp/forge/state" || epoch === forgeReadEpoch)) observe(path, out); } catch (_) { /* unavailable means no discovery */ }
    }));
    await availabilityPromise;
    availabilityPromise = null; probing = false;
  }
  function hide() { card?.remove(); }
  function dismiss() { if (active) { saved.seen |= active.consumed; persist(); } active = null; paused = true; hide(); }
  async function refreshNextMoveDestination(destination) {
    const path = { forge: "/webapp/forge/state", skins: "/webapp/skins", quests: "/webapp/quests/state" }[destination];
    const fact = { forge: "forge", skins: "skin", quests: "daily" }[destination];
    const api = global.S?.apiPost || global.apiPost;
    if (!path || typeof api !== "function") return false;
    const actor = goalActor(), epoch = forgeReadEpoch;
    try {
      const out = await api(path, {});
      if (actor !== goalActor() || (destination === "forge" && epoch !== forgeReadEpoch) || out?.ok !== true) { if (destination === "forge") { facts.forgeGoal = null; facts.forge = false; } return false; }
      observe(path, out);
      // A confirmed but unavailable option is handled by the route validator.
      return typeof facts[fact] === "boolean";
    } catch (_) { if (destination === "forge") { facts.forgeGoal = null; facts.forge = false; } return false; }
  }
  async function openDestination(destination, options = {}) {
    if (destination === "stats") {
      const button = document.querySelector('#charBack [data-action="stats"]');
      if (!button || !global.Stats?.refresh) return false;
      global.HomeNav?.closeAll?.(); button.click(); return true;
    }
    const route = { forge: global.Forge, skins: global.Skins, quests: global.Quests }[destination];
    if (typeof route?.open !== "function") return false;
    global.HomeNav?.closeAll?.();
    try {
      const opened = await (destination === "forge" && options.upgradeKey && typeof route.openUpgrade === "function"
        ? route.openUpgrade(options.upgradeKey) : route.open()) !== false;
      if (!opened && options.fromHub) global.HomeNav?.openHub?.();
      return opened;
    } catch (error) {
      if (options.fromHub) global.HomeNav?.openHub?.();
      throw error;
    }
  }
  async function go() {
    const choice = active, inputs = global.StoryDelivery?.gatherInputs?.(), ctx = context();
    if (!choice || !coreComplete(inputs) || !ctx.safe || ctx.blocked) return false;
    // Check current availability again, without changing any unlock or owned item.
    const path = { forge: "/webapp/forge/state", skin: "/webapp/skins", daily: "/webapp/quests/state" }[choice.id];
    if (path) {
      const api = global.S?.apiPost || global.apiPost;
      try { const out = await api(path, {}); if (out?.ok !== true) return false; observe(path, out); } catch (_) { return false; }
    }
    const current = context();
    if (!current.safe || current.blocked || !choice.eligible({ ...facts, improved: saved.improved }, global.StoryDelivery.gatherInputs())) return false;
    const ok = await openDestination(choice.destination);
    if (ok) dismiss();
    return ok;
  }
  function refresh() {
    const ctx = context(), inputs = global.StoryDelivery?.gatherInputs?.();
    if (!ctx.safe) { hide(); if (!visible("hubBack")) { active = null; paused = false; } return; }
    if (ctx.blocked || !coreComplete(inputs)) { hide(); return; }
    if (!probing) void probe();
    if (paused) return;
    const state = { ...facts, improved: saved.improved };
    if (active && !active.eligible(state, inputs)) { active = null; hide(); }
    const next = active || resolve(inputs, state, ctx);
    const host = document.getElementById("hubStoryRoot");
    if (!next || !host || !global.Missions?.renderScoutVoice) return;
    if (!card) {
      card = document.createElement("aside"); card.id = "ahContextualDiscovery";
      card.className = "ah-scout-context"; card.setAttribute("aria-label", "Scout discovery");
    }
    if (card.dataset.discovery !== next.id) {
      card.dataset.discovery = next.id;
      card.innerHTML = global.Missions.renderScoutVoice(next.scout)
        + '<div class="ah-context-actions"><button type="button" data-context-go>GO</button><button type="button" data-context-dismiss>Dismiss</button></div><small role="status"></small>';
      card.querySelector("[data-context-dismiss]").onclick = dismiss;
      card.querySelector("[data-context-go]").onclick = async function () {
        this.disabled = true;
        try { if (!await go()) card.querySelector('[role="status"]').textContent = "Unavailable right now. Try later."; }
        catch (_) { card.querySelector('[role="status"]').textContent = "Could not open. Try later."; }
        finally { this.disabled = false; }
      };
    }
    active = next; saved.seen |= next.consumed; persist();
    const secondaryScout = document.getElementById("ahScoutGuide");
    if (secondaryScout?.dataset.beat === "32") secondaryScout.remove();
    host.appendChild(card);
  }
  function reset() { ++forgeReadEpoch; saved = { seen: 0, improved: false }; facts = {}; active = null; paused = false; lastProbe = 0; hide(); try { global.localStorage.removeItem(KEY); } catch (_) {} }
  function init() {
    const style = document.createElement("style");
    style.textContent = '.ah-scout-context{margin-top:12px;padding:10px;border:1px solid #91e2ff2e;border-radius:14px;background:#08121df0;color:#eef8ff}.ah-scout-context .m-debrief-voice{display:flex;gap:10px;align-items:flex-start}.ah-scout-context .m-debrief-avatar,.ah-scout-context .m-debrief-avatar-fallback{width:44px;height:44px;flex:0 0 44px;border-radius:12px;object-fit:cover}.ah-scout-context .m-debrief-copy{min-width:0}.ah-scout-context .m-report-label{font-size:11px;letter-spacing:.1em;font-weight:900;color:#9fd6ff}.ah-scout-context .m-debrief-line{font-size:13px;line-height:1.4}.ah-context-actions{display:flex;justify-content:flex-end;gap:12px}.ah-context-actions button{min-height:44px;padding:8px 12px;border:0;background:transparent;color:#bdd7e8;cursor:pointer}';
    document.head.appendChild(style);
    global.StoryDelivery?.subscribe(refresh);
    const hub = document.getElementById("hubBack");
    if (hub) new MutationObserver(refresh).observe(hub, { attributes: true, attributeFilter: ["style", "data-open"] });
    document.addEventListener("visibilitychange", refresh);
    refresh();
  }
  global.ContextualDiscovery = { resolve, coreComplete, observe, refresh, go, dismiss, openDestination, reset,
    refreshNextMoveDestination,
    nextMoveFacts: () => ({ daily: !!facts.daily, forge: !!facts.forge, skin: !!facts.skin, forgeGoal: forgeGoalActor !== null && forgeGoalActor === goalActor() ? facts.forgeGoal || null : null }),
    refreshNextMoveAvailability: () => { facts = {}; return probe(true); }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true }); else init();
})(window);
