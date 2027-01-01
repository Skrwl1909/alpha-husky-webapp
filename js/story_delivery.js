// js/story_delivery.js — Phase 1 Story Continuity Frame (derived; no new backend)
(function (global) {
  "use strict";

  var ONBOARDING_CTA_KINDS = {
    first_mission: true,
    equip_item: true,
    first_map_action: true,
    contracts_push: true,
    choose_faction: true
  };

  var LIVE_CTA_KINDS = {
    tactical_breach: true,
    tactical_recover_replay: true,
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

  var DIRECTIVE_TARGETS = {
    trace_signal: { type: "missions" },
    secure_node: { type: "map_node", nodeId: "phantom_nodes" },
    red_static: { type: "bloodmoon" },
    watch_edge: { type: "map_node", nodeId: "edge_of_chain" }
  };

  var DIRECTIVE_LABELS = {
    trace_signal: "Trace the Signal",
    secure_node: "Secure a Phantom Node",
    red_static: "Enter Red Static",
    watch_edge: "Watch the Edge"
  };

  var DIRECTIVE_PLACES = {
    trace_signal: "missions",
    secure_node: "Phantom Nodes",
    red_static: "Blood-Moon",
    watch_edge: "Edge of the Chain"
  };

  var DIRECTIVE_RETURN = {
    trace_signal: "Return via Missions",
    secure_node: "Return via Map → Phantom Nodes",
    red_static: "Return via Map → Blood-Moon",
    watch_edge: "Return via Map → Edge of the Chain"
  };

  var MARK_HANDOFF_KEY = "ah.sd.markHandoffConsumed.v1";
  var CONTINUITY_KEY = "ah.sd.returnContinuity.v1";
  var returnRequested = false;
  var returnReady = false;
  var returnPromise = null;
  var returnActor, returnEpoch = 0, returnActivity = false, returnIssue = null;
  var lastAdaptiveContext = null, nextMoveRead = 0, missionPoll = null;
  function readIssue(error) {
    if (error?.code === "contract" || error?.code === "session" || error?.code === "unavailable") return error.code;
    if (error?.status === 401 || error?.status === 403 || /account changed/i.test(error?.message || "")) return "session";
    if (global.navigator?.onLine === false || (error instanceof TypeError && /fetch|network|load failed/i.test(error.message || ""))) return "network";
    if (error?.name === "AbortError") return "timeout";
    return "unavailable";
  }
  function requestActor() {
    const session=global.__ahAlphaAccountSession;
    const token=session?.sessionToken || session?.session_token;
    const tg=global.Telegram?.WebApp;
    return token ? "session:"+token : tg?.initData ? "telegram:"+tg.initData+":"+String(tg.initDataUnsafe?.user?.id||"") : session || null;
  }
  function syncReturnActor() {
    const actor = requestActor();
    if (returnActor === actor) return;
    returnActor = actor; ++returnEpoch;
    returnPromise = null; returnReady = false; returnRequested = false; returnIssue = null;
    nextMoveState = { foundation: null, mission: null };
    lastAdaptiveContext = null;missionPoll = null;++nextMoveRead;
    STATE.lastScf = null;
    var root = document.getElementById("hubStoryRoot");
    if (root) root.textContent = "";
  }

  var nextMoveState = { foundation: null, mission: null };
  var NEXT_MOVE_DISMISSED_KEY = "ah.sd.nextMoveDismissed.v1";
  var lastArrivedId = "";
  var FS_HANDOFF_SEEN_KEY = "ahs_fs_handoff_seen";

  function fsHandoffSeenKey() {
    var userId = global.Telegram?.WebApp?.initDataUnsafe?.user?.id;
    return FS_HANDOFF_SEEN_KEY + (userId == null ? "" : ":" + String(userId));
  }

  function readContinuity() {
    try { return JSON.parse(global.localStorage.getItem(CONTINUITY_KEY) || "null"); } catch (_) { return null; }
  }

  // A single current frame, never a source of routing or progression truth.
  function continuityFrame(inputs, scf) {
    scf = scf || resolve(inputs);
    if (scf.nextMove?.spine) return { lastBeat: "Your next goal is still open.", lead: scf.nextAction, next: { label: scf.nextAction, target: scf.target } };
    var fs = firstSignalOf(inputs), camp = campaignOf(inputs);
    var early = (fs.eligible && fs.state !== "COMPLETED")
      || (fs.eligible && fs.state === "COMPLETED" && fs.worldDiscovery === "pending")
      || (camp.eligible && (fs.worldDiscovery !== "done" || camp.directive) && (!camp.markLeft || isMarkHandoffPending(camp)));
    if (!early || !scf.target || scf.lockedBrief) return null;
    var beat = "";
    if (camp.markLeft) beat = "Mark delivered.";
    else if (camp.directive) beat = "Your directive is selected.";
    else if (fs.state === "COMPLETED") beat = "Rustfang is equipped. Strength rose.";
    else if (fs.state === "REWARD_RECEIVED") beat = "Rustfang Fangs recovered.";
    else if (fs.state === "MISSION_STARTED") beat = "First Mission started.";
    else if (fs.faction_selected) beat = "Faction Oath recorded.";
    return { lastBeat: beat, lead: scf.nextLead, next: { label: scf.nextAction, target: scf.target } };
  }

  function rememberContinuity(inputs, scf) {
    // Boot placeholders must not erase a returning player's marker.
    if (!inputs.tutorial || !inputs.campaign || returnPromise) return;
    var current = continuityFrame(inputs, scf);
    try {
      if (current) global.localStorage.setItem(CONTINUITY_KEY, JSON.stringify(current));
      else global.localStorage.removeItem(CONTINUITY_KEY);
    } catch (_) {}
  }

  function refreshReturn() {
    return refreshReturnState(null);
  }

  function refreshReturnState(activity) {
    syncReturnActor();
    if (global.__ahBootDefer && !global.__ahBootDefer.ready) return Promise.resolve(false);
    if (returnPromise) {
      if (activity && !returnActivity) return returnPromise.then(() => refreshReturnState(activity));
      return returnPromise;
    }
    const epoch = returnEpoch, actor = returnActor;
    const current = () => requestActor() === actor && epoch === returnEpoch;
    returnIssue = null;
    returnActivity = !!activity;
    returnRequested = returnRequested || !!readContinuity();
    // A warm confirmation remains visible while a strict click revalidates.
    // The click still awaits this specific refresh before navigating.
    returnPromise = Promise.resolve().then(async function () {
      if (!global.Onboarding || !global.Campaign || !global.CTA) { returnIssue = "session"; return false; }
      if (activity) {
        var initialized = await Promise.allSettled([
          global.Onboarding.refreshContinuity(),
          global.Campaign.refresh({ strict: true })
        ]);
        if (!current()) return false;
        const failure = initialized.find(r => r.status === "rejected");
        if (failure || !initialized[1].value || initialized[1].value.ok === false) {
          returnIssue = readIssue(failure?.reason); return false;
        }
        // CTA uses the confirmed Tutorial/Campaign frame; mission and discovery reads
        // now run beside it. Skip ambient Scout reads and unrelated discoveries.
        var refreshed = await Promise.allSettled([
          global.CTA.refresh({ strict: true, confirmedContinuity: true }),
          refreshNextMoveState(activity)
        ]);
        if (!current())return false;
        if(refreshed.some(r=>r.status!=="fulfilled")||!refreshed[0].value||refreshed[1].value===false){
          returnIssue=readIssue(refreshed.find(r=>r.status==="rejected")?.reason);return false;
        }
      } else {
        const phase = await Promise.allSettled([
          global.Onboarding.refreshContinuity(),
          global.Campaign.refresh({ strict: true })
        ]);
        if (!current()) return false;
        const failure = phase.find(r => r.status === "rejected");
        if (failure || !phase[1].value || phase[1].value.ok === false) {
          returnIssue = readIssue(failure?.reason); return false;
        }
        // Only the confirmed Tutorial/Campaign → CTA chain gates the Hub.
        if (!await global.CTA.refresh({ strict: true, confirmedContinuity: true })) { if (current()) returnIssue = "contract"; return false; }
        if (!current()) return false;
        // The next-move data affects recommendation choice, but an unavailable optional
        // service must never turn a confirmed Campaign/CTA into an error.
        void refreshNextMoveState(null).catch(() => {});
        void Promise.resolve().then(() => global.FtueGrowthP3?.refreshOnReturn?.()).catch(() => {});
      }
      if (!current()) return false;
      returnReady = true;
      return true;
    }).catch(function (error) { if (current()) returnIssue = readIssue(error); return false; }).finally(function () {
      if (!current()) return;
      returnPromise = null;
      if(returnIssue==="session"){returnReady=false;lastAdaptiveContext=null;nextMoveState={foundation:null,mission:null};}
      global.ScoutGuide?.setFresh(returnReady);
      refreshHub("return");
    });
    global.ScoutGuide?.setFresh(false);
    if (!returnReady) renderHub(null);
    return returnPromise;
  }

  async function continueReturn() {
    if (!await refreshReturn()) return false;
    var inputs = gatherInputs(), scf = resolve(inputs);
    return await continueConfirmedReturn(inputs, scf);
  }

  async function continueConfirmedReturn(inputs, scf) {
    if (!continuityFrame(inputs, scf)) return false;
    var ok = await global.CTA.openTarget(scf.target);
    if (ok !== false && scf.id === "S-CAMPAIGN-MARK") {
      consumeMarkHandoffAndCue(campaignOf(inputs).directive);
    }
    if (ok !== false) { returnRequested = false; refreshHub("continued"); }
    return ok;
  }

  var TACTICAL_DISCOVERY_KEY = "ah.sd.tacticalDiscovery.v1";

  function discoveryState() {
    try { return global.localStorage.getItem(TACTICAL_DISCOVERY_KEY) || ""; } catch (_) { return ""; }
  }

  function consumeTacticalDiscovery() {
    try { global.localStorage.setItem(TACTICAL_DISCOVERY_KEY, "consumed"); } catch (_) {}
    refreshHub("tactical_discovery_consumed");
    try { global.CTA.refresh(); } catch (_) {}
  }

  var STATE = {
    lastScf: null,
    inited: false,
    returnCueTimer: 0
  };
  var stateSubscribers = new Set();

  function asText(value) {
    return String(value == null ? "" : value).trim();
  }

  function asUpper(value) {
    return asText(value).toUpperCase();
  }

  function frame(partial) {
    return Object.assign({
      id: "",
      situation: "",
      why: "",
      changed: "",
      nextLead: "",
      nextAction: "",
      openQuestion: "",
      target: null,
      ctaKind: "",
      lockedBrief: false,
      firstSession: false,
      hideHubGoal: false,
      goLabel: ""
    }, partial || {});
  }

  function firstSignalOf(inputs) {
    var tut = inputs && inputs.tutorial && typeof inputs.tutorial === "object" ? inputs.tutorial : {};
    var nested = tut.first_signal && typeof tut.first_signal === "object" ? tut.first_signal : {};
    var fs = inputs && inputs.firstSignal && typeof inputs.firstSignal === "object" ? inputs.firstSignal : {};
    var eligible = fs.eligible === true || nested.eligible === true;
    return {
      eligible: eligible,
      worldDiscovery: fs.world_discovery || nested.world_discovery || "",
      faction_selected: fs.faction_selected === true || nested.faction_selected === true,
      state: asUpper(fs.state || nested.state),
      status: asUpper(fs.status || nested.status),
      remainingSec: fs.remainingSec != null ? fs.remainingSec : nested.remainingSec,
      endsAt: fs.endsAt || fs.ends_at || fs.readyAt || fs.ready_at || nested.endsAt || nested.readyAt
    };
  }

  function campaignOf(inputs) {
    var payload = inputs && inputs.campaign && typeof inputs.campaign === "object" ? inputs.campaign : {};
    var row = payload.campaign && typeof payload.campaign === "object" ? payload.campaign : {};
    return {
      eligible: payload.eligible === true && payload.show !== false && payload.ok !== false,
      reason: asText(payload.reason),
      directive: asText(row.playerDirective).toLowerCase(),
      markLeft: !!row.markLeft,
      introSeen: !!row.introSeen,
      status: asText(row.status).toLowerCase()
    };
  }

  function readMarkHandoffConsumed() {
    try {
      if (!global.localStorage || typeof global.localStorage.getItem !== "function") return "";
      return asText(global.localStorage.getItem(MARK_HANDOFF_KEY)).toLowerCase();
    } catch (_) {
      return "";
    }
  }

  function markHandoffConsumed(directive) {
    var key = asText(directive).toLowerCase();
    if (!key) return false;
    try {
      if (global.localStorage && typeof global.localStorage.setItem === "function") {
        global.localStorage.setItem(MARK_HANDOFF_KEY, key);
      }
    } catch (_) {}
    return true;
  }

  function isMarkHandoffPending(camp) {
    return !!(camp && camp.eligible && camp.markLeft && camp.directive && readMarkHandoffConsumed() !== camp.directive);
  }

  function markContinuePrimaryFromScf(scf) {
    scf = scf || {};
    return {
      kind: asText(scf.ctaKind) || "campaign_mark",
      title: scf.ctaKind === "world_objective" ? asText(scf.situation) : asText(scf.goLabel) || asText(scf.nextAction) || "Continue",
      subtitle: asText(scf.why),
      badge: asText(scf.nextLead) || "SIGNAL",
      target: scf.target || null,
      meta: {},
      priority: 97,
      expiresInSec: 0
    };
  }

  function returnLineFor(directive) {
    return DIRECTIVE_RETURN[asText(directive).toLowerCase()] || "";
  }

  function showReturnCue(line) {
    if (typeof document === "undefined") return;
    line = asText(line);
    if (!line) return;
    ensureStyles();
    var el = document.getElementById("ahs-story-return-cue");
    if (!el) {
      el = document.createElement("div");
      el.id = "ahs-story-return-cue";
      document.body.appendChild(el);
    }
    el.textContent = line;
    el.setAttribute("data-show", "1");
    try { clearTimeout(STATE.returnCueTimer); } catch (_) {}
    STATE.returnCueTimer = setTimeout(function hideCue() {
      try { el.setAttribute("data-show", "0"); } catch (_) {}
    }, 12000);
  }

  function consumeMarkHandoffAndCue(directive) {
    var key = asText(directive).toLowerCase();
    if (!key) return false;
    if (readMarkHandoffConsumed() !== key && !discoveryState()) {
      try { global.localStorage.setItem(TACTICAL_DISCOVERY_KEY, "pending"); } catch (_) {}
    }
    markHandoffConsumed(key);
    // Direct Red Static entry completed the handoff; an old map-return hint
    // is no longer useful and must not cover the next objective.
    if (key !== "red_static") showReturnCue(returnLineFor(key));
    else {
      clearTimeout(STATE.returnCueTimer);
      if (typeof document !== "undefined") document.getElementById("ahs-story-return-cue")?.remove();
    }
    try { global.CTA.refresh(); } catch (_) {}
    try { refreshHub("mark_handoff_consumed"); } catch (_) {}
    return true;
  }

  function tacticalOf(inputs) {
    var t = inputs && inputs.tactical && typeof inputs.tactical === "object" ? inputs.tactical : {};
    return {
      breach: asText(t.breach).toLowerCase() || "unknown",
      recover: asText(t.recover).toLowerCase() || "unknown",
      saved: t.saved === true, reviewAvailable: t.reviewAvailable === true, worldObjective: t.worldObjective || null
    };
  }

  function ctaPrimary(inputs) {
    var cta = inputs && inputs.cta && typeof inputs.cta === "object" ? inputs.cta : {};
    return cta.primary && typeof cta.primary === "object" ? cta.primary : null;
  }

  function ctaKindOf(primary) {
    return asText(primary && primary.kind).toLowerCase();
  }

  function isFirstSession(fs, camp) {
    if (fs.eligible && fs.state === "COMPLETED" && fs.worldDiscovery) return fs.worldDiscovery === "pending";
    if (fs.eligible && fs.state !== "COMPLETED") return true;
    if (camp.eligible && !camp.markLeft) return true;
    return false;
  }

  function campaignIncomingPrimary() {
    return {
      kind: "campaign_incoming",
      title: "RELAY-7 is calling",
      subtitle: "Chapter 6 is incoming. Answer the signal.",
      badge: "SIGNAL",
      target: { type: "open_action", action: "relay_missions" },
      meta: {},
      priority: 97,
      expiresInSec: 0
    };
  }

  function shouldReplaceOnboardingPrimary(scf, kind) {
    var key = asText(kind).toLowerCase();
    if (!scf || scf.lockedBrief) return false;
    var campaignLead = scf.id === "S-CAMPAIGN-INCOMING"
      || (scf.id === "S-FS-COMPLETED" && asText(scf.ctaKind).toLowerCase() === "campaign_incoming");
    if (!campaignLead) return false;
    if (!key) return true;
    return !!ONBOARDING_CTA_KINDS[key];
  }

  function frameFromCta(primary, extra) {
    extra = extra || {};
    var kind = ctaKindOf(primary);
    var locked = kind === "tactical_breach" || kind === "tactical_recover_replay";
    var changed = "";
    var openQuestion = "";
    if (!locked) {
      if (kind === "choose_faction") {
        changed = "No war-path is locked yet.";
        openQuestion = "Which doctrine holds the broken chain?";
      } else if (kind === "first_mission") {
        changed = "No mark on the map yet.";
        openQuestion = "What did Alpha’s trail leave for me?";
      } else if (kind === "equip_item") {
        changed = "A recovered piece is waiting on you.";
        openQuestion = "What changes when the fangs lock in?";
      } else if (kind === "first_map_action") {
        changed = "Your node is live. The map is already moving.";
        openQuestion = "Who writes this front first?";
      } else if (kind === "campaign_incoming" || kind === "campaign_directive") {
        changed = "No mark on the map yet.";
        openQuestion = "What did Alpha find at the Edge?";
      } else {
        changed = asText(primary && primary.subtitle);
        openQuestion = "What remains open on this front?";
      }
    }
    return frame({
      id: extra.id || ("S-CTA-" + (kind || "primary").toUpperCase()),
      situation: asText(primary && primary.title),
      why: asText(primary && primary.subtitle),
      changed: locked ? "" : changed,
      nextLead: asText(primary && primary.badge) || "World",
      nextAction: asText(primary && primary.title) || "Take the next action",
      openQuestion: locked ? "" : openQuestion,
      target: primary && primary.target ? primary.target : null,
      ctaKind: kind,
      lockedBrief: locked,
      firstSession: !!extra.firstSession,
      hideHubGoal: !!extra.hideHubGoal,
      goLabel: extra.goLabel || ""
    });
  }

  function awakeningOf(inputs) {
    var aw = inputs && inputs.awakening && typeof inputs.awakening === "object" ? inputs.awakening : {};
    return aw;
  }

  function resolveBase(inputs) {
    inputs = inputs && typeof inputs === "object" ? inputs : {};
    var fs = firstSignalOf(inputs);
    var camp = campaignOf(inputs);
    var tac = tacticalOf(inputs);
    var primary = ctaPrimary(inputs);
    var kind = ctaKindOf(primary);
    // A historical cleared mission does not establish replay eligibility.
    if (kind === "world_objective" || kind === "tactical_recover_replay" || (kind === "tactical_review" && !tac.reviewAvailable) || (kind === "tactical_breach" && tac.breach !== "available")) { primary = null; kind = ""; }
    var firstSession = isFirstSession(fs, camp);
    var awakening = awakeningOf(inputs);
    var awakeningEligible = false;
    try {
      awakeningEligible = !!(global.FtueContinuity && global.FtueContinuity.isAwakeningFreshEligible(awakening, inputs.tutorial));
    } catch (_) { awakeningEligible = false; }
    if (awakeningEligible) {
      return frame({
        id: "S-AWAKENING",
        situation: "A signal found your trail.",
        why: "Awakening is still your current action.",
        changed: "The origin sequence is incomplete.",
        nextLead: "Awakening",
        nextAction: "Continue Awakening",
        openQuestion: "What answered back?",
        target: { type: "open_action", action: "awakening" },
        ctaKind: "awakening",
        firstSession: true,
        hideHubGoal: true,
        goLabel: "Continue Awakening"
      });
    }
    // CTA refresh may still hold an earlier derived Awakening primary. An
    // ineligible/unknown Awakening cannot be revived by that cached frame.
    if (kind === "awakening" || primary?.target?.action === "awakening") { primary = null; kind = ""; }
    var worldHandoff = fs.eligible && fs.state === "COMPLETED" && !!fs.worldDiscovery;
    if (worldHandoff && fs.worldDiscovery === "pending") {
      var foundationBridge = nextMoveState.foundation;
      if (fs.eligible && foundationBridge && foundationBridge.completed === false &&
          ["solo-1", "solo-2", "ally-koda", "full-broken-signal"].includes(foundationBridge.foundationStage) &&
          global.Missions?.openFirstPlayableBridge) {
        var nextStage = foundationBridge.foundationStage === "solo-2" ? "SPLIT CONTACT"
          : foundationBridge.foundationStage === "ally-koda" ? "PACK LINK"
          : foundationBridge.foundationStage === "full-broken-signal" ? "BROKEN SIGNAL" : "CONTACT";
        return frame({ id: "S-FS-PLAYABLE-BRIDGE", situation: "BUILD IMPROVED",
          changed: "Rustfang is equipped. Strength rose.",
          why: "Your next training fight is " + nextStage + ". No currency reward is promised.",
          nextLead: "TACTICAL OPS", nextAction: "Play " + nextStage,
          target: { type: "open_action", action: "first_playable_bridge" },
          ctaKind: "first_playable_bridge", firstSession: true, hideHubGoal: true,
          goLabel: "ENTER " + nextStage });
      }
      if (!fs.faction_selected) {
        return frame({ id: "S-FS-FACTION-HANDOFF", situation: "BUILD IMPROVED",
          changed: "Rustfang is equipped. Strength rose.",
          why: "Alone, you survive. With a faction, you matter.", nextLead: "Faction Oath",
          nextAction: "Pick Faction", openQuestion: "Who do I fight under?",
          target: { type: "open_action", action: "factions" }, ctaKind: "choose_faction",
          firstSession: true, hideHubGoal: true, goLabel: "Pick Faction" });
      }
      return frame({ id: "S-FS-WORLD", situation: "BUILD IMPROVED", changed: "Rustfang is equipped. Strength rose.",
        why: "Your faction shares the Blood Moon Tower fight.", nextLead: "Blood Moon Tower",
        nextAction: "FIND BLOOD MOON TOWER", goLabel: "FIND BLOOD MOON TOWER",
        target: { type: "open_action", action: "first_signal" }, ctaKind: "first_signal_handoff",
        firstSession: true, hideHubGoal: true });
    }

    if (fs.eligible && fs.state !== "COMPLETED") {
      // Eligible First Signal precedes faction; post-equip handoff remains above.
      if (fs.state === "MISSION_STARTED" && fs.status === "RUNNING") {
        return frame({
          id: "S-FS-RUNNING",
          situation: "Your first signal is in progress.",
          why: "The server is tracking this. You can close and return.",
          changed: "The first route is live.",
          nextLead: "First recovered gear signal",
          nextAction: "Wait until the signal is ready",
          openQuestion: "What will the recovered signal be?",
          target: { type: "open_action", action: "first_signal" },
          ctaKind: "first_signal",
          firstSession: true,
          hideHubGoal: true,
          goLabel: "Open First Signal"
        });
      }
      if (fs.state === "MISSION_STARTED" && fs.status === "READY") {
        return frame({
          id: "S-FS-READY",
          situation: "The first mission is ready to resolve.",
          why: "A recovered gear signal is sitting on the other side.",
          changed: "The timer is complete.",
          nextLead: "Signal located",
          nextAction: "Resolve Mission",
          openQuestion: "What did Alpha’s trail leave for me?",
          target: { type: "open_action", action: "first_signal" },
          ctaKind: "first_signal",
          firstSession: true,
          hideHubGoal: true,
          goLabel: "Resolve Mission"
        });
      }
      if (fs.state === "REWARD_RECEIVED") {
        return frame({
          id: "S-FS-REWARD",
          situation: "Rustfang Fangs recovered.",
          why: "Equipping it is the consequence. The world records the change.",
          changed: "First gear is waiting to be equipped.",
          nextLead: "First gear",
          nextAction: "Inspect recovered gear",
          openQuestion: "What changes when the fangs lock in?",
          target: { type: "open_action", action: "first_signal" },
          ctaKind: "first_signal",
          firstSession: true,
          hideHubGoal: true,
          goLabel: "Inspect recovered gear"
        });
      }
      return frame({
        id: "S-FS-NOT-STARTED",
        situation: "A short first signal is ready.",
        why: "Follow the signal to recover your first gear.",
        changed: "No mark on the map yet.",
        nextLead: "First recovered gear signal",
        nextAction: "Start First Mission",
        openQuestion: "What did Alpha’s trail leave for me?",
        target: { type: "open_action", action: "first_signal" },
        ctaKind: "first_signal",
        firstSession: true,
        hideHubGoal: true,
        goLabel: "Start First Mission"
      });
    }

    var holdTactical = firstSession || isMarkHandoffPending(camp)
      || (!worldHandoff && fs.eligible && fs.state === "COMPLETED" && !camp.markLeft);
    var tacticalAccess = !!global.Missions?.tacticalAccess?.(inputs);
    function tacticalReview(resume) {
      return frame({ id: "S-TO-REVIEW", situation: resume ? "Resume your saved operation" : "Review available Tactical Ops",
        why: resume ? "Review the accepted mission and squad at the War Table." : "Choose an eligible operation and prepare your squad at the War Table.",
        nextLead: "TACTICAL OPS", nextAction: "Open War Table", goLabel: "Open War Table",
        target: {type:"open_action", action:"tactical_review"}, ctaKind:"tactical_review" });
    }
    if (!holdTactical && tacticalAccess && tac.saved) return tacticalReview(true);
    if (!holdTactical && camp.markLeft && camp.directive
        && readMarkHandoffConsumed() === camp.directive && discoveryState() === "pending") {
      return frame({
        id: "S-TO-DISCOVERY",
        situation: "Tactical Ops is available in Missions.",
        why: "Choose an operation and deploy your squad.",
        nextLead: "MISSIONS / TACTICAL OPS",
        nextAction: "FIND TACTICAL OPS",
        target: { type: "open_action", action: "tactical_discovery" },
        ctaKind: "tactical_discovery",
        goLabel: "FIND TACTICAL OPS"
      });
    }
    var worldGoal = tac.worldObjective;
    if (!holdTactical && tacticalAccess && worldGoal && worldGoal.expiresAt > Date.now()/1000 &&
        (worldGoal.kind === "faction" || !primary || ["tactical_review","bloodmoon_live","fortress_ready","node_hot","node_contested"].includes(kind))) {
      return frame({id:"S-WORLD-OBJECTIVE", situation:worldGoal.title,
        why:worldGoal.reason, nextLead:"SHATTERED FRONT", nextAction:"View sector", goLabel:"View sector",
        ctaKind:"world_objective", target:{type:"world_objective",sector:worldGoal.sector,missionId:worldGoal.missionId,kind:worldGoal.kind}});
    }
    if (!holdTactical && (kind === "tactical_breach" || tac.breach === "available")) {
      return frame({
        id: "S-TO-BREACH-AVAILABLE",
        situation: "Trusted route carried the wrong signal.",
        why: "",
        changed: "",
        nextLead: "BROKEN SIGNAL / BREACH",
        nextAction: "Respond to the breach",
        openQuestion: "",
        target: { type: "tactical_breach" },
        ctaKind: "tactical_breach",
        lockedBrief: true,
        firstSession: firstSession,
        hideHubGoal: firstSession
      });
    }

    if (!holdTactical && tacticalAccess && tac.reviewAvailable && tac.recover === "cleared"
        && (!primary || kind === "tactical_review" || kind === "bloodmoon_live" || kind === "fortress_ready")) {
      return tacticalReview(false);
    }

    // Narrow Story Delivery rule: Moon Lab / fortress_ready must not steal
    // primary direction while FIRST SIGNAL or the RELAY-7 mark is unresolved.
    // Established players (mark left, or outside first-signal eligibility) keep normal fortress CTA.
    // P0-A: while first post-mark Continue is unresolved, demote LIVE_CTA_KINDS only for that window.
    var holdMarkContinue = isMarkHandoffPending(camp);
    var suppressFortress = !!firstSession
      || (!worldHandoff && fs.eligible && fs.state === "COMPLETED" && !camp.markLeft);
    if (kind && LIVE_CTA_KINDS[kind] && primary) {
      if (holdMarkContinue || (holdTactical && (kind === "tactical_breach" || kind === "tactical_recover_replay"))) {
        // fall through to S-CAMPAIGN-MARK Continue
      } else if (!firstSession && !(suppressFortress && kind === "fortress_ready")) {
        return frameFromCta(primary, { firstSession: firstSession, hideHubGoal: firstSession });
      }
    }

    if (!worldHandoff && fs.eligible && fs.state === "COMPLETED" && camp.eligible && !camp.directive) {
      return frame({
        id: "S-FS-COMPLETED",
        situation: "RELAY-7 reached your node.",
        why: "The world recorded the Strength change. Chapter 6 is incoming.",
        changed: "Rustfang is equipped. Strength rose.",
        nextLead: "RELAY-7",
        nextAction: "Answer RELAY-7",
        openQuestion: "What did Alpha find at the Edge?",
        target: { type: "open_action", action: "relay_missions" },
        ctaKind: "campaign_incoming",
        firstSession: true,
        hideHubGoal: true,
        goLabel: "Answer RELAY-7"
      });
    }

    if (!worldHandoff && camp.eligible && !camp.directive) {
      return frame({
        id: "S-CAMPAIGN-INCOMING",
        situation: "RELAY-7 reached your node.",
        why: "The Meme War didn't end the struggle. The Pack is still divided.",
        changed: fs.eligible && fs.state === "COMPLETED"
          ? "Rustfang is equipped. Strength rose."
          : "No mark on the map yet.",
        nextLead: "RELAY-7",
        nextAction: "Find RELAY-7 in Missions",
        openQuestion: "What did Alpha find at the Edge?",
        target: { type: "open_action", action: "relay_missions" },
        ctaKind: "campaign_incoming",
        firstSession: true,
        hideHubGoal: true,
        goLabel: "Find RELAY-7 in Missions"
      });
    }

    if (camp.eligible && camp.directive && !camp.markLeft) {
      var dirLabel = DIRECTIVE_LABELS[camp.directive] || "First Mission Focus";
      return frame({
        id: "S-CAMPAIGN-DIRECTIVE",
        situation: "First Mission Focus locked: " + dirLabel + ".",
        why: "RELAY-7 will guide this route. Archive signals stay open.",
        changed: "Your directive is selected. The mark is not delivered.",
        nextLead: dirLabel,
        nextAction: "Leave Your Mark",
        openQuestion: "What answers at that front?",
        target: { type: "open_action", action: "campaign" },
        ctaKind: "campaign_directive",
        firstSession: true,
        hideHubGoal: true,
        goLabel: "Open Campaign"
      });
    }

    if (camp.eligible && camp.markLeft && isMarkHandoffPending(camp)) {
      var markLabel = DIRECTIVE_LABELS[camp.directive] || "RELAY-7 Guidance";
      var markPlace = DIRECTIVE_PLACES[camp.directive] || markLabel;
      var markTarget = DIRECTIVE_TARGETS[camp.directive] || { type: "open_action", action: "campaign" };
      var markReturn = DIRECTIVE_RETURN[camp.directive] || ("Return via Map → " + markPlace);
      return frame({
        id: "S-CAMPAIGN-MARK",
        situation: "You chose " + markLabel + ".",
        why: "That lead continues at " + markPlace + ". " + markReturn + ".",
        changed: "Mark delivered. Continue the story at " + markPlace + ".",
        nextLead: markPlace,
        nextAction: "Continue at " + markPlace,
        openQuestion: "What answers at that front?",
        target: markTarget,
        ctaKind: camp.directive || "campaign_mark",
        firstSession: false,
        hideHubGoal: true,
        goLabel: "Continue to " + markPlace
      });
    }

    if (holdTactical && (kind === "tactical_breach" || kind === "tactical_recover_replay")) primary = null;

    if (fs.eligible && fs.state === "COMPLETED" && primary) {
      return frameFromCta(primary, {
        id: "S-FS-COMPLETED",
        firstSession: firstSession,
        hideHubGoal: firstSession,
        goLabel: "Return to the Map"
      });
    }

    if (primary) {
      return frameFromCta(primary, { firstSession: firstSession, hideHubGoal: firstSession });
    }

    return frame({
      id: "S-FALLBACK",
      situation: "RELAY-7 is still online.",
      why: "Check the current lead before browsing the Hub.",
      changed: "",
      nextLead: "RELAY-7",
      nextAction: "Open Campaign",
      openQuestion: "What did Alpha find at the Edge?",
      target: { type: "open_action", action: "campaign" },
      ctaKind: "campaign_incoming",
      firstSession: firstSession,
      hideHubGoal: firstSession,
      goLabel: "Open Campaign"
    });
  }

  function triedTactical(state) {
    return !!(state && (state.activeRunId || state.lastCompletedRunId || state.completed === true
      || (state.foundationStage && state.foundationStage !== "solo-1")));
  }

  function isMandatoryTrainingStage(stage) {
    return stage === "solo-1" || stage === "solo-2";
  }

  function trainingObjective(foundation, inputs) {
    if (!foundation || !isMandatoryTrainingStage(foundation.foundationStage)) return null;
    if (!global.Missions?.tacticalAccess?.(inputs)) return null;
    if (foundation.foundationStage === "solo-1" && !triedTactical(foundation)) {
      return { key: "tactical-first-attempt", action: global.GuidedNavigation?.terminal("tactical") ? "Try Tactical Ops" : "FIND TACTICAL OPS", reason: "Lead your squad in turn-based combat.", destination: "tactical", target: { type: "open_action", action: "next_move" } };
    }
    if (foundation.activeRunId) {
      return { key: "tactical-run:" + foundation.activeRunId, action: "Continue Tactical Ops", reason: foundation.foundationStage === "solo-2" ? "Complete the second Tactical drill." : "Lead your squad in turn-based combat.", destination: "tactical" };
    }
    return { key: "first-session-tactical-run", action: "Continue Tactical Ops", reason: foundation.foundationStage === "solo-2" ? "Complete the second Tactical drill." : "Lead your squad in turn-based combat.", destination: "tactical" };
  }

  function realTacticalObjective(foundation, inputs) {
    if (!foundation || foundation.foundationStage !== "completed") return null;
    if (!global.Missions?.tacticalAccess?.(inputs)) return null;
    var tacticalRun = foundation.activeRunId || foundation.fieldOps?.activeMissionRun?.runId;
    if (!tacticalRun && foundation.operations) {
      Object.values(foundation.operations).some(function (op) { tacticalRun = op && op.activeMissionRun && op.activeMissionRun.runId; return !!tacticalRun; });
    }
    if (!tacticalRun) return null;
    return { key: "tactical-run:" + tacticalRun, action: "Continue Tactical Ops", reason: "Your squad and mission are saved. Review them at the War Table.", destination: "tactical" };
  }

  function nextMoveEligible(inputs) {
    var fs = firstSignalOf(inputs), camp = campaignOf(inputs);
    if (fs.eligible && fs.state === "COMPLETED" && fs.worldDiscovery) return fs.worldDiscovery === "done";
    // Existing veterans keep their current primary; completion alone does not enroll them.
    return !!(fs.eligible && fs.state === "COMPLETED" && inputs.campaign?.ok === true
      && camp.markLeft && !isMarkHandoffPending(camp));
  }

  function nextMoveLabel(choice) {
    if (choice.destination === "tactical") {
      if (choice.key.startsWith("tactical-run:")) return "Review saved operation";
      if (choice.key === "first-session-tactical-run") return "Continue Tactical Ops";
      if (choice.key.startsWith("first-session-result:")) return choice.action;
      return "Open Tactical Ops";
    }
    if (choice.destination === "mission") return "Open Missions";
    if (choice.destination === "campaign") return "Continue story";
    return choice.action;
  }

  function resolveNextMove(inputs, base) {
    if (!nextMoveEligible(inputs) || !returnReady || returnPromise) return null;
    var foundation = nextMoveState.foundation;
    var spine = global.FirstSessionSpine?.view(inputs) || null;
    if (/siege_running|bloodmoon_live/.test(base.ctaKind || "") && !spine?.active) return null;
    var choice = foundation ? (global.FirstSessionSpine?.choice(inputs, foundation) || null) : null;
    spine = global.FirstSessionSpine?.view(inputs) || spine;
    if (!choice && (continuityFrame(inputs, base) || base.firstSession || base.hideHubGoal)) return null;
    if (!choice) choice = trainingObjective(foundation, inputs);
    if (!choice) {
      choice = realTacticalObjective(foundation, inputs);
      var mission = global.Missions?.nextMoveObjective?.(nextMoveState.mission);
      if (!choice && mission) choice = { ...mission, destination: "mission", target: { type: "missions" } };
      var primary = ctaPrimary(inputs), kind = ctaKindOf(primary);
      if (!choice && /^campaign/.test(kind) && primary?.target && kind !== "campaign_mark") {
        choice = { key: "campaign:" + JSON.stringify(primary.target), action: asText(primary.title), reason: asText(primary.subtitle) || "Continue your current campaign lead.", destination: "campaign", target: primary.target };
      }
      if (!choice) choice = global.FtueGrowthP3?.choice?.() || null;
      if (!choice) {
        var useful = global.ContextualDiscovery?.nextMoveFacts?.() || {};
        if (useful.daily) choice = { key: "daily", action: "Open Quest Board", reason: "Daily activities are available.", destination: "quests" };
        else if (useful.forge) choice = { key: "forge", action: "Improve your gear", reason: "An equipped item can be upgraded with your materials.", destination: "forge" };
        else if (useful.skin) choice = { key: "skins", action: "Choose your look", reason: "You own another skin you can equip.", destination: "skins" };
      }
    }
    if (!choice) {
      if (spine && spine.graduationHook) global.FirstSessionSpine?.acknowledgeGraduation?.();
      return null;
    }
    try { if (global.localStorage.getItem(NEXT_MOVE_DISMISSED_KEY) === choice.key) return null; } catch (_) {}
    return frame({ id: "S-NEXT-MOVE", nextMove: choice,
      returnHook: !!(foundation && spine?.active && choice.key === "tactical-first-attempt"),
      graduationHook: !!(spine && spine.graduationHook),
      situation: choice.title || choice.action, why: choice.reason,
      nextAction: choice.action, goLabel: nextMoveLabel(choice),
      ctaKind: "next_move", target: { type: "open_action", action: "next_move" } });
  }

  function resolve(inputs) {
    inputs = inputs || {};
    global.FirstSessionSpine?.sync(inputs, nextMoveState.foundation);
    var base = resolveBase(inputs);
    // A newly confirmed accepted run must not be masked by optional, asynchronously
    // refreshed personal suggestions from the previous snapshot.
    if (base.id === "S-TO-REVIEW" && tacticalOf(inputs).saved) return base;
    if (base.id === "S-WORLD-OBJECTIVE" && !global.FirstSessionSpine?.view(inputs)?.active) return base;
    var next = resolveNextMove(inputs, base);
    if (next) return next;
    // A completed attempt or an explicit dismissal must not revive the old discovery prompt.
    if (base.id === "S-TO-DISCOVERY" && nextMoveEligible(inputs)) {
      var dismissed = "";
      try { dismissed = global.localStorage.getItem(NEXT_MOVE_DISMISSED_KEY); } catch (_) {}
      if (triedTactical(nextMoveState.foundation) || dismissed === "tactical-first-attempt") {
        return frameFromCta(ctaPrimary(inputs));
      }
    }
    return base;
  }

  function validMissionState(out){
    if(out?.ok!==true)return false;
    const wrappers=[out,out.state,out.data,out.data?.state,out.payload,out.payload?.state];
    return wrappers.some(v=>v&&["active_mission","activeMission","active","current_mission","currentMission","mission","current","user_missions","userMissions","missions"].some(k=>Object.hasOwn(v,k)&&(v[k]===null||typeof v[k]==="object")));
  }
  async function refreshNextMoveState(activity) {
    const revision = ++nextMoveRead;
    // Read existing foundation state for established players even when an
    // unconsumed story handoff would otherwise suppress Next Move.
    var inputs = gatherInputs(), fs = firstSignalOf(inputs);
    var pendingBridge = fs.eligible && fs.state === "COMPLETED" && fs.worldDiscovery === "pending";
    if (!pendingBridge && !nextMoveEligible(inputs) && !global.Missions?.tacticalAccess?.(inputs)) return !activity;
    var api = global.S?.apiPost || global.apiPost;
    if (typeof api !== "function") return !activity;
    // The app transport already observed any First Signal mission response.
    // Preserve it; fetch once only when that path did not supply it.
    var actor = requestActor();
    var needMission = !activity || nextMoveEligible(inputs) || !!global.Missions?.nextMoveObjective?.(nextMoveState.mission);
    var foundation = Promise.resolve().then(() => api("/webapp/tactical-foundation/state", {})).then(out => {
      if (actor !== requestActor() || revision !== nextMoveRead) return false;
      observeNextMove("/webapp/tactical-foundation/state", out);
      return out?.ok === true && typeof (out.data || out).foundationStage === "string";
    });
    var mission = needMission ? Promise.resolve().then(() => api("/webapp/missions/state", {})).then(out => {
      if (actor !== requestActor() || revision !== nextMoveRead) return false;
      observeNextMove("/webapp/missions/state", out);
      return validMissionState(out);
    }) : Promise.resolve(true);
    var discovery = global.ContextualDiscovery;
    var destination = activity?.destination || activity?.id;
    var availability = !activity || activity.id === "canonical"
      ? discovery?.refreshNextMoveAvailability?.()
      : /^(forge|skins|quests)$/.test(destination)
        ? discovery?.refreshNextMoveDestination?.(destination)
        : null;
    if (!activity) {
      void Promise.resolve(availability).catch(() => {});
      var optional = await Promise.allSettled([foundation, mission]);
      if (actor === requestActor() && revision === nextMoveRead) {
        // Missing/failed optional data is not a confirmed empty operation.
        // A denied response is different: drop the private snapshot.
        if(optional[0].status!=="fulfilled"||optional[0].value!==true)nextMoveState.foundationStale=!!nextMoveState.foundation;
        if(optional[1].status!=="fulfilled"||optional[1].value!==true)nextMoveState.missionStale=!!nextMoveState.mission;
        if(optional[0].status==="rejected"&&[401,403].includes(optional[0].reason?.status)){nextMoveState.foundation=null;lastAdaptiveContext=null;}
        if(optional[1].status==="rejected"&&[401,403].includes(optional[1].reason?.status)){nextMoveState.mission=null;lastAdaptiveContext=null;}
        if(!returnPromise&&(nextMoveState.foundationStale||nextMoveState.missionStale))refreshHub("next_move_read_status");
      }
      return true;
    }
    var result = await Promise.allSettled([foundation, mission, availability]);
    return result[0].status === "fulfilled" && result[0].value === true
      && result[1].status === "fulfilled" && result[1].value === true
      && result[2].status === "fulfilled" && result[2].value !== false;
  }

  function observeNextMove(path, out) {
    syncReturnActor();
    if (!out || out.ok !== true) return;
    var data = out.data || out;
    if (path.indexOf("/webapp/tactical-foundation/") === 0 && typeof data.foundationStage === "string") {
      var currentRevision = nextMoveState.foundation?.revision;
      if (Number.isFinite(currentRevision) &&
          Number.isFinite(data.revision) && data.revision < currentRevision) return;
      nextMoveState.foundation = data;nextMoveState.foundationStale=false;
      if(lastAdaptiveContext?.kind==="resume"&&lastAdaptiveContext.destination==="tactical"&&!acceptedTacticalRun())lastAdaptiveContext=null;
    }
    else if (path === "/webapp/missions/state") {
      if(!validMissionState(out))return;
      nextMoveState.mission = out;nextMoveState.missionStale=false;
      if(lastAdaptiveContext?.kind==="resume"&&lastAdaptiveContext.destination==="missions"&&!global.Missions?.nextMoveObjective?.(out))lastAdaptiveContext=null;
    }
    else if (!/^\/webapp\/(?:missions\/(?:action|start|resolve)|quests\/(?:accept|complete|claim-all)|daily\/action|forge\/upgrade|skins\/(?:equip|buy|claim))$/.test(path)) return;
    else {
      // Re-read after a write; unrelated quest/equip responses are not mission absence.
      if(path.startsWith("/webapp/missions/")&&validMissionState(out)){nextMoveState.mission=out;if(lastAdaptiveContext?.destination==="missions"&&!global.Missions?.nextMoveObjective?.(out))lastAdaptiveContext=null;}
      if (nextMoveEligible(gatherInputs())||path.startsWith("/webapp/missions/")) void refreshReturn();
      return;
    }
    if (!returnPromise) refreshHub("next_move_progression");
  }

  async function openNextMove(expectedKey) {
    if (!await refreshReturnState({id:"canonical"})) return false;
    var choice = resolve(gatherInputs()).nextMove;
    if (!choice || (expectedKey && expectedKey !== choice.key)) return false;
    return await openConfirmedNextMove(choice);
  }

  async function openConfirmedNextMove(choice, options) {
    if (choice.destination === "tactical") {
      // Guidance highlights a destination but cannot open Tactical Ops itself.
      if (choice.key === "tactical-first-attempt" && !global.GuidedNavigation?.terminal("tactical")) {
        global.GuidedNavigation?.start("tactical");
      }
      return await global.Missions.openTacticalOps();
    }
    if (choice.destination === "pets" || choice.destination === "adopt") return await global.FtueGrowthP3?.open?.(choice.destination) === true;
    if (choice.destination === "mission" || choice.destination === "campaign") return await global.CTA.openTarget(choice.target);
    return await global.ContextualDiscovery.openDestination(choice.destination, options);
  }

  function gatherInputs() {
    var ctaState = null;
    try { ctaState = global.CTA && typeof global.CTA.getState === "function" ? global.CTA.getState() : null; } catch (_) {}
    var campaignState = null;
    try { campaignState = global.Campaign && typeof global.Campaign.state === "function" ? global.Campaign.state() : null; } catch (_) {}
    var tutorial = null;
    try { tutorial = global.Onboarding && typeof global.Onboarding.getTutorial === "function" ? global.Onboarding.getTutorial() : null; } catch (_) {}
    var firstSignal = null;
    try { firstSignal = global.Onboarding && typeof global.Onboarding.getFirstSignal === "function" ? global.Onboarding.getFirstSignal() : null; } catch (_) {}
    var tactical = null;
    try { tactical = global.CTA && typeof global.CTA.getTacticalMissions === "function" ? global.CTA.getTacticalMissions() : null; } catch (_) {}
    if(nextMoveState.foundation)tactical={...(tactical||{}),saved:acceptedTacticalRun()};
    var awakening = null;
    try { awakening = global.Awakening && typeof global.Awakening.getState === "function" ? global.Awakening.getState() : null; } catch (_) {}
    return {
      cta: ctaState,
      campaign: campaignState,
      tutorial: tutorial,
      firstSignal: firstSignal,
      tactical: tactical,
      awakening: awakening
    };
  }

  function campaignEligible() {
    var camp = campaignOf({ campaign: gatherInputs().campaign });
    return camp.eligible;
  }

  function notifySubscribers(reason) {
    if (!stateSubscribers.size) return;
    var event = Object.freeze({ reason: String(reason || "update"), state: STATE.lastScf });
    Array.from(stateSubscribers).forEach(function (listener) {
      try { listener(event); } catch (_) {}
    });
  }

  function subscribe(listener, options) {
    options = options || {};
    if (typeof listener !== "function") return function () {};
    stateSubscribers.add(listener);
    if (options.emitCurrent && STATE.lastScf) {
      try { listener(Object.freeze({ reason: "current", state: STATE.lastScf })); } catch (_) {}
    }
    var active = true;
    return function () {
      if (!active) return false;
      active = false;
      return stateSubscribers.delete(listener);
    };
  }

  function ensureHubRoot() {
    var scroll = document.getElementById("hubBack") && document.querySelector("#hubBack .ah-panel-scroll");
    var root = document.getElementById("hubStoryRoot");
    if (root) return root;
    if (!scroll) return null;
    root = document.createElement("div");
    root.id = "hubStoryRoot";
    var goal = document.getElementById("hubGoalRoot");
    if (goal && goal.parentNode === scroll) scroll.insertBefore(root, goal);
    else scroll.insertBefore(root, scroll.firstChild);
    return root;
  }

  function ensureStyles() {
    if (document.getElementById("story-delivery-css")) return;
    var style = document.createElement("style");
    style.id = "story-delivery-css";
    style.textContent = ""
      + "#hubStoryRoot{padding:0 14px 12px;}"
      + "#hubBack.is-story-first-session #hubGoalRoot{display:none !important;}"
      + "#hubBack.is-story-return #ctaCardRoot{display:none !important;}"
      + "#hubBack.is-next-move #ctaCardRoot,#hubBack.is-next-move #hubGoalRoot{display:none !important;}"
      + ".ahs-story-card{position:relative;overflow:hidden;border-radius:16px;border:1px solid rgba(145,226,255,.18);"
      + "background:radial-gradient(circle at 12% -10%, rgba(81,166,214,.18), transparent 42%),linear-gradient(180deg, rgba(8,18,29,.94), rgba(6,12,20,.96));"
      + "box-shadow:0 12px 28px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.05);}"
      + ".ahs-story-pad{padding:14px;}"
      + ".ahs-story-kicker{font-size:11px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#9fd6ff;}"
      + ".ahs-story-situation{margin-top:6px;font-size:14px;font-weight:800;line-height:1.35;color:#eef8ff;}"
      + ".ahs-story-next{margin-top:8px;font-size:12px;line-height:1.4;color:rgba(210,232,255,.86);}"
      + ".ahs-story-next b{color:#d6f3ff;}"
      + ".ahs-story-gain{margin-top:8px;font-size:13px;font-weight:900;line-height:1.45;color:#81e5f0;}"
      + ".ahs-story-card.ahs-arrive .ahs-story-gain{animation:ahs-story-gain-reveal .32s ease-out both;}"
      + "@keyframes ahs-story-gain-reveal{from{opacity:.4;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}"
      + ".ahs-activity-list{display:grid;gap:6px;margin:0;padding:0;list-style:none;}"
      + ".ahs-activity-go[data-opening]{border-color:#9fd6ff;background:#183246;opacity:1;}"
      + ".ahs-activity-card [data-activity-status]{display:block;height:2.8em;margin-top:4px;font-size:11px;line-height:1.4;color:#c7e8f5;}"
      + ".ahs-activity-go{appearance:none;width:100%;min-height:44px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;text-align:left;padding:7px 10px;border-radius:9px;border:1px solid #91e2ff35;background:#101e2a;color:#edf8ff;cursor:pointer;}"
      + ".ahs-activity-go[data-activity=canonical],.ahs-activity-go[data-activity=resume]{border-color:#91e2ff6b;background:#172e40;}"
      + ".ahs-activity-go:focus-visible{outline:2px solid #9fd6ff;outline-offset:-3px;}"
      + ".ahs-activity-go:disabled{cursor:wait;}"
      + ".ahs-activity-go strong,.ahs-activity-go small{display:block;overflow-wrap:anywhere;}"
      + ".ahs-activity-go strong{font-size:13px;line-height:1.22;}"
      + ".ahs-activity-go small{margin-top:2px;color:#bdd2e0;font-size:11px;line-height:1.32;}"
      + ".ahs-activity-go .ahs-route-arrow{font-size:20px;color:#9fd6ff;}"
      + ".ahs-story-go{appearance:none;margin-top:12px;width:100%;padding:11px 12px;border-radius:12px;"
      + "border:1px solid rgba(145,226,255,.24);background:linear-gradient(180deg, rgba(57,122,167,.50), rgba(21,50,73,.84));"
      + "color:#f3f9ff;font-weight:900;letter-spacing:.03em;cursor:pointer;}"
      + ".ahs-story-card.ahs-arrive::after{content:\"\";position:absolute;top:0;bottom:0;left:0;width:24%;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(111,218,236,.14),transparent);animation:ahs-story-arrival .45s ease-out both;}"
      + ".ahs-story-card.ahs-arrive .ahs-story-go{animation:ahs-story-go-arrival .3s ease-out .15s both;}"
      + "@keyframes ahs-story-arrival{from{transform:translateX(-120%)}to{transform:translateX(550%)}}"
      + "@keyframes ahs-story-go-arrival{from{opacity:.65}to{opacity:1}}"
      + "@media(prefers-reduced-motion:reduce){.ahs-story-card.ahs-arrive::after{display:none;animation:none}.ahs-story-card.ahs-arrive .ahs-story-go,.ahs-story-card.ahs-arrive .ahs-story-gain{animation:none}}"
      + "html.ah-perf-lite .ahs-story-card.ahs-arrive::after,body.ah-perf-lite .ahs-story-card.ahs-arrive::after{display:none;animation:none!important;}"
      + "html.ah-perf-lite .ahs-story-card.ahs-arrive .ahs-story-go,body.ah-perf-lite .ahs-story-card.ahs-arrive .ahs-story-go,html.ah-perf-lite .ahs-story-card.ahs-arrive .ahs-story-gain,body.ah-perf-lite .ahs-story-card.ahs-arrive .ahs-story-gain{animation:none!important;}"
      + "#ahs-story-return-cue{position:fixed;left:12px;right:12px;bottom:18px;z-index:12000;display:none;"
      + "padding:10px 12px;border-radius:12px;border:1px solid rgba(145,226,255,.22);"
      + "background:rgba(8,18,29,.94);color:#e7f4ff;font-size:12px;font-weight:800;line-height:1.35;"
      + "box-shadow:0 10px 24px rgba(0,0,0,.35);pointer-events:none;}"
      + "#ahs-story-return-cue[data-show=\"1\"]{display:block;}";
    document.head.appendChild(style);
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&" + "amp;")
      .replace(/</g, "&" + "lt;")
      .replace(/>/g, "&" + "gt;")
      .replace(/"/g, "&" + "quot;");
  }

  // V2: show a small, truthful set of playable routes; never invent a reward.
  // Nothing here changes a canonical objective, eligibility or server state.
  var hubActivityVisit = -1;
  var hubActivityNavigation = null;
  var hubActivityRetry = false;
  function validatedHubTacticalEntry() {
    return hubActivityNavigation?.tactical === true && returnReady && !returnPromise;
  }
  function hubVisible() {
    var hub = document.getElementById("hubBack");
    return !!(hub && hub.getClientRects().length && document.visibilityState !== "hidden");
  }
  function openingLabel(choice) {
    var labels = { tactical: "War Table", resume: "saved operation", forge: "Forge",
      quests: "Quest Board", skins: "Skins", map_node: "the map", missions: "Missions", fortress: "MoonLab" };
    return "Opening " + (labels[choice.destination || choice.id] || labels[choice.target?.type] || "your selected activity") + "…";
  }
  function activityKey(choice) {
    return JSON.stringify([choice.id, choice.sourceId, choice.nextMoveKey, choice.target, choice.upgradeGoal]);
  }
  function optionalHubNextMove(scf) {
    return !!(scf?.nextMove && ["daily", "forge", "skins"].includes(scf.nextMove.key));
  }
  function completedHubTraining(inputs) {
    var f = nextMoveState.foundation;
    if (!f || f.foundationStage !== "completed" || f.completed !== true) return false;
    var fs = firstSignalOf(inputs);
    if (fs.eligible && (fs.state !== "COMPLETED" || (fs.worldDiscovery && fs.worldDiscovery !== "done"))) return false;
    return global.FirstSessionSpine?.graduated?.(f) !== false;
  }
  function acceptedTacticalRun() {
    var f = nextMoveState.foundation;
    if (!f) return false;
    var isRun = run => typeof run==="string"?!!run:typeof run?.runId==="string"&&!!run.runId;
    return [f.activeRunId,f.chapterActiveMission,f.tacticalChapter?.activeRunId,f.fieldOps?.activeMissionRun,
      f.campaignC1Preview?.activeRunId,f.campaignC11Preview?.activeRunId,f.signalTrials?.activeRun,
      f.counterstrike?.activeRunId,f.lastHowl?.status==="ACTIVE"?f.lastHowl.runId:null,
      ...Object.values(f.operations||{}).map(op=>op?.activeMissionRun)].some(isRun);
  }
  function hubActivityChoices(scf, inputs) {
    if (!returnReady || returnPromise || !scf || scf.firstSession || scf.lockedBrief
        || scf.id === "S-TO-DISCOVERY" || !scf.target
        || (scf.nextMove && !optionalHubNextMove(scf))
        || ONBOARDING_CTA_KINDS[scf.ctaKind]
        || /^(mission_ready|bloodmoon_live|siege_running)/.test(scf.ctaKind || "")) return [];
    var postMark = scf.id === "S-CAMPAIGN-MARK"
      && isMarkHandoffPending(campaignOf(inputs)) && completedHubTraining(inputs);
    if ((scf.hideHubGoal && !postMark)
        || (continuityFrame(inputs, scf) && !postMark)) return [];
    var tactical = !!(global.Missions?.openTacticalOps && global.Missions?.tacticalAccess?.(inputs));
    // A frozen run wins over optional browsing, even if the story handoff is open.
    if (tactical && acceptedTacticalRun()) return [{ id: "resume", title: "Resume Your Operation",
      detail: "Your accepted squad and mission are waiting. Continue the saved attempt.",
      label: "RESUME TACTICAL OPS" }];
    var options = [{ id: "canonical", sourceId: scf.id, nextMoveKey: scf.nextMove?.key || "",
      target: scf.target, destination: scf.nextMove?.destination,
      title: asText(scf.situation) || "Follow your current lead",
      detail: asText(scf.why) || asText(scf.nextAction),
      label: asText(scf.goLabel) || asText(scf.nextAction) || "CONTINUE" }];
    if (tactical && scf.ctaKind !== "tactical_review") options.push({ id: "tactical", title: "Take the Field",
      detail: "Review real operations and prepare your squad at the War Table.", label: "OPEN TACTICAL OPS" });
    var facts = global.ContextualDiscovery?.nextMoveFacts?.() || {};
    if (facts.daily && global.Quests?.open && scf.nextMove?.destination !== "quests") options.push({ id: "quests",
      title: "Visit the Quest Board", detail: "Daily activities are available to explore.", label: "QUEST BOARD" });
    if (global.Forge?.open && scf.nextMove?.destination !== "forge") {
      if (facts.forge) options.push({ id: "forge",
        title: "Strengthen Your Gear", detail: "An equipped item has a confirmed upgrade available.", label: "OPEN FORGE" });
      else if (facts.forgeGoal) {
        var goal = facts.forgeGoal;
        var shortfall = goal.missing.map(row => (row.need - row.have) + " " + row.label +
          " (" + row.have + "/" + row.need + ")").join(" · ");
        options.push({ id: "forge", title: "Upgrade " + goal.name + " to ★" + goal.stars,
          detail: "Need " + shortfall + ". Review materials in Forge.", label: "REVIEW UPGRADE", upgradeGoal: goal });
      }
    }
    if (facts.skin && global.Skins?.open && scf.nextMove?.destination !== "skins") options.push({ id: "skins",
      title: "Change Your Look", detail: "You own another appearance ready to equip.", label: "OPEN SKINS" });
    var extras = options.slice(1);
    if (extras.length <= 2) return options;
    // Two secondary choices per three Hub visits; all eligible choices rotate in.
    var start = (Math.floor(Math.max(0, hubActivityVisit) / 3) * 2) % extras.length;
    return [options[0], extras[start], extras[(start + 1) % extras.length]];
  }
  function setHubSignalHeading(rotating) {
    // Change only the existing text node, preserving its decorative icon.
    var head = document.querySelector("#hubBack .ahn-signal-top > span");
    if (!head) return;
    var label = Array.from(head.childNodes).find(function (node) {
      return node.nodeType === 3 && /CURRENT SIGNAL|YOUR NEXT MOVE/.test(node.nodeValue || "");
    });
    if (label) label.nodeValue = rotating ? " YOUR NEXT MOVE" : " CURRENT SIGNAL";
  }

  function renderHub(scf) {
    if (typeof document === "undefined") return scf;
    ensureStyles();
    var hub = document.getElementById("hubBack");
    var root = ensureHubRoot();
    // Rendering is not authorization. Keep the confirmed card mounted while
    // pending; the tap handler independently validates before opening anything.
    if (returnPromise && returnReady && root?.hasChildNodes()) return scf;
    if (root?.querySelector(".ahs-activity-list") &&
        (hubActivityNavigation || returnPromise || (!returnReady && (hubActivityRetry || !scf)))) return scf;
    var continuation = returnRequested && returnReady && !returnPromise && scf
      ? continuityFrame(gatherInputs(), scf) : null;
    if (hub) hub.classList.toggle("is-story-return", !!continuation || (returnRequested && (!returnReady || !!returnPromise)));
    if (returnRequested && (!returnReady || returnPromise)) scf = null;
    if (hub) hub.classList.toggle("is-story-first-session", !!(scf && scf.hideHubGoal));
    if (hub) hub.classList.toggle("is-next-move", !!scf?.nextMove);
    if (!root) return scf;
    var factionHandoff = !!(scf && scf.id === "S-FS-FACTION-HANDOFF");
    var factionHandoffSeen = false;
    if (factionHandoff) {
      try { factionHandoffSeen = global.localStorage.getItem(fsHandoffSeenKey()) === "1"; } catch (_) {}
    }
    var arriving = !!(scf && scf.id !== lastArrivedId && (scf.id === "S-FS-WORLD" || (factionHandoff && !factionHandoffSeen)));
    if (scf) lastArrivedId = scf.id;
    if (!scf || (hub?.classList.contains("ah-command-v4") && scf.id === "S-FALLBACK")) {
      setHubSignalHeading(false);
      root.innerHTML = "";
      return scf;
    }
    if (scf.nextMove && !optionalHubNextMove(scf)) {
      setHubSignalHeading(false);
      var returnHook = scf.returnHook
        ? '<div class="ahs-story-kicker">WORLD OPEN</div>'
          + '<div class="ahs-story-situation">You know why the Pack exists. You\'ve seen what this world became.</div>'
          + '<div class="ahs-story-next">From here, you choose where to move. What you do next becomes part of the record.</div>'
          + '<div class="ahs-story-next">One signal is back. The network is still broken. Your next objective is already waiting. The Pack keeps moving.</div>'
          + '<div class="ahs-story-kicker" style="margin-top:12px">NEXT OBJECTIVE</div>'
          : '<div class="ahs-story-kicker">NEXT MOVE</div>';
      root.innerHTML = '<div class="ahs-story-card"><div class="ahs-story-pad">'
        + (scf.nextMove.spine || !hub?.classList.contains("ah-command-v4") ? returnHook : "")
        + '<div class="ahs-story-situation">' + esc(scf.situation) + '</div>'
        + '<div class="ahs-story-next">' + esc(scf.nextMove.receiptPending ? "Your result isn't confirmed yet. Open it to finish saving." : scf.why) + '</div>'
        + '<button type="button" class="ahs-story-go" data-next-move-go>' + esc(scf.goLabel) + '</button>'
        + '<button type="button" class="ahs-story-go" data-next-move-dismiss>Not now</button>'
        + '<small role="status" data-next-move-status></small></div></div>';
      if (scf.graduationHook) {
        try { global.FirstSessionSpine?.acknowledgeGraduation?.(); } catch (_) {}
      }
      var nextButton = root.querySelector("[data-next-move-go]");
      nextButton.onclick = async function () {
        nextButton.disabled = true;
        try {
          if (!await openNextMove(scf.nextMove.key)) {
            var status = root.querySelector("[data-next-move-status]");
            if (status) status.textContent = "Your next move changed. Check the current card.";
          }
        } catch (_) {
          var status = root.querySelector("[data-next-move-status]");
          if (status) status.textContent = "Could not open. Try again.";
        } finally { nextButton.disabled = false; }
      };
      root.querySelector("[data-next-move-dismiss]").onclick = function () {
        try { global.localStorage.setItem(NEXT_MOVE_DISMISSED_KEY, scf.nextMove.key); } catch (_) {}
        if (scf.nextMove.key === "tactical-first-attempt") global.GuidedNavigation?.dismiss("tactical");
        refreshHub("next_move_dismissed");
      };
      return scf;
    }
    var choices = hubActivityChoices(scf, gatherInputs());
    if (choices.length > 1 || (choices.length === 1 && (choices[0].id === "resume" || optionalHubNextMove(scf)))) {
      setHubSignalHeading(true);
      var statusText = root.querySelector("[data-activity-status]")?.textContent || "";
      var focusedRoute = root.contains(document.activeElement) ? document.activeElement.dataset?.activity : null;
      var renderKey = JSON.stringify(choices);
      var currentList = root.querySelector(".ahs-activity-list");
      // Availability refreshes can arrive repeatedly. Preserve touched/focused controls
      // if the server-confirmed options have not changed.
      if (currentList?.dataset.routes === renderKey) return scf;
      root.innerHTML = '<div class="ahs-story-card ahs-activity-card"><div class="ahs-story-pad">'
        + '<ul class="ahs-activity-list" aria-label="Available activities">'
        + choices.map(function (choice, index) {
          return '<li><button class="ahs-activity-go" type="button" data-activity="' + esc(choice.id)
            + '" aria-labelledby="ahs-activity-title-' + esc(choice.id) + '" aria-describedby="ahs-activity-detail-' + esc(choice.id) + '">'
            + '<span><strong id="ahs-activity-title-' + esc(choice.id) + '">' + esc(choice.title) + '</strong><small id="ahs-activity-detail-' + esc(choice.id) + '">'
            + esc(choice.detail) + '</small></span>'
            + ((index === 0 && choice.label && hub?.classList.contains("ah-command-v4"))
              ? '<span class="ah4-objective-action" aria-hidden="true">' + esc(choice.label) + ' ›</span>'
              : '<span class="ahs-route-arrow" aria-hidden="true">›</span>') + '</button></li>';
        }).join("")
        + '</ul><small role="status" data-activity-status></small></div></div>';
      root.querySelector(".ahs-activity-list").dataset.routes = renderKey;
      var buttons = Array.from(root.querySelectorAll("[data-activity]"));
      var status = root.querySelector("[data-activity-status]");
      status.textContent = statusText;
      for (var button of buttons) {
        if (button.dataset.activity === focusedRoute) button.focus({preventScroll:true});
        button.onclick = async function () {
          if (hubActivityNavigation) return;
          var selected = choices.find(item => item.id === this.dataset.activity);
          if (!selected) return;
          var nav = { visit: hubActivityVisit, tactical: false };
          hubActivityNavigation = nav;
          hubActivityRetry = false;
          this.setAttribute("data-opening", "true");
          status.textContent = openingLabel(selected);
          buttons.forEach(el => { el.disabled = true; });
          var message = "";
          try {
            // The strategic target is revalidated by the same canonical CTA refresh;
            // do not wait for unrelated inventory/quest discovery reads.
            var worldRoute = selected.target?.type === "world_objective";
            if (!await (worldRoute ? refreshReturn() : refreshReturnState(selected))) throw new Error("refresh");
            if (nav.visit !== hubActivityVisit || !hubVisible()) return;
            var freshInputs = gatherInputs(), fresh = resolve(freshInputs);
            var available = hubActivityChoices(fresh, freshInputs);
            if (!available.some(item => activityKey(item) === activityKey(selected)))
              throw new Error("changed");
            var result = false;
            if (selected.id === "canonical") {
              if (fresh.nextMove) result = await openConfirmedNextMove(fresh.nextMove, { fromHub: true });
              else if (fresh.id === "S-CAMPAIGN-MARK" && isMarkHandoffPending(campaignOf(freshInputs)))
                result = await continueConfirmedReturn(freshInputs, fresh);
              else result = await global.CTA?.openTarget?.(fresh.target, {confirmedStoryTarget:worldRoute});
            } else if (selected.id === "resume" || selected.id === "tactical") {
              nav.tactical = true;
              result = await global.Missions?.openTacticalOps?.({ hubActivity: true });
            } else {
              result = await global.ContextualDiscovery?.openDestination?.(selected.id, { fromHub: true, upgradeKey: selected.upgradeGoal?.key });
            }
            if (result === false) throw new Error("open");
          } catch (error) {
            hubActivityRetry = error.message !== "changed";
            message = error.message === "changed" ? "This route changed. Choose an available activity."
              : "Could not open this activity. Tap to try again.";
          } finally {
            hubActivityNavigation = null;
            buttons.forEach(el => { el.disabled = false; delete el.dataset.opening; });
            status.textContent = message;
            if (!hubActivityRetry && hubVisible()) {
              refreshHub("activity_finished");
              var currentStatus = root.querySelector("[data-activity-status]");
              if (currentStatus) currentStatus.textContent = message;
            }
          }
        };
      }
      return scf;
    }
    setHubSignalHeading(false);
    var storyLead = !!continuityFrame(gatherInputs(), scf);
    var compactObjective = hub?.classList.contains("ah-command-v4") && !scf.firstSession;
    var go = factionHandoff ? (scf.goLabel || "Pick Faction") : (continuation && !compactObjective ? "CONTINUE" : (scf.goLabel || scf.nextAction || "Go"));
    root.innerHTML = ""
      + "<div class=\"ahs-story-card" + (arriving ? " ahs-arrive" : "") + "\">"
      + "  <div class=\"ahs-story-pad\">"
      + (compactObjective || factionHandoff ? "" : "    <div class=\"ahs-story-kicker\">" + (continuation ? "CONTINUE THE SIGNAL" : "CURRENT SITUATION") + "</div>")
      + (continuation && continuation.lastBeat && (!factionHandoff || continuation.lastBeat !== scf.changed) ? "<div class=\"ahs-story-next\"><b>LAST:</b> " + esc(continuation.lastBeat) + "</div>" : "")
      + "    <div class=\"ahs-story-situation\">" + esc(scf.situation) + "</div>"
      + (factionHandoff && scf.changed ? "<div class=\"ahs-story-gain\">" + esc(scf.changed) + "</div>" : ((continuation && scf.changed) ? "<div class=\"ahs-story-next\"><b>NOW:</b> " + esc(scf.changed) + "</div>" : ""))
      + (compactObjective
        ? (scf.why && scf.why !== scf.situation ? '<div class="ahs-story-next">' + esc(scf.why) + '</div>' : "")
        : '    <div class="ahs-story-next"><b>NEXT:</b> ' + esc(scf.nextAction) + '</div>')
      + (scf.target
        ? "    <button type=\"button\" class=\"ahs-story-go\" data-story-go=\"1\">" + esc(go) + "</button>"
        : "")
      + "  </div>"
      + "</div>";
    if (factionHandoff && !factionHandoffSeen) {
      try { global.localStorage.setItem(fsHandoffSeenKey(), "1"); } catch (_) {}
    }
    var btn = root.querySelector("[data-story-go]");
    if (btn && scf.target) {
      btn.addEventListener("click", function onGo() {
        if (continuation || storyLead) {
          btn.disabled = true;
          continueReturn().catch(function () {}).finally(function () { btn.disabled = false; });
          return;
        }
        var pendingDirective = "";
        try {
          var campNow = campaignOf(gatherInputs());
          if (scf.id === "S-CAMPAIGN-MARK" && campNow.directive) pendingDirective = campNow.directive;
        } catch (_) {}
        try {
          if (global.CTA && typeof global.CTA.openTarget === "function") {
            Promise.resolve(global.CTA.openTarget(scf.target)).then(function (ok) {
              if (ok !== false && pendingDirective) consumeMarkHandoffAndCue(pendingDirective);
            });
            return;
          }
        } catch (_) {}
        if (scf.target && scf.target.action === "campaign" && global.Campaign && typeof global.Campaign.open === "function") {
          global.Campaign.open();
          if (pendingDirective) consumeMarkHandoffAndCue(pendingDirective);
        }
      });
    }
    return scf;
  }

  function refreshHub(reason) {
    var inputs = gatherInputs();
    var scf = resolve(inputs);
    if (!returnRequested || returnReady) rememberContinuity(inputs, scf);
    STATE.lastScf = scf;
    renderHub(scf);
    global.Missions?.refreshGuided();
    notifySubscribers(reason || "refresh");
    try { global.FtueContinuity?.sync?.({ reason: reason || "refresh" }); } catch (_) {}
    return scf;
  }

  function onCtaState() {
    syncReturnActor();
    refreshHub("cta");
    // Reuse the existing CTA polling cadence for the active mission. An expired
    // or settled mission must not survive indefinitely in a warm snapshot.
    if(!returnReady||returnPromise||missionPoll||!hubVisible())return;
    const inputs=gatherInputs(),kind=ctaKindOf(ctaPrimary(inputs));
    if(!global.Missions?.nextMoveObjective?.(nextMoveState.mission)&&!/mission_/.test(kind))return;
    const actor=requestActor(),epoch=returnEpoch,api=global.S?.apiPost||global.apiPost;
    if(!actor||typeof api!=="function")return;
    const failed=err=>{if(actor!==requestActor()||epoch!==returnEpoch)return;if([401,403].includes(err?.status)){nextMoveState.mission=null;lastAdaptiveContext=null;}else nextMoveState.missionStale=!!nextMoveState.mission;refreshHub("mission_poll_status");};
    const p=Promise.resolve().then(()=>api("/webapp/missions/state",{})).then(out=>{if(!validMissionState(out)){failed(out);return;}if(actor===requestActor()&&epoch===returnEpoch)observeNextMove("/webapp/missions/state",out);},failed).finally(()=>{if(missionPoll===p)missionPoll=null;});
    missionPoll=p;
  }

  function onCampaignState() {
    var scf = resolve(gatherInputs());
    STATE.lastScf = scf;
    if (!returnRequested || returnReady) rememberContinuity(gatherInputs(), scf);
    try {
      if (global.CTA && typeof global.CTA.applyStoryPrimary === "function" && shouldReplaceOnboardingPrimary(scf, ctaKindOf(ctaPrimary(gatherInputs())))) {
        global.CTA.applyStoryPrimary(campaignIncomingPrimary());
      }
    } catch (_) {}
    renderHub(scf);
    notifySubscribers("campaign");
    return scf;
  }

  function init() {
    if (STATE.inited) {
      refreshHub("init_reentry");
      return API;
    }
    STATE.inited = true;
    returnRequested = !!readContinuity();
    try {
      if (global.CTA && typeof global.CTA.subscribe === "function") {
        global.CTA.subscribe(function () { onCtaState(); }, { emitCurrent: true });
      }
    } catch (_) {}
    var hub = typeof document !== "undefined" && document.getElementById("hubBack");
    var hubWasOpen = false;
    function onHubReturn() {
      var open = !!(hub && hub.getClientRects().length && document.visibilityState !== "hidden");
      if (open && !hubWasOpen) {
        hubActivityVisit += 1;
        void refreshReturn();
      }
      hubWasOpen = open;
    }
    if (hub && typeof MutationObserver !== "undefined") {
      new MutationObserver(onHubReturn).observe(hub, { attributes: true, attributeFilter: ["style", "data-open"] });
      document.addEventListener("visibilitychange", onHubReturn);
      global.addEventListener("pageshow", onHubReturn);
      onHubReturn();
    }
    try {
      global.addEventListener("ah:campaign-state-accepted", function () { onCampaignState(); });
      global.addEventListener("ah:session-state-changed",function(){syncReturnActor();});
    } catch (_) {}
    refreshHub("init");
    if (returnRequested) refreshReturn();
    return API;
  }

  function contextualDiscoveryReady() {
    if (!returnReady || returnPromise) return false;
    var inputs = gatherInputs(), scf = resolve(inputs), camp = campaignOf(inputs);
    if (scf.nextMove) return false;
    if (!inputs.cta || !inputs.campaign || !inputs.tutorial) return false;
    if (continuityFrame(inputs, scf) || isMarkHandoffPending(camp)) return false;
    if (scf.firstSession || scf.hideHubGoal || scf.lockedBrief || scf.id === "S-TO-DISCOVERY") return false;
    if (ONBOARDING_CTA_KINDS[scf.ctaKind]) return false;
    return !/(?:mission_(?:ready|running|active)|siege_running|bloodmoon_live|handoff|first_signal|campaign_incoming)/i.test(scf.ctaKind || "");
  }

  var API = {
    observeNextMove: observeNextMove,
    openNextMove: openNextMove,
    validatedHubTacticalEntry: validatedHubTacticalEntry,
    hubObjectiveIssue: function () { syncReturnActor(); return returnIssue; },
    // Read-only adaptive Home classification; existing CTA owns execution.
    hubAdaptiveContext: function () {
      syncReturnActor();
      if(!returnReady||returnIssue==="session")return {confirmed:false};
      if(returnPromise||returnIssue||global.navigator?.onLine===false){
        if(lastAdaptiveContext)return {...lastAdaptiveContext,freshness:returnIssue||global.navigator?.onLine===false?"stale":"refreshing"};
        return {confirmed:false};
      }
      var scf = STATE.lastScf, inputs = gatherInputs();
      const remember=value=>(lastAdaptiveContext=value,value);
      if (scf?.target && (scf.firstSession || ONBOARDING_CTA_KINDS[scf.ctaKind] || scf.nextMove?.spine || scf.nextMove?.receiptPending || continuityFrame(inputs,scf)))
        return remember({confirmed:true,kind:"onboarding",title:scf.situation,detail:scf.why,label:scf.goLabel||scf.nextAction||"Continue"});
      if ((nextMoveState.foundation ? acceptedTacticalRun() : tacticalOf(inputs).saved) && global.Missions?.tacticalAccess?.(inputs))
        return remember({confirmed:true,kind:"resume",destination:"tactical",title:"Resume your operation",detail:"Your squad and mission are saved.",label:"Review operation",...(nextMoveState.foundationStale?{freshness:"stale"}:{})});
      var mission=global.Missions?.nextMoveObjective?.(nextMoveState.mission);
      if (mission) return remember({confirmed:true,kind:"resume",destination:"missions",title:mission.title,detail:mission.reason,label:mission.action,...(nextMoveState.missionStale?{freshness:"stale"}:{})});
      if (scf?.ctaKind==="bloodmoon_live" && scf.target?.type==="bloodmoon")
        return remember({confirmed:true,kind:"lunar",title:scf.situation,detail:scf.why,label:scf.goLabel||scf.nextAction||"View Tower"});
      return remember({confirmed:true,world:scf?.target?.type==="world_objective"?{sector:scf.target.sector,kind:scf.target.kind}:null});
    },
    hubObjectiveState: function () {
      syncReturnActor();
      if (!returnReady || returnPromise) return "unknown";
      var scf = STATE.lastScf;
      return scf?.target && scf.id !== "S-FALLBACK" ? "ready" : "none";
    },
    openAdaptiveObjective: async function (kind, stillCurrent) {
      const owner=requestActor();
      if (!owner || !await refreshReturn() || owner!==requestActor() || !stillCurrent?.()) return false;
      const inputs=gatherInputs(), scf=resolve(inputs);
      if (!scf?.target || API.hubAdaptiveContext().kind!==kind) return false;
      if(scf.nextMove) return openNextMove(scf.nextMove.key);
      if(continuityFrame(inputs,scf)) return continueConfirmedReturn(inputs,scf);
      return global.CTA.openTarget(scf.target);
    },
    openAdaptiveResume: async function (destination, stillCurrent) {
      syncReturnActor();
      const owner=requestActor(),epoch=returnEpoch;
      if(!owner||!stillCurrent?.()||!hubVisible())return false;
      if(destination==="missions"){
        // A timed mission is independent of Tactical Ops availability. Read
        // its actual authority and reject disappearance or a different mission.
        const expected=global.Missions?.nextMoveObjective?.(nextMoveState.mission);
        const api=global.S?.apiPost||global.apiPost;
        if(!expected||typeof api!=="function")return false;
        let out;try{out=await api("/webapp/missions/state",{});}catch(_){return false;}
        if(owner!==requestActor()||epoch!==returnEpoch||!stillCurrent?.()||!hubVisible()||!validMissionState(out))return false;
        observeNextMove("/webapp/missions/state",out);
        const actual=global.Missions?.nextMoveObjective?.(out);
        if(!actual||actual.key.replace(/:(READY|RUNNING)$/,"")!==expected.key.replace(/:(READY|RUNNING)$/,""))return false;
        return global.CTA.openTarget({type:"missions"});
      }
      if(!await refreshReturnState({id:"resume"})||owner!==requestActor()||epoch!==returnEpoch||!stillCurrent?.()||!hubVisible())return false;
      if(destination!=="tactical" || !acceptedTacticalRun() || !global.Missions?.tacticalAccess?.(gatherInputs())) return false;
      return global.Missions.openTacticalOps({hubActivity:true});
    },
    // Home-only, read-only next reward cue from a server-confirmed Field Ops opportunity.
    // Amounts remain in War Table/receipt, so a changed economy cannot stale this label.
    getHomeTacticalCue: function () {
      syncReturnActor();
      if (!returnReady || returnPromise || returnIssue || nextMoveState.foundationStale || acceptedTacticalRun()) return "";
      const f = nextMoveState.foundation, field = f?.fieldOps, board = field?.board;
      const mission = "field-relay-recovery";
      const supply = field?.firstRecoverySupplyMissionId === mission || field?.firstUpgradeSupplyMissionId === mission;
      const authority = (f?.operationAuthority?.version === 1 && Array.isArray(f.operationAuthority.missionIds) &&
        f.operationAuthority.missionIds.includes(mission)) || f?.vnextStartAvailable === true;
      if (f?.completed === true && supply && authority && board?.reportVersion === 3 &&
          Number.isFinite(board.nextRotationAt) && board.nextRotationAt * 1000 > Date.now() &&
          global.Missions?.tacticalAccess?.(gatherInputs())) return "Relay Recovery · first supply available";
      return API.getHubTacticalContext();
    },
    getHubTacticalContext: function () {
      if (!returnReady || returnPromise) return "";
      if (acceptedTacticalRun()) return "Saved operation ready to resume";
      var chapter = nextMoveState.foundation?.tacticalChapter;
      if (chapter?.status === "COMPLETED") return "Campaign chapter completed";
      if (chapter?.status !== "ACTIVE" || !Array.isArray(chapter.completedMissionIds)) return "";
      var cleared = new Set(chapter.completedMissionIds.filter(function (id) { return typeof id === "string" && !!id; })).size;
      return cleared ? cleared + (cleared === 1 ? " chapter mission cleared" : " chapter missions cleared") : "Campaign chapter active";
    },
    resolveNextMove: resolveNextMove,
    contextualDiscoveryReady: contextualDiscoveryReady,
    resolve: resolve,
    continuityFrame: continuityFrame,
    refreshReturn: refreshReturn,
    continueReturn: continueReturn,
    consumeTacticalDiscovery: consumeTacticalDiscovery,
    shouldReplaceOnboardingPrimary: shouldReplaceOnboardingPrimary,
    campaignIncomingPrimary: campaignIncomingPrimary,
    markContinuePrimaryFromScf: markContinuePrimaryFromScf,
    markHandoffConsumed: markHandoffConsumed,
    isMarkHandoffPending: isMarkHandoffPending,
    returnLineFor: returnLineFor,
    consumeMarkHandoffAndCue: consumeMarkHandoffAndCue,
    campaignEligible: campaignEligible,
    gatherInputs: gatherInputs,
    refreshHub: refreshHub,
    onCtaState: onCtaState,
    onCampaignState: onCampaignState,
    subscribe: subscribe,
    getState: function getState() { return STATE.lastScf; },
    init: init
  };

  if (global) global.StoryDelivery = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
