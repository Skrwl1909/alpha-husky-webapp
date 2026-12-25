(function () {
  const POLL_MS = 60 * 1000;
  const MAX_HIGHLIGHTS = 2;
  const STYLE_ID = "cta-surface-css";

  const STATE = {
    apiPost: null,
    tg: null,
    dbg: false,
    expanded: false,
    root: null,
    cardRoot: null,
    highlightsRoot: null,
    pollTimer: 0,
    initDone: false,
    lastData: null,
    owner: null,
    ownerEpoch:0,
    loadPromise: null,
    lastLoadAt: 0,
    visHandler: null,
    pageShowHandler: null,
    tacticalMissions: { breach: "unknown", recover: "unknown" },
  };
  const stateSubscribers = new Set();

  function log(...args) {
    if (typeof STATE.dbg === "function") {
      try { STATE.dbg("[CTA]", ...args); } catch (_) {}
      return;
    }
    if (STATE.dbg) {
      console.debug("[CTA]", ...args);
    }
  }

  function warn(...args) {
    if (STATE.dbg) {
      console.warn("[CTA]", ...args);
    }
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  const STATE_STALE_MS = 45 * 1000;

  function getApiPost() {
    const fn = STATE.apiPost || window.apiPost || window.S?.apiPost || null;
    return typeof fn === "function" ? fn : null;
  }

  function escAttr(value) {
    return String(value || "")
      .replaceAll("\\", "\\\\")
      .replaceAll('"', '\\"');
  }

  function asText(value) {
    return String(value ?? "").trim();
  }

  function asInt(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function cloneReadonlyStateValue(value, seen = new WeakMap()) {
    if (value == null || typeof value !== "object") return value;
    if (seen.has(value)) return seen.get(value);
    const copy = Array.isArray(value) ? [] : {};
    seen.set(value, copy);
    for (const key of Object.keys(value)) copy[key] = cloneReadonlyStateValue(value[key], seen);
    return Object.freeze(copy);
  }

  function requestOwner() {
    const session = window.__ahAlphaAccountSession;
    const token = session?.sessionToken || session?.session_token;
    const tg = window.Telegram?.WebApp;
    return token ? "session:" + token : tg?.initData ? "telegram:" + tg.initData + ":" + String(tg.initDataUnsafe?.user?.id || "") : session || null;
  }

  function syncOwner() {
    const owner = requestOwner();
    if (STATE.owner !== owner) {
      STATE.owner = owner;
      ++STATE.ownerEpoch;
      STATE.lastData = null;
      STATE.lastLoadAt = 0;
      STATE.loadPromise = null;
      STATE.tacticalMissions = { breach: "unknown", recover: "unknown" };
      STATE.tacticalRevision = null;
      STATE.worldProjection = null;
    }
    return owner;
  }

  function getState() {
    syncOwner();
    return STATE.lastData ? cloneReadonlyStateValue(STATE.lastData) : null;
  }

  function notifyStateSubscribers(reason) {
    if (!stateSubscribers.size) return;
    const state = getState();
    if (!state) return;
    const event = Object.freeze({ reason: String(reason || "update"), state });
    for (const listener of Array.from(stateSubscribers)) {
      try { listener(event); } catch (error) { console.warn("[CTA] state subscriber failed", error); }
    }
  }

  function subscribe(listener, options = {}) {
    if (typeof listener !== "function") return () => {};
    stateSubscribers.add(listener);
    if (options?.emitCurrent) {
      const state = getState();
      if (state) {
        try { listener(Object.freeze({ reason: "current", state })); } catch (error) { console.warn("[CTA] state subscriber failed", error); }
      }
    }
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      return stateSubscribers.delete(listener);
    };
  }

  function prettifyKind(kind) {
    const raw = asText(kind);
    if (!raw) return "";
    return raw
      .replaceAll("_", " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
  }

  function prettifyNodeId(nodeId) {
    const raw = asText(nodeId).toLowerCase();
    if (!raw) return "";
    return raw
      .replaceAll("_", " ")
      .replaceAll("-", " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
  }

  function primaryNodeLabel(primary) {
    return prettifyNodeId(primary?.target?.nodeId);
  }

  const PRIMARY_PLAYBOOK = {
    bloodmoon_claim_ready: {
      context: "Event Pressure",
      now: "Claim your Blood-Moon rewards",
      why: (primary) => asText(primary.subtitle) || "Your event run is complete and rewards are waiting.",
      reward: (primary) => {
        const n = asInt(primary?.meta?.claimCount, 0);
        return n > 0
          ? `${n} reward${n === 1 ? "" : "s"} ready to claim right now.`
          : "Secure your event rewards before the window closes.";
      },
      go: "Claim rewards",
      stakes: "Reset wipes this tower payout; unclaimed runs fund no war chest.",
    },
    bloodmoon_live: {
      context: "Event Pressure",
      now: "Join the Blood-Moon push",
      why: (primary) => asText(primary.subtitle) || "Live waves are active in the tower right now.",
      reward: "Earn claimable event rewards for your faction.",
      go: "Join Blood-Moon",
      stakes: "Ignore this breach and tower pressure spills across nearby fronts.",
    },
    fortress_ready: {
      context: "Co-op Raid",
      now: "Enter Moon Lab Fortress",
      why: (primary) => asText(primary.subtitle) || "A raid window is open for your team.",
      reward: "Clear boss stages for strong raid rewards.",
      go: "Enter fortress",
    },
    mission_ready: {
      context: "Progression",
      now: (primary) => {
        const title = asText(primary.title);
        if (!title) return "Your mission is ready to resolve";
        return title.replace(/\bis ready\b/i, "ready to resolve");
      },
      why: (primary) => asText(primary.subtitle) || "Your mission timer is complete and waiting.",
      reward: "Collect mission rewards and unlock your next move.",
      go: "Resolve mission",
    },
    siege_running_defense: {
      context: "Faction Frontline",
      now: (primary) => {
        const node = primaryNodeLabel(primary);
        return node ? `Defend ${node} now` : "Defend the live siege";
      },
      why: (primary) => asText(primary.subtitle) || "Your faction can lose this node without a response.",
      reward: "Hold territory and secure siege rewards.",
      go: "Join defense",
      stakes: "If defenders break, attackers open the corridor behind this node.",
    },
    siege_forming_defense: {
      context: "Faction Frontline",
      now: (primary) => {
        const node = primaryNodeLabel(primary);
        return node ? `Prepare defense at ${node}` : "Prepare defense for the siege";
      },
      why: (primary) => asText(primary.subtitle) || "Attackers are gathering and pressure is rising.",
      reward: "Help your faction lock the line before launch.",
      go: "Take watch",
      stakes: "No early defense means attackers launch with first-strike control.",
    },
    siege_running_attack: {
      context: "Faction Frontline",
      now: (primary) => {
        const node = primaryNodeLabel(primary);
        return node ? `Push the siege at ${node}` : "Push the live siege";
      },
      why: (primary) => asText(primary.subtitle) || "Your faction can capture this node right now.",
      reward: "Win control and siege payouts for your side.",
      go: "Join attack",
      stakes: "Stall here and defenders reset shields, sealing the corridor again.",
    },
    siege_forming_attack: {
      context: "Faction Frontline",
      now: (primary) => {
        const node = primaryNodeLabel(primary);
        return node ? `Join siege formation at ${node}` : "Join siege formation now";
      },
      why: (primary) => asText(primary.subtitle) || "Your faction is preparing an attack window.",
      reward: "Help trigger the assault and gain map control.",
      go: "Join formation",
      stakes: "Miss formation and this assault window closes before launch.",
    },
    node_contested: {
      context: "World Pressure",
      now: (primary) => {
        const node = primaryNodeLabel(primary);
        return node ? `Patrol ${node}` : "Patrol the contested node";
      },
      why: (primary) => asText(primary.subtitle) || "Control is unstable and can flip quickly.",
      reward: "Build faction pressure where it matters most.",
      go: "Open contested node",
      stakes: "Lose this scar and rival doctrine sets pressure for the hour.",
    },
    node_hot: {
      context: "World Pressure",
      now: (primary) => {
        const node = primaryNodeLabel(primary);
        return node ? `Pressure ${node}` : "Pressure the HOT node";
      },
      why: (primary) => asText(primary.subtitle) || "Momentum is rising on this frontline.",
      reward: "Gain influence before rivals lock the area.",
      go: "Open HOT node",
      stakes: "Leave it hot and rivals harden this relay into a foothold.",
    },
    choose_faction: {
      context: "Identity",
      now: "Choose your faction",
      why: "Alone, you survive. With a faction, you matter.",
      reward: "Unlock faction progress, sieges, and shared pressure.",
      go: "Choose faction",
      stakes: "Without a war-path, you cannot hold lines when Rewrite surges.",
    },
    first_mission: {
      context: "Action",
      now: "Run your first mission",
      why: "You are not here to spectate. Move first.",
      reward: "Lock your first reward and open the next route.",
      go: "Start mission",
      stakes: "Stay idle now and you enter the map underpowered and late.",
    },
    tactical_breach: {
      context: "Tactical Ops",
      now: "Trusted route carried the wrong signal.",
      why: "",
      reward: "",
      go: "Respond to the breach",
      stakes: "",
    },
    tactical_recover_replay: {
      context: "Tactical Ops",
      now: "RECOVER SIGNAL",
      why: "",
      reward: "",
      go: "REPLAY",
      stakes: "",
    },
    equip_item: {
      context: "Progression",
      now: "Equip your best item",
      why: "Unarmed names vanish fast out here.",
      reward: "Hit harder in missions, sieges, and event runs.",
      go: "Open equipped",
    },
    first_map_action: {
      context: "World",
      now: "Take your first map action",
      why: "The map breathes. Pressure shifts whether you show up or not.",
      reward: "Leave your first mark and learn where to push next.",
      go: "Open live node",
      stakes: "If you stay out, rival war-paths define this front first.",
    },
    contracts_push: {
      context: "Cooperation",
      now: "Push Broken Contracts",
      why: "Idle factions get erased. Keep pressure on the line.",
      reward: "Move shared contract progress for your faction.",
      go: "Open contracts",
      stakes: "Leave this breach idle and contract salvage slips to rival hands.",
    },
    contracts_claim_ready: {
      context: "Cooperation",
      now: "Claim Broken Contracts rewards",
      why: "The contract is closed. Take the payout before reset.",
      reward: "Bank shared rewards and roll into the next push.",
      go: "Claim contracts",
      stakes: "Miss claim timing and reset can void already-earned contract payout.",
    },
    awakening: {
      context: "Awakening",
      now: "Continue Awakening",
      why: "Awakening is still your current action.",
      reward: "",
      go: "Continue Awakening",
      stakes: "",
    },
    first_signal: {
      context: "First Signal",
      now: (primary) => asText(primary.title) || "Continue FIRST SIGNAL",
      why: (primary) => asText(primary.subtitle) || "This is your current recovered-gear action.",
      reward: "",
      go: (primary) => asText(primary.title) || "Open First Signal",
      stakes: "",
    },
    first_signal_handoff: {
      context: "World",
      now: "FIND BLOOD MOON TOWER",
      why: "Your faction shares the Blood Moon Tower fight.",
      reward: "",
      go: "FIND BLOOD MOON TOWER",
      stakes: "",
    },
    campaign_incoming: {
      context: "Chapter 6",
      now: "RELAY-7 is calling",
      why: "The Pack is still divided. Answer the signal.",
      reward: "",
      go: "Open Campaign",
      stakes: "",
    },
    campaign_directive: {
      context: "Chapter 6",
      now: "Leave Your Mark",
      why: "First Mission Focus is locked. RELAY-7 is waiting for the mark.",
      reward: "",
      go: "Open Campaign",
      stakes: "",
    },
  };

  function resolveGuideValue(value, primary) {
    if (typeof value === "function") return asText(value(primary));
    return asText(value);
  }

  function defaultContextForPrimary(primary) {
    const kind = asText(primary?.kind).toLowerCase();
    const type = asText(primary?.target?.type).toLowerCase();

    if (kind.startsWith("siege_") || type === "siege") return "Faction Frontline";
    if (kind.startsWith("bloodmoon_") || type === "bloodmoon") return "Event Pressure";
    if (kind === "fortress_ready" || type === "fortress") return "Co-op Raid";
    if (kind === "contracts_claim_ready" || kind === "contracts_push") return "Cooperation";
    if (kind === "mission_ready" || type === "missions") return "Progression";
    if (kind === "node_contested" || kind === "node_hot" || type === "map_node") return "World Pressure";
    if (type === "world_objective") return "Shattered Front";
    if (type === "open_action") return "World Guide";
    return "World Guide";
  }

  function defaultNowForPrimary(primary) {
    const title = asText(primary?.title);
    if (title) return title;
    return "Take the next action now";
  }

  function defaultWhyForPrimary(primary) {
    const subtitle = asText(primary?.subtitle);
    if (subtitle) return subtitle;
    return "This move pushes your progress and your faction position.";
  }

  function defaultRewardForPrimary(primary) {
    const kind = asText(primary?.kind).toLowerCase();
    const type = asText(primary?.target?.type).toLowerCase();

    if (type === "world_objective") return "Review the current sector and operation requirements. Control is resolved separately.";
    if (kind.startsWith("siege_")) return "Secure territory and siege rewards for your side.";
    if (kind === "bloodmoon_claim_ready" || kind === "bloodmoon_live") return "Gain claimable event rewards and faction momentum.";
    if (kind === "contracts_claim_ready" || kind === "contracts_push") return "Advance faction contracts and shared rewards.";
    if (kind === "mission_ready" || type === "missions") return "Collect mission rewards and unlock the next task.";
    if (kind === "fortress_ready" || type === "fortress") return "Earn raid rewards and stronger progression drops.";
    if (kind === "node_contested" || kind === "node_hot" || type === "map_node") return "Build influence and frontline pressure for your faction.";
    return "Gain progress and world impact from this action.";
  }

  function defaultGoForPrimary(primary) {
    const type = asText(primary?.target?.type).toLowerCase();
    if (type === "siege") return "Join siege";
    if (type === "bloodmoon") return "Open Blood-Moon";
    if (type === "fortress") return "Enter fortress";
    if (type === "missions") return "Open missions";
    if (type === "map_node") return "Open node";
    if (type === "world_objective") return "View sector";
    if (type === "open_action") return "Open guide";
    return "Go now";
  }

  function defaultStakesForPrimary(primary) {
    const kind = asText(primary?.kind).toLowerCase();
    const type = asText(primary?.target?.type).toLowerCase();

    if (kind.startsWith("siege_") || type === "siege") {
      return "Delay this front and enemy control snaps shut before reinforcements.";
    }
    if (kind === "node_contested" || kind === "node_hot" || type === "map_node") {
      return "Ignore this scar and rival pressure hardens before your faction answers.";
    }
    if (kind === "contracts_claim_ready" || kind === "contracts_push") {
      return "Unclaimed contract progress decays into pressure for rival factions.";
    }
    if (kind === "bloodmoon_claim_ready" || kind === "bloodmoon_live" || type === "bloodmoon") {
      return "Ignore the tower and Blood-Moon breach pressure rolls into nearby fronts.";
    }
    return "";
  }

  function buildPrimaryGuide(primary) {
    const key = asText(primary?.kind).toLowerCase();
    const play = PRIMARY_PLAYBOOK[key] || {};

    const context = resolveGuideValue(play.context, primary) || defaultContextForPrimary(primary);
    const now = resolveGuideValue(play.now, primary) || defaultNowForPrimary(primary);
    const lockedBrief = key === "tactical_breach" || key === "tactical_recover_replay";
    const why = lockedBrief ? resolveGuideValue(play.why, primary) : (resolveGuideValue(play.why, primary) || defaultWhyForPrimary(primary));
    const reward = lockedBrief ? "" : (resolveGuideValue(play.reward, primary) || defaultRewardForPrimary(primary));
    const go = resolveGuideValue(play.go, primary) || defaultGoForPrimary(primary);
    const stakes = lockedBrief ? "" : (resolveGuideValue(play.stakes, primary) || defaultStakesForPrimary(primary));

    const guide = { context, now, why, reward, go, stakes, changed: "", openQuestion: "", lockedBrief };
    return overlayStoryGuide(guide, primary);
  }

  function overlayStoryGuide(guide, primary) {
    if (!guide) return guide;
    if (guide.lockedBrief) {
      guide.changed = "";
      guide.openQuestion = "";
      return guide;
    }
    try {
      const SD = window.StoryDelivery;
      if (!SD || typeof SD.resolve !== "function") return guide;
      const scf = (typeof SD.getState === "function" && SD.getState())
        || SD.resolve(typeof SD.gatherInputs === "function" ? SD.gatherInputs() : {});
      if (!scf || scf.lockedBrief) return guide;
      if (asText(scf.changed)) guide.changed = asText(scf.changed);
      if (asText(scf.openQuestion)) guide.openQuestion = asText(scf.openQuestion);
    } catch (_) {}
    return guide;
  }

  function isBloodmoonPrimary(primary) {
    const kind = asText(primary?.kind).toLowerCase();
    const type = asText(primary?.target?.type).toLowerCase();
    return type === "bloodmoon" || kind.startsWith("bloodmoon_");
  }

  function isFortressPrimary(primary) {
    const kind = asText(primary?.kind).toLowerCase();
    const type = asText(primary?.target?.type).toLowerCase();
    return type === "fortress" || kind === "fortress_ready";
  }

  function bloodmoonCompactLine(primary, guide) {
    const kind = asText(primary?.kind).toLowerCase();
    if (kind === "bloodmoon_claim_ready") {
      const count = asInt(primary?.meta?.claimCount, 0);
      if (count > 0) return `${count} reward${count === 1 ? "" : "s"} ready in Blood-Moon Tower`;
      return "Blood-Moon rewards are ready to claim";
    }
    if (kind === "bloodmoon_live") {
      return asText(primary?.subtitle) || "Blood-Moon raid is live now";
    }
    return asText(primary?.subtitle) || guide.now || "Blood-Moon Tower activity is live";
  }

  function bloodmoonCompactAction(primary, guide) {
    const kind = asText(primary?.kind).toLowerCase();
    if (kind === "bloodmoon_live") return "Watch Raid";
    if (kind === "bloodmoon_claim_ready") return "Open Tower";
    return asText(guide?.go) || "Open Tower";
  }

  function fortressCompactLine(primary, guide) {
    return asText(primary?.subtitle) || guide.now || "Moon Lab Raid";
  }

  function fortressCompactAction(primary, guide) {
    return "Enter";
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
#ctaSurface{
  width:min(
    520px,
    calc(100vw - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))
  );
  display:none;
  margin:2px auto 0;
}
#ctaSurface.is-visible{ display:block !important; }
#ctaCardRoot,
#ctaHighlightsRoot{
  width:100%;
}
#ctaHighlightsRoot{
  margin-top:3px;
}
#ctaHighlightsRoot:empty,
#ctaCardRoot:empty + #ctaHighlightsRoot{
  margin-top:0;
}
.cta-card,
.cta-highlight{
  width:100%;
  border:0;
  color:inherit;
  text-align:left;
  cursor:pointer;
}
.cta-card{
  position:relative;
  display:block;
  padding:6px 8px;
  border-radius:11px;
  background:
    radial-gradient(circle at 14% 16%, rgba(0,229,255,.06), transparent 42%),
    radial-gradient(circle at 90% 12%, rgba(255,176,0,.05), transparent 36%),
    linear-gradient(180deg, rgba(9,13,18,.64), rgba(9,13,18,.78));
  border:1px solid rgba(255,255,255,.08);
  box-shadow:
    0 6px 14px rgba(0,0,0,.16),
    inset 0 1px 0 rgba(255,255,255,.04),
    0 0 0 1px rgba(0,229,255,.04);
  backdrop-filter: blur(10px);
  transition: transform .14s ease, box-shadow .14s ease, border-color .14s ease;
}
.cta-card:active{
  transform: translateY(1px);
  box-shadow:
    0 6px 14px rgba(0,0,0,.18),
    inset 0 1px 0 rgba(255,255,255,.04),
    0 0 0 1px rgba(0,229,255,.04);
}
.cta-card:hover{
  border-color: rgba(255,255,255,.14);
}
.cta-card.is-bloodmoon-compact{
  padding:5px 8px;
  border-radius:999px;
  background:
    radial-gradient(circle at 14% 50%, rgba(255,122,138,.14), transparent 48%),
    linear-gradient(180deg, rgba(23,12,16,.86), rgba(14,10,12,.94));
  border-color:rgba(255,122,138,.26);
  box-shadow:
    0 6px 12px rgba(0,0,0,.18),
    inset 0 1px 0 rgba(255,255,255,.04);
}
.cta-card.is-bloodmoon-compact:hover{
  border-color:rgba(255,151,163,.34);
}
.cta-bm-strip{
  display:flex;
  align-items:center;
  gap:7px;
  min-height:22px;
}
.cta-bm-strip-text{
  min-width:0;
  flex:1 1 auto;
  color:#fff;
  font-size:11px;
  font-weight:800;
  line-height:1.2;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.cta-go-btn.cta-go-btn-compact{
  min-height:20px;
  padding:1px 8px;
  font-size:9px;
  letter-spacing:.03em;
}
.cta-card-top{
  display:flex;
  align-items:center;
  justify-content:flex-start;
  gap:6px;
  margin-bottom:3px;
}
.cta-context{
  min-width:0;
  color:rgba(200,224,255,.78);
  font-size:8.5px;
  font-weight:700;
  letter-spacing:.05em;
  text-transform:uppercase;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.cta-badge{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  min-height:15px;
  padding:1px 5px;
  border-radius:999px;
  border:1px solid rgba(255,255,255,.12);
  background:rgba(255,255,255,.08);
  color:rgba(255,255,255,.92);
  font-size:7.5px;
  font-weight:900;
  letter-spacing:.07em;
  text-transform:uppercase;
  white-space:nowrap;
}
.cta-title{
  margin:0;
  color:#fff;
  font-size:12px;
  font-weight:900;
  letter-spacing:.01em;
  line-height:1.18;
}
.cta-why,
.cta-reward,
.cta-changed,
.cta-open{
  margin:1px 0 0;
  font-size:10.5px;
  line-height:1.15;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.cta-why{
  color:rgba(255,255,255,.66);
}
.cta-changed{
  color:rgba(186,229,255,.82);
}
.cta-open{
  color:rgba(255,220,160,.86);
}
.cta-reward{
  color:rgba(186,229,255,.82);
}
.cta-stakes{
  margin:4px 0 0;
  padding:3px 6px;
  border-radius:7px;
  border:1px solid rgba(255,168,108,.22);
  background:linear-gradient(180deg, rgba(46,18,8,.50), rgba(36,14,6,.54));
  color:rgba(255,215,178,.98);
  font-size:10px;
  font-weight:900;
  line-height:1.15;
  letter-spacing:.01em;
  display:-webkit-box;
  -webkit-box-orient:vertical;
  -webkit-line-clamp:1;
  overflow:hidden;
}
.cta-go-row{
  display:flex;
  justify-content:flex-end;
  margin-top:4px;
}
.cta-go-btn{
  min-height:20px;
  padding:2px 8px;
  border-radius:999px;
  border:1px solid rgba(0,229,255,.36);
  background:
    radial-gradient(circle at 30% 30%, rgba(0,229,255,.18), transparent 56%),
    linear-gradient(180deg, rgba(6,20,28,.94), rgba(8,24,34,.96));
  color:rgba(223,247,255,.95);
  font-size:9.5px;
  font-weight:900;
  letter-spacing:.04em;
  text-transform:uppercase;
  cursor:pointer;
  transition: transform .14s ease, border-color .14s ease, filter .14s ease;
}
.cta-go-btn:active{
  transform: translateY(1px);
}
.cta-go-btn:hover{
  border-color: rgba(0,229,255,.48);
  filter: brightness(1.06);
}
.cta-highlights{
  display:grid;
  gap:3px;
}
.cta-highlights-body{
  display:grid;
  gap:3px;
  margin-top:2px;
  max-height:min(56px, 12dvh);
  overflow-y:auto;
  overscroll-behavior:contain;
  -webkit-overflow-scrolling:touch;
  padding-right:2px;
  scrollbar-width:thin;
}
.cta-expander{
  width:100%;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  min-height:21px;
  padding:3px 7px;
  border:0;
  border-radius:999px;
  background:rgba(9,13,18,.22);
  border:1px solid rgba(255,255,255,.06);
  color:rgba(255,255,255,.72);
  text-align:left;
  cursor:pointer;
  backdrop-filter: blur(8px);
  box-shadow:0 2px 8px rgba(0,0,0,.10);
  transition: transform .14s ease, border-color .14s ease, background .14s ease;
}
.cta-expander:active{
  transform: translateY(1px);
}
.cta-expander:hover{
  border-color: rgba(255,255,255,.10);
  background:rgba(12,16,22,.42);
}
.cta-expander-text{
  min-width:0;
  flex:1 1 auto;
  font-size:9.5px;
  font-weight:700;
  letter-spacing:.01em;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.cta-expander-chev{
  flex:0 0 auto;
  color:rgba(255,255,255,.56);
  font-size:11px;
  line-height:1;
  transition: transform .14s ease;
}
.cta-expander.is-open .cta-expander-chev{
  transform: rotate(90deg);
}
.cta-highlight{
  display:flex;
  align-items:center;
  gap:7px;
  min-height:26px;
  padding:4px 7px;
  border-radius:10px;
  background:rgba(9,13,18,.30);
  border:1px solid rgba(255,255,255,.05);
  backdrop-filter: blur(8px);
  box-shadow:0 2px 8px rgba(0,0,0,.08);
  transition: transform .14s ease, border-color .14s ease, background .14s ease;
}
.cta-highlight:active{
  transform: translateY(1px);
}
.cta-highlight:hover{
  border-color: rgba(255,255,255,.10);
  background:rgba(12,16,22,.56);
}
.cta-highlight-text{
  min-width:0;
  flex:1 1 auto;
  color:rgba(255,255,255,.82);
  font-size:10.5px;
  line-height:1.15;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.cta-highlights-body::-webkit-scrollbar{
  width:4px;
}
.cta-highlights-body::-webkit-scrollbar-thumb{
  background:rgba(255,255,255,.16);
  border-radius:999px;
}
`;
    document.head.appendChild(style);
  }

  function mount() {
    injectStyles();
    STATE.root = document.getElementById("ctaSurface");
    STATE.cardRoot = document.getElementById("ctaCardRoot");
    STATE.highlightsRoot = document.getElementById("ctaHighlightsRoot");
    return !!(STATE.root && STATE.cardRoot && STATE.highlightsRoot);
  }

  function clearRoot(el) {
    if (el) el.innerHTML = "";
  }

  function collapseExpanded(rerender = false) {
    if (!STATE.expanded) return;
    STATE.expanded = false;
    if (rerender && STATE.lastData) {
      render(STATE.lastData);
    }
  }

  function setVisible(on) {
    if (!STATE.root) return;
    STATE.root.classList.toggle("is-visible", !!on);
    STATE.root.style.display = on ? "block" : "none";
  }

  function unwrapPayload(raw) {
    let cur = raw;
    for (let i = 0; i < 4; i += 1) {
      if (!cur || typeof cur !== "object") break;
      if (cur.ok === false) break;
      const next = cur.data;
      if (!next || typeof next !== "object") break;
      cur = next;
    }
    return cur && typeof cur === "object" ? cur : {};
  }

  function normalizeTarget(target) {
    if (!target || typeof target !== "object") return null;

    const type = asText(target.type).toLowerCase();
    if (!type) return null;

    if (type === "siege") {
      const nodeId = asText(target.nodeId);
      return nodeId ? { type, nodeId } : null;
    }
    if (type === "bloodmoon") {
      return { type: "bloodmoon" };
    }
    if (type === "fortress") {
      const buildingId = asText(target.buildingId) || "moonlab_fortress";
      return { type: "fortress", buildingId };
    }
    if (type === "missions") {
      return { type: "missions" };
    }
    if (type === "map_node") {
      const nodeId = asText(target.nodeId);
      return nodeId ? { type, nodeId } : null;
    }
    if (type === "world_objective") {
      const sectors = {signal_recovery:"field-relay-recovery",defense_line:"field-relay-hold",
        recon_outpost:"field-relay-intercept",supply_approach:"field-rearguard"};
      const sector = asText(target.sector), missionId = asText(target.missionId), kind = asText(target.kind);
      return Object.hasOwn(sectors,sector) && sectors[sector] === missionId && ["faction","personal"].includes(kind)
        ? {type,sector,missionId,kind} : null;
    }
    if (type === "open_action") {
      const action = asText(target.action).toLowerCase();
      return action ? { type, action } : null;
    }
    if (type === "tactical_breach") {
      return { type: "tactical_breach" };
    }
    if (type === "tactical_recover_replay") {
      return { type: "tactical_recover_replay" };
    }

    return null;
  }

  function fallbackPrimaryBadge(kind, target) {
    const key = asText(kind).toLowerCase();
    if (key.startsWith("siege_")) return "LIVE";
    if (key === "bloodmoon_claim_ready") return "READY";
    if (key === "bloodmoon_live") return "TOWER";
    if (key === "fortress_ready") return "READY";
    if (key === "mission_ready") return "READY";
    if (key === "contracts_claim_ready") return "READY";
    if (key === "tactical_breach") return "BREACH";
    if (key === "tactical_recover_replay") return "REPLAY";
    if (key === "choose_faction" || key === "first_mission" || key === "equip_item" || key === "first_map_action" || key === "contracts_push") return "GUIDE";
    if (key === "campaign_incoming" || key === "campaign_directive") return "SIGNAL";
    if (key === "node_contested" || key === "node_hot") return "HOT";

    const type = asText(target?.type).toLowerCase();
    if (type === "siege") return "LIVE";
    if (type === "bloodmoon") return "TOWER";
    if (type === "fortress") return "READY";
    if (type === "missions") return "READY";
    if (type === "map_node") return "MAP";
    if (type === "open_action") return "GUIDE";
    return "";
  }

  function fallbackHighlightBadge(kind, target) {
    const type = asText(target?.type).toLowerCase();
    const key = asText(kind).toLowerCase();
    if (key.startsWith("siege_") || type === "siege") return "LIVE";
    if (type === "map_node") return "MAP";
    if (type === "bloodmoon") return "TOWER";
    if (type === "fortress") return "RAID";
    return "WORLD";
  }

  function normalizePrimary(raw) {
    if (!raw || typeof raw !== "object") return null;
    const target = normalizeTarget(raw.target);
    if (!target) return null;

    const title = asText(raw.title) || prettifyKind(raw.kind);
    const subtitle = asText(raw.subtitle);
    if (!title && !subtitle) return null;

    return {
      kind: asText(raw.kind),
      title,
      subtitle,
      badge: asText(raw.badge) || fallbackPrimaryBadge(raw.kind, target),
      target,
      meta: raw.meta && typeof raw.meta === "object" ? raw.meta : {},
      priority: asInt(raw.priority, 0),
      expiresInSec: asInt(raw.expiresInSec, 0),
    };
  }

  function normalizeHighlight(raw) {
    if (!raw || typeof raw !== "object") return null;
    const target = normalizeTarget(raw.target);
    if (!target) return null;

    const text = asText(raw.text) || asText(raw.title);
    if (!text) return null;

    return {
      kind: asText(raw.kind),
      text,
      badge: asText(raw.badge) || fallbackHighlightBadge(raw.kind, target),
      target,
    };
  }

  function normalize(raw) {
    const data = unwrapPayload(raw);
    const primary = normalizePrimary(data.primary);

    const highlights = [];
    const seen = new Set();
    const list = Array.isArray(data.highlights) ? data.highlights : [];
    for (const row of list) {
      const item = normalizeHighlight(row);
      if (!item) continue;
      const key = [
        item.kind,
        item.target?.type,
        item.target?.nodeId,
        item.target?.buildingId,
        item.text,
      ].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      highlights.push(item);
      if (highlights.length >= MAX_HIGHLIGHTS) break;
    }

    return { primary, highlights };
  }

  function createBadge(text) {
    const badge = document.createElement("span");
    badge.className = "cta-badge";
    badge.textContent = text || "LIVE";
    return badge;
  }

  function highlightToggleLabel(count) {
    const n = Math.max(0, Number(count || 0));
    return `Background activity (${n})`;
  }

  function renderExpander(count) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cta-expander" + (STATE.expanded ? " is-open" : "");
    btn.setAttribute("aria-expanded", STATE.expanded ? "true" : "false");
    btn.setAttribute("aria-label", highlightToggleLabel(count));

    const text = document.createElement("span");
    text.className = "cta-expander-text";
    text.textContent = highlightToggleLabel(count);
    btn.appendChild(text);

    const chev = document.createElement("span");
    chev.className = "cta-expander-chev";
    chev.setAttribute("aria-hidden", "true");
    chev.textContent = ">";
    btn.appendChild(chev);

    btn.addEventListener("click", () => {
      STATE.expanded = !STATE.expanded;
      if (STATE.lastData) {
        render(STATE.lastData);
      }
    });

    return btn;
  }

  function renderPrimary(primary) {
    clearRoot(STATE.cardRoot);
    if (!STATE.cardRoot || !primary) return;

    const guide = buildPrimaryGuide(primary);
    const bloodmoonCompact = isBloodmoonPrimary(primary) && !guide.stakes;
    const fortressCompact = isFortressPrimary(primary);
    const compactPrimary = bloodmoonCompact || fortressCompact;
    const storyPrimary = !!window.StoryDelivery?.continuityFrame(window.StoryDelivery.gatherInputs());

    const card = document.createElement("article");
    card.className = "cta-card" + (compactPrimary ? " is-bloodmoon-compact" : "");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    const aria = [guide.now, guide.why, guide.stakes].filter(Boolean).join(". ");
    card.setAttribute("aria-label", aria || "CTA");

    const go = () => {
      collapseExpanded(true);
      const SD = window.StoryDelivery;
      if (SD && (storyPrimary || SD.continuityFrame(SD.gatherInputs()))) {
        void SD.continueReturn().catch(err => warn("story route failed", err));
        return;
      }
      void Promise.resolve(openTarget(primary.target)).then((ok) => {
        if (ok !== false) maybeConsumeMarkHandoff(primary);
      });
    };

    if (compactPrimary) {
      const strip = document.createElement("div");
      strip.className = "cta-bm-strip";

      strip.appendChild(createBadge(primary.badge || (fortressCompact ? "RAID" : "TOWER")));

      const text = document.createElement("span");
      text.className = "cta-bm-strip-text";
      text.textContent = fortressCompact
        ? fortressCompactLine(primary, guide)
        : bloodmoonCompactLine(primary, guide);
      strip.appendChild(text);

      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "cta-go-btn cta-go-btn-compact";
      goBtn.textContent = fortressCompact
        ? fortressCompactAction(primary, guide)
        : bloodmoonCompactAction(primary, guide);
      goBtn.setAttribute("aria-label", `${goBtn.textContent}. ${text.textContent}`);
      goBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        go();
      });
      strip.appendChild(goBtn);
      card.appendChild(strip);
    } else {
      const top = document.createElement("div");
      top.className = "cta-card-top";
      top.appendChild(createBadge(primary.badge));

      const context = document.createElement("span");
      context.className = "cta-context";
      context.textContent = guide.context;
      top.appendChild(context);

      const title = document.createElement("h3");
      title.className = "cta-title";
      title.textContent = guide.now;

      card.appendChild(top);
      card.appendChild(title);

      if (guide.why) {
        const why = document.createElement("p");
        why.className = "cta-why";
        why.textContent = guide.why;
        card.appendChild(why);
      }

      if (guide.changed) {
        const changed = document.createElement("p");
        changed.className = "cta-changed";
        changed.textContent = guide.changed;
        card.appendChild(changed);
      }

      if (guide.openQuestion) {
        const openQ = document.createElement("p");
        openQ.className = "cta-open";
        openQ.textContent = guide.openQuestion;
        card.appendChild(openQ);
      }

      if (guide.reward && !guide.stakes) {
        const reward = document.createElement("p");
        reward.className = "cta-reward";
        reward.textContent = guide.reward;
        card.appendChild(reward);
      }

      if (guide.stakes) {
        const stakes = document.createElement("p");
        stakes.className = "cta-stakes";
        stakes.textContent = `Frontline risk: ${guide.stakes}`;
        card.appendChild(stakes);
      }

      const goRow = document.createElement("div");
      goRow.className = "cta-go-row";

      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "cta-go-btn";
      goBtn.textContent = guide.go;
      goBtn.setAttribute("aria-label", `${guide.go}. ${guide.now}`);
      goBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        go();
      });
      goRow.appendChild(goBtn);
      card.appendChild(goRow);
    }

    card.addEventListener("click", go);
    card.addEventListener("keydown", (event) => {
      if (event.target !== card) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        go();
      }
    });

    STATE.cardRoot.appendChild(card);
  }

  function renderHighlights(highlights) {
    clearRoot(STATE.highlightsRoot);
    if (!STATE.highlightsRoot || !Array.isArray(highlights) || !highlights.length) return;

    const items = highlights.slice(0, MAX_HIGHLIGHTS);
    const primaryVisible = !!(STATE.lastData && STATE.lastData.primary);
    const collapsible = primaryVisible && items.length > 0;

    if (collapsible) {
      STATE.highlightsRoot.appendChild(renderExpander(items.length));
      if (!STATE.expanded) return;
    }

    const wrap = document.createElement("div");
    wrap.className = collapsible ? "cta-highlights-body" : "cta-highlights";

    for (const item of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cta-highlight";
      btn.setAttribute("aria-label", item.text || "Open highlight");

      btn.appendChild(createBadge(item.badge));

      const text = document.createElement("span");
      text.className = "cta-highlight-text";
      text.textContent = item.text;
      btn.appendChild(text);

      btn.addEventListener("click", () => {
        collapseExpanded(true);
        void openTarget(item.target);
      });

      wrap.appendChild(btn);
    }

    STATE.highlightsRoot.appendChild(wrap);
  }

  function render(data) {
    if (!mount()) return null;

    const safe = data && typeof data === "object"
      ? data
      : { primary: null, highlights: [] };

    if (!safe.primary || !Array.isArray(safe.highlights) || !safe.highlights.length) {
      STATE.expanded = false;
    }

    renderPrimary(safe.primary || null);
    renderHighlights(Array.isArray(safe.highlights) ? safe.highlights : []);

    const hasPrimary = !!safe.primary;
    const hasHighlights = Array.isArray(safe.highlights) && safe.highlights.length > 0;
    setVisible(hasPrimary || hasHighlights);
    return safe;
  }

  function isFreshEnough() {
    return !!(STATE.lastLoadAt && (Date.now() - STATE.lastLoadAt) < STATE_STALE_MS);
  }

  function logFreshSkip(reason) {
    log("skip cta/state; fresh cache", { reason, ageMs: Math.max(0, Date.now() - Number(STATE.lastLoadAt || 0)) });
  }

  function missionStatusOf(missions, missionId) {
    const status = missions && missions[missionId];
    if (status === "available" || status === "cleared" || status === "locked") return status;
    return "unknown";
  }

  function confirmedMember() {
    const record = window.AHPlayerIdentity?.currentRecord?.();
    return window.FactionIdentity?.get(record?.faction ?? record?.faction_key ?? record?.factionKey)?.slug || null;
  }

  // An optional read of the same authenticated projection used by Map and HQ.
  // No new timer, writes, or membership inferred from sector dominance.
  async function readWorldObjective(owner, foundation, epoch) {
    const identity = window.AHPlayerIdentity;
    const scope = identity?.privateScope?.();
    const member = confirmedMember();
    const current = () => owner && owner === requestOwner() && epoch===STATE.ownerEpoch && identity?.samePrivateScope?.(scope) && member === confirmedMember();
    if (!current() || window.navigator?.onLine === false || !window.Missions?.tacticalAccess?.(window.StoryDelivery?.gatherInputs?.())) return null;
    let timer;
    try {
      const [raw, frontModule, intelModule] = await Promise.all([
        Promise.race([getApiPost()("/webapp/tactical-foundation/shattered-front", {}),
          new Promise(resolve => { timer = setTimeout(() => resolve(null), 2500); })]),
        import("../world-map-v3/24v-rc1/js/shattered-front.js?v=hybrid-front-v1-runtime1"),
        import("../world-map-v3/24v-rc1/js/world-intel.mjs?v=hybrid-front-v1")
      ]);
      if (!current()) return null;
      const front = frontModule.parseFront(raw);
      if (front && !front.syncPending && front.resolution > Date.now()/1000) STATE.worldProjection={owner,member,at:Date.now(),raw};
      else if(front||raw?.schema==="shattered-front.v1"&&raw.available===false)STATE.worldProjection=null;
      const selection = intelModule.actionableWorldObjective(front, foundation, member);
      return selection ? {...selection, member, expiresAt:Math.min(front.resolution,foundation.fieldOps.board.nextRotationAt)} : null;
    } catch (_) { return null; } finally { clearTimeout(timer); }
  }

  async function readBrokenSignalMissions(owner,epoch) {
    const current=()=>owner===requestOwner()&&epoch===STATE.ownerEpoch;
    const apiPost = getApiPost();
    // Failed background reads are not evidence that a saved run vanished.
    // Never reuse a stale world objective for entry; it needs a fresh projection.
    let result = {...STATE.tacticalMissions,worldObjective:null};
    let revision=null,confirmed=false;
    if (apiPost) try {
      const raw = await apiPost("/webapp/tactical-foundation/state", {});
      const data = unwrapPayload(raw);
      const ops = data && data.operations;
      const missions = ops?.["broken-signal"]?.missions;
      if(raw?.ok===true&&typeof data?.foundationStage==="string"&&Number.isSafeInteger(data.revision))revision=data.revision;
      if(Number.isSafeInteger(STATE.tacticalRevision)&&Number.isSafeInteger(revision)&&revision<STATE.tacticalRevision)return result;
      if (raw?.ok === true && data?.completed === true && data.foundationStage === "completed" && missions) {
        confirmed=true;
        const isRun = run => typeof run === "string" ? !!run : typeof run?.runId === "string" && !!run.runId;
        const saved = [data.activeRunId, data.chapterActiveMission, data.tacticalChapter?.activeRunId, data.fieldOps?.activeMissionRun,
          data.campaignC1Preview?.activeRunId, data.campaignC11Preview?.activeRunId,
          data.signalTrials?.activeRun, data.counterstrike?.activeRunId, data.lastHowl?.status === "ACTIVE" ? data.lastHowl.runId : null,
          ...Object.values(ops).map(op => op?.activeMissionRun)].some(isRun);
        const allowed = new Set(data.operationAuthority?.version === 1 && Array.isArray(data.operationAuthority.missionIds) ? data.operationAuthority.missionIds : []);
        if (data.vnextStartAvailable === true) ["field-relay-recovery","field-relay-intercept","broken-signal-commander"].forEach(id => allowed.add(id));
        const storyAvailable = Object.values(ops).some(op => Object.entries(op?.missions || {}).some(([id,status]) => status === "available" && allowed.has(id)));
        const board = data.fieldOps?.board;
        const rotation = data.fieldOps?.rotationProgress;
        const fieldAvailable = Number.isSafeInteger(board?.cycleId) && board.reportVersion === 3 &&
          Number(board.nextRotationAt) * 1000 > Date.now() && rotation?.cycleId === board.cycleId &&
          Array.isArray(board.activeMissionIds) && Array.isArray(rotation.clearedMissionIds) &&
          data.fieldOps?.commander?.unlockedDirectiveTiers?.includes("standard") &&
          board.activeMissionIds.some(id => allowed.has(id) && !rotation.clearedMissionIds.includes(id));
        result = { breach: allowed.has("broken-signal-breach") ? missionStatusOf(missions, "broken-signal-breach") : "unknown", recover: missionStatusOf(missions, "broken-signal-recover"),
          saved, reviewAvailable: saved || storyAvailable || !!fieldAvailable,
          worldObjective: !saved && fieldAvailable ? await readWorldObjective(owner, data, epoch) : null };
      }else if(raw?.ok===true&&["solo-1","solo-2","ally-koda","full-broken-signal","UNAVAILABLE"].includes(data?.foundationStage)){
        confirmed=true;result={breach:"unknown",recover:"unknown",saved:false,reviewAvailable:false,worldObjective:null};
      }
    } catch (err) {
      if([401,403].includes(err?.status)){if(current()){STATE.tacticalMissions={breach:"unknown",recover:"unknown"};STATE.worldProjection=null;STATE.tacticalRevision=null;}throw err;}
      warn("tactical-foundation/state failed", err);
    }
    if (current()) {
      STATE.tacticalMissions = result;
      if(confirmed&&Number.isSafeInteger(revision))STATE.tacticalRevision=revision;
      if(confirmed&&(result.saved||!result.worldObjective))STATE.worldProjection=null;
    }
    return result;
  }

  function getWorldProjection() {
    const owner=syncOwner(), p=STATE.worldProjection;
    return p && p.owner===owner && p.member===confirmedMember() && Date.now()-p.at<5000 ? cloneReadonlyStateValue(p.raw) : null;
  }

  function getTacticalMissions() {
    syncOwner();
    const result = {...STATE.tacticalMissions};
    const goal = result.worldObjective;
    if (goal && (goal.expiresAt <= Date.now()/1000 || goal.member !== confirmedMember())) result.worldObjective = null;
    return result;
  }

  function breachPrimary() {
    return {
      kind: "tactical_breach",
      title: "Trusted route carried the wrong signal.",
      subtitle: "",
      badge: "BREACH",
      target: { type: "tactical_breach" },
      meta: {},
      priority: 100,
      expiresInSec: 0,
    };
  }

  async function applyCampaignOpening(data, owner, epoch) {
    const safe = data && typeof data === "object" ? data : { primary: null, highlights: [] };
    const missions = await readBrokenSignalMissions(owner,epoch);
    if (owner !== requestOwner()||epoch!==STATE.ownerEpoch) throw new Error("Account changed during objective refresh");
    // Availability must wait for the StoryDelivery boundary to be available.
    if (!window.StoryDelivery || typeof window.StoryDelivery.resolve !== "function") return safe;
    if (missions.breach === "available" && !missions.saved) safe.primary = breachPrimary();
    try {
      const SD = window.StoryDelivery;
      if (SD && typeof SD.resolve === "function") {
        const kind = asText(safe.primary && safe.primary.kind).toLowerCase();
        const scfInputs = {
          cta: safe,
          campaign: window.Campaign && typeof window.Campaign.state === "function" ? window.Campaign.state() : null,
          tutorial: window.Onboarding && typeof window.Onboarding.getTutorial === "function" ? window.Onboarding.getTutorial() : null,
          firstSignal: window.Onboarding && typeof window.Onboarding.getFirstSignal === "function" ? window.Onboarding.getFirstSignal() : null,
          tactical: missions,
          awakening: window.Awakening && typeof window.Awakening.getState === "function" ? window.Awakening.getState() : null
        };
        const scf = SD.resolve(scfInputs);
        const ownHome = !!(scf && (
          (window.FtueContinuity && typeof window.FtueContinuity.shouldOwnHomeCta === "function" && window.FtueContinuity.shouldOwnHomeCta(scf))
          || scf.firstSession
          || asText(scf.id) === "S-AWAKENING"
          || asText(scf.id).indexOf("S-FS-") === 0
        ) && scf.target && !scf.lockedBrief);
        if (ownHome) {
          safe.primary = SD.markContinuePrimaryFromScf(scf);
        } else if (scf && SD.continuityFrame(SD.gatherInputs(), scf)) {
          safe.primary = SD.markContinuePrimaryFromScf(scf);
        } else if (scf && (scf.ctaKind === "tactical_discovery" || scf.ctaKind === "tactical_review" || scf.ctaKind === "world_objective"
            || ((kind === "tactical_breach" || kind === "tactical_recover_replay") && !scf.lockedBrief))) {
          safe.primary = scf.target ? SD.markContinuePrimaryFromScf(scf) : null;
        } else if (typeof SD.shouldReplaceOnboardingPrimary === "function" && SD.shouldReplaceOnboardingPrimary(scf, kind)) {
          safe.primary = SD.campaignIncomingPrimary();
        } else if (scf && asText(scf.id) === "S-CAMPAIGN-MARK" && scf.target) {
          // P0-A: unresolved first post-mark Continue owns Hub primary over LIVE_CTA_KINDS.
          safe.primary = typeof SD.markContinuePrimaryFromScf === "function"
            ? SD.markContinuePrimaryFromScf(scf)
            : {
              kind: asText(scf.ctaKind) || "campaign_mark",
              title: asText(scf.goLabel) || asText(scf.nextAction) || "Continue",
              subtitle: asText(scf.why),
              badge: asText(scf.nextLead) || "SIGNAL",
              target: scf.target,
              meta: {},
              priority: 97,
              expiresInSec: 0,
            };
        } else if (scf && kind === "fortress_ready" && (scf.firstSession || asText(scf.id).indexOf("S-FS-") === 0 || asText(scf.id).indexOf("S-CAMPAIGN-") === 0)) {
          // Keep Moon Lab playable later; demote only while Story Delivery owns the lead.
          if (asText(scf.ctaKind).toLowerCase() === "campaign_incoming" || asText(scf.id).indexOf("CAMPAIGN") >= 0) {
            safe.primary = typeof SD.campaignIncomingPrimary === "function" ? SD.campaignIncomingPrimary() : null;
          } else if (scf.target) {
            safe.primary = {
              kind: asText(scf.ctaKind) || "story_first_session",
              title: asText(scf.nextAction) || asText(scf.situation) || "Continue",
              subtitle: asText(scf.why),
              badge: asText(scf.nextLead) || "SIGNAL",
              target: scf.target,
              meta: {},
              priority: 97,
              expiresInSec: 0,
            };
          } else {
            safe.primary = null;
          }
        }
      }
    } catch (err) {
      warn("story primary overlay failed", err);
    }
    return safe;
  }

  function applyStoryPrimary(primary) {
    if (!primary || typeof primary !== "object") return STATE.lastData;
    const currentKind = asText(STATE.lastData && STATE.lastData.primary && STATE.lastData.primary.kind).toLowerCase();
    if (currentKind === "tactical_breach" || currentKind === "tactical_recover_replay") {
      const SD = window.StoryDelivery;
      const scf = SD && SD.resolve(SD.gatherInputs());
      if (!scf || scf.lockedBrief) return STATE.lastData;
      primary = scf.target ? SD.markContinuePrimaryFromScf(scf) : null;
    }
    const liveKinds = {
      siege_running_defense: true,
      siege_forming_defense: true,
      siege_running_attack: true,
      siege_forming_attack: true,
      bloodmoon_claim_ready: true,
      bloodmoon_live: true,
      fortress_ready: true,
      mission_ready: true,
      contracts_claim_ready: true,
      node_contested: true,
      node_hot: true
    };
    if (liveKinds[currentKind]) return STATE.lastData;
    const next = {
      ...(STATE.lastData || { highlights: [] }),
      primary,
      highlights: (STATE.lastData && Array.isArray(STATE.lastData.highlights)) ? STATE.lastData.highlights : []
    };
    STATE.lastData = next;
    render(next);
    return next;
  }

  async function openTacticalMission(missionId) {
    const ensure = window.ensureTacticalOpsLoaded;
    try {
      if (typeof ensure === "function") {
        await ensure(getApiPost(), STATE.tg, STATE.dbg);
      }
    } catch (err) {
      warn("ensureTacticalOpsLoaded failed", err);
      return false;
    }
    if (typeof window.TacticalOps?.open !== "function") {
      warn("TacticalOps.open missing");
      return false;
    }
    await window.TacticalOps.open(missionId);
    return true;
  }

  async function openTacticalBreach() {
    return openTacticalMission("broken-signal-breach");
  }

  async function openTacticalRecoverReplay() {
    return openTacticalMission("broken-signal-recover");
  }

  async function load(options = {}) {
    const { force = false, reason = "auto" } = options || {};
    const owner = syncOwner(),epoch=STATE.ownerEpoch;
    // No authoritative objective read until the authenticated profile boot is accepted.
    // The canonical StoryDelivery startup owns the first read.
    if (window.__ahBootDefer && !window.__ahBootDefer.ready) return null;
    if (!mount()) return null;
    if (!force && STATE.lastData && isFreshEnough()) {
      logFreshSkip(reason);
      render(STATE.lastData);
      return STATE.lastData;
    }
    if (!STATE.loadPromise) {
      const apiPost = getApiPost();
      const pending = (async () => {
        if (!apiPost) throw Object.assign(new Error("CTA refresh unavailable"), {code:"session"});
        const raw = await apiPost("/webapp/cta/state", {});
        const payload = unwrapPayload(raw);
        if (raw?.ok === false) throw Object.assign(new Error("CTA refresh unavailable"), {code:"unavailable"});
        if (!payload || !Object.hasOwn(payload,"primary") || !Array.isArray(payload.highlights) || (payload.primary !== null && !normalizePrimary(payload.primary)))
          throw Object.assign(new Error("Invalid CTA state"), {code:"contract"});
        if (owner !== requestOwner()||epoch!==STATE.ownerEpoch) throw new Error("Account changed during objective refresh");
        // The confirmed Return coordinator has already refreshed Tutorial/Campaign.
        // Keep the existing standalone boot refresh for genuine onboarding.
        if (!options.confirmedContinuity) try {
          const fs = window.Onboarding?.getFirstSignal?.();
          if (fs?.eligible === true && (String(fs.state || "").toUpperCase() !== "COMPLETED" || String(fs.world_discovery || fs.worldDiscovery || "").toLowerCase() === "pending"))
            await window.Onboarding?.refreshContinuity?.();
        } catch (_) {}
        const data = await applyCampaignOpening(normalize(raw), owner,epoch);
        if (owner !== requestOwner()||epoch!==STATE.ownerEpoch) throw new Error("Account changed during objective refresh");
        STATE.lastData = data;
        STATE.lastLoadAt = Date.now();
        notifyStateSubscribers("state_load");
        render(data);
        return data;
      })();
      STATE.loadPromise = pending;
      pending.finally(() => { if (STATE.loadPromise === pending) STATE.loadPromise = null; }).catch(() => {});
    }
    try { return await STATE.loadPromise; }
    catch (err) {
      if (options.strict) throw err;
      warn("load failed", err);
      if (owner === requestOwner() && epoch===STATE.ownerEpoch && !STATE.lastData) render({ primary: null, highlights: [] });
      return owner === requestOwner() && epoch===STATE.ownerEpoch ? STATE.lastData : null;
    }
  }

  function refresh(options = {}) {
    return load({ force: true, reason: "manual_refresh", strict: !!options.strict, confirmedContinuity: !!options.confirmedContinuity });
  }

  function clearPolling() {
    if (STATE.pollTimer) {
      clearInterval(STATE.pollTimer);
      STATE.pollTimer = 0;
    }
  }

  function startPolling() {
    clearPolling();
    STATE.pollTimer = window.setInterval(() => {
      void load({ reason: "poll" });
    }, POLL_MS);
  }

  function findMapPin(target) {
    if (!target || typeof target !== "object") return null;

    const selectors = [];
    if (target.nodeId) {
      const nodeId = escAttr(target.nodeId);
      selectors.push(`#pins [data-node-id="${nodeId}"]`);
      selectors.push(`#pins [data-nodeid="${nodeId}"]`);
    }
    if (target.buildingId) {
      const buildingId = escAttr(target.buildingId);
      selectors.push(`#pins [data-building-id="${buildingId}"]`);
    }

    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) return el;
    }
    return null;
  }

  async function waitForMapPin(target, timeoutMs = 4000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const pin = findMapPin(target);
      if (pin) return pin;
      await wait(80);
    }
    return null;
  }

  function openMap() {
    try {
      if (typeof window.showSection === "function") {
        window.showSection("map");
        return true;
      }
    } catch (err) {
      warn("showSection(map) failed", err);
    }

    const navBtn = document.querySelector('.ah-navbtn[data-go="map"]');
    if (navBtn) {
      navBtn.click();
      return true;
    }

    const legacyBtn = document.querySelector(".btn.map, button.btn.map");
    if (legacyBtn) {
      legacyBtn.click();
      return true;
    }

    const mapBack = document.getElementById("mapBack");
    if (mapBack) {
      mapBack.style.display = "flex";
      try { window.navOpen?.("mapBack"); } catch (_) {}
      return true;
    }

    return false;
  }

  function openMissions() {
    if (typeof window.openMissions === "function") {
      return !!window.openMissions();
    }
    if (typeof window.Missions?.open === "function") {
      return !!window.Missions.open();
    }

    const navBtn = document.querySelector('.ah-navbtn[data-go="missions"]');
    if (navBtn) {
      navBtn.click();
      return true;
    }

    const legacyBtn = document.querySelector(".btn.mission, button.btn.mission");
    if (legacyBtn) {
      legacyBtn.click();
      return true;
    }

    return false;
  }

  async function openAction(action) {
    const key = asText(action).toLowerCase();
    if (!key) return false;

    switch (key) {
      case "factions":
        // The Oath is an opening-game step. Post-First-Signal faction selection
        // must use the existing picker (Faction Chamber for UNBOUND players).
        try {
          if (typeof window.Factions?.openPicker === "function") {
            window.Factions.openPicker();
            return true;
          }
          if (typeof window.Factions?.open === "function") {
            window.Factions.open({ mode: "select" });
            return true;
          }
        } catch (err) {
          warn("Factions open failed", err);
        }
        {
          const pill = document.getElementById("faction");
          if (pill) {
            pill.click();
            return true;
          }
        }
        return false;

      case "equipped":
      case "inspect_character":
        try {
          if (typeof window.Equipped?.open === "function") {
            window.Equipped.open();
            return true;
          }
        } catch (err) {
          warn("Equipped open failed", err);
        }
        {
          const btn = document.querySelector('.ah-action[data-action="equipped"], .btn.equipped, button.btn.equipped');
          if (btn) {
            btn.click();
            return true;
          }
        }
        return false;

      case "skins":
        try {
          if (typeof window.Skins?.open === "function") {
            window.Skins.open();
            return true;
          }
        } catch (err) {
          warn("Skins open failed", err);
        }
        {
          const btn = document.querySelector('.ah-action[data-action="skins"], .btn.skins, button.btn.skins');
          if (btn) {
            btn.click();
            return true;
          }
        }
        return false;

      case "broken_contracts":
      case "contracts":
        try {
          if (typeof window.BrokenContracts?.open === "function") {
            await window.BrokenContracts.open();
            return true;
          }
        } catch (err) {
          warn("Broken Contracts open failed", err);
        }
        return await openMapPin(
          { buildingId: "broken_contracts_hub", nodeId: "phantom_nodes" },
          { activate: true }
        );

      case "missions":
        return openMissions();

      case "map":
        return openMap();

      case "relay_missions":
        return await window.Missions.openGuided();

      case "campaign":
        try {
          if (typeof window.Campaign?.open === "function") {
            window.Campaign.open();
            return true;
          }
        } catch (err) {
          warn("Campaign open failed", err);
        }
        {
          const tile = document.querySelector("[data-campaign-tile], [data-action='campaign']");
          if (tile) {
            tile.click();
            return true;
          }
        }
        return false;

      case "first_playable_bridge":
        return await window.Missions?.openFirstPlayableBridge?.() === true;

      case "tactical_review":
        return await window.Missions?.openTacticalOps?.() === true;

      case "tactical_discovery":
        try {
          return window.GuidedNavigation?.start("tactical") === true;
        } catch (err) {
          warn("Tactical Ops discovery failed", err);
          return false;
        }

      case "next_move":
        return await window.StoryDelivery.openNextMove();

      case "awakening":
        try {
          // Revalidate the canonical completion state; a cached objective is not permission to reopen onboarding.
          if (window.Awakening && typeof window.Awakening.checkState === "function") {
            await window.Awakening.checkState({ force: true, resume: true });
            return window.Awakening.isOpen ? !!window.Awakening.isOpen() : true;
          }
        } catch (err) {
          warn("Awakening open failed", err);
        }
        return false;

      case "first_signal":
        try {
          if (window.Onboarding?.openGuided) return await window.Onboarding.openGuided();
          if (typeof window.Onboarding?.open === "function") {
            void window.Onboarding.open(true);
            return true;
          }
          if (typeof window.openOnboarding === "function") {
            window.openOnboarding(true);
            return true;
          }
        } catch (err) {
          warn("FIRST SIGNAL open failed", err);
        }
        return false;

      default:
        warn("unknown open_action", key);
        return false;
    }
  }

  async function openMapPin(target, { activate = false } = {}) {
    openMap();
    const pin = await waitForMapPin(target);
    if (!pin) {
      warn("map pin not found", target);
      return false;
    }

    const isActive = pin.classList.contains("active");
    if (!isActive) {
      pin.click();
      if (!activate) return true;
      await wait(90);
    }

    if (activate) {
      pin.click();
    }

    return true;
  }

  function maybeConsumeMarkHandoff(primary) {
    try {
      const SD = window.StoryDelivery;
      if (!SD || typeof SD.consumeMarkHandoffAndCue !== "function") return;
      const kind = asText(primary?.kind).toLowerCase();
      const markKinds = {
        trace_signal: true,
        secure_node: true,
        red_static: true,
        watch_edge: true,
        campaign_mark: true
      };
      if (!markKinds[kind]) return;
      let directive = kind === "campaign_mark" ? "" : kind;
      if (!directive) {
        const st = window.Campaign && typeof window.Campaign.state === "function" ? window.Campaign.state() : null;
        directive = asText(st && st.campaign && st.campaign.playerDirective).toLowerCase();
      }
      if (directive) SD.consumeMarkHandoffAndCue(directive);
    } catch (_) {}
  }

  async function openWorldObjective(target, confirmedStoryTarget) {
    const owner = requestOwner();
    const home = document.getElementById("hubBack");
    const homeView = home?.dataset.homeView;
    const current = () => owner && owner === requestOwner() && home?.dataset.open === "1" && home.dataset.homeView === homeView && !home.inert;
    if (!current()) return false;
    // Revalidate both rotation and private contribution before navigation. Never
    // start a run, change a squad, or route to a stale completed recommendation.
    if ((!confirmedStoryTarget && !await window.StoryDelivery?.refreshReturn?.()) || !current()) return false;
    const fresh = getTacticalMissions().worldObjective;
    const scf = window.StoryDelivery.resolve(window.StoryDelivery.gatherInputs());
    if (!fresh || scf?.ctaKind !== "world_objective" || fresh.sector !== target.sector ||
        fresh.missionId !== target.missionId || fresh.kind !== target.kind) {
      window.toast?.("The situation changed. Review your current objective.");
      return false;
    }
    if (!window.MapSectionsV2?.prepareImpactSector?.(fresh.sector)) return false;
    if (typeof window.HomeNav?.openMap !== "function") return false;
    await window.HomeNav.openMap();
    return document.getElementById("mapBack")?.style.display === "flex";
  }

  async function openTarget(target, options = {}) {
    const safeTarget = normalizeTarget(target);
    if (!safeTarget) {
      warn("invalid target", target);
      return false;
    }

    try { STATE.tg?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}

    switch (safeTarget.type) {
      case "world_objective":
        return await openWorldObjective(safeTarget, options.confirmedStoryTarget === true);

      case "siege":
        if (safeTarget.nodeId === "edge_of_chain") {
          try {
            if (typeof window.Siege?.open === "function") {
              window.Siege.open();
              return true;
            }
          } catch (err) {
            warn("Siege open failed", err);
          }
        }
        return await openMapPin(
          { nodeId: safeTarget.nodeId, buildingId: safeTarget.nodeId },
          { activate: true }
        );

      case "bloodmoon":
        // The Tower is lazy loaded. The native map no longer exposes the
        // legacy #pins DOM, so opening the overview is not a successful route.
        try {
          await window.ensureBloodMoonLoaded?.(getApiPost(), STATE.tg, STATE.dbg);
          if (typeof window.BloodMoon?.open !== "function") throw new Error("Tower unavailable");
          const opened = await window.BloodMoon.open();
          return opened !== false;
        } catch (err) {
          warn("BloodMoon open failed", err);
          // The Tower owns its inline Retry on a state-read failure.
          if (!document.getElementById("bloodMoonBack")?.classList.contains("show"))
            window.toast?.("Blood Moon Tower could not be opened. Try again.");
          return false;
        }

      case "fortress":
        try {
          if (typeof window.Fortress?.open === "function") {
            window.Fortress.open();
            return true;
          }
        } catch (err) {
          warn("Fortress open failed", err);
        }
        return await openMapPin(
          { buildingId: safeTarget.buildingId || "moonlab_fortress" },
          { activate: true }
        );

      case "missions":
        try {
          return openMissions();
        } catch (err) {
          warn("Missions open failed", err);
          return false;
        }

      case "map_node":
        return await openMapPin({ nodeId: safeTarget.nodeId }, { activate: false });

      case "open_action":
        return await openAction(safeTarget.action);

      case "tactical_breach":
        return await openTacticalBreach();

      case "tactical_recover_replay":
        return await openTacticalRecoverReplay();

      default:
        warn("unknown target type", safeTarget);
        return false;
    }
  }

  function bindLifecycleRefresh() {
    if (!STATE.visHandler) {
      STATE.visHandler = () => {
        if (document.visibilityState === "visible") {
          if (window.StoryDelivery?.refreshReturn) void window.StoryDelivery.refreshReturn();
          else void load({ force: true, reason: "visibilitychange" });
        }
      };
      document.addEventListener("visibilitychange", STATE.visHandler);
    }

    if (!STATE.pageShowHandler) {
      STATE.pageShowHandler = () => {
        if (window.StoryDelivery?.refreshReturn) void window.StoryDelivery.refreshReturn();
        else void load({ force: true, reason: "pageshow" });
      };
      window.addEventListener("pageshow", STATE.pageShowHandler);
    }
  }

  function destroy() {
    clearPolling();
    if (STATE.visHandler) {
      document.removeEventListener("visibilitychange", STATE.visHandler);
      STATE.visHandler = null;
    }
    if (STATE.pageShowHandler) {
      window.removeEventListener("pageshow", STATE.pageShowHandler);
      STATE.pageShowHandler = null;
    }
    if (STATE.root) {
      setVisible(false);
    }
    clearRoot(STATE.cardRoot);
    clearRoot(STATE.highlightsRoot);
    stateSubscribers.clear();
    STATE.initDone = false;
  }

  function init({ apiPost, tg, dbg, deferInitialRead=false } = {}) {
    STATE.apiPost = apiPost || STATE.apiPost || null;
    STATE.tg = tg || STATE.tg || null;
    STATE.dbg = dbg ?? STATE.dbg;

    if (STATE.initDone) {
      if (!mount()) return window.CTA;
      void load({ reason: "init_reentry" });
      return window.CTA;
    }

    if (!mount()) {
      log("mounts missing");
      return window.CTA;
    }

    STATE.initDone = true;
    bindLifecycleRefresh();
    startPolling();
    if (!deferInitialRead) void load({ reason: "init" });
    return window.CTA;
  }

  window.CTA = {
    init,
    load,
    refresh,
    getState,
    subscribe,
    render,
    openTarget,
    applyStoryPrimary,
    getTacticalMissions,
    getWorldProjection,
    mount,
    destroy,
  };
})();
