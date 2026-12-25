// Tiled JSON encounter runtime for Relay Frontier. Reuses Phaser 4.2.1,
// RF02 actors, Frontier FX, and the existing mobile/keyboard control contract.
(function (w) {
  "use strict";
  const C = w.AlphaSectorCombatConfig, A = w.AlphaRelayFringeActors;
  const Loader = () => w.AlphaRelayFrontierTiledLoader;
  const SKILLS = ["alpha-strike", "alpha-rend", "alpha-howl"];
  const LABELS = ["Strike", "Rend", "Howl"];
  const ICONS = ["hud_attack_slash_icon.png", "hud_attack_slash_icon.png", "hud_howl_signal_icon.png"];
  const FX_PREF = "ah.rf.presentation.v1";
  const preferFull = () => { try { return w.localStorage.getItem(FX_PREF) === "full"; } catch (_) { return false; } };
  const live = s => A.enemyChildren(s).filter(e => e.active && !e.ah.dead);
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) <= r;
  const skillValues = ranks => Object.freeze({ strikeRange: 86 + ranks[0] * 12, rendTicks: 3 + ranks[1], howlMs: 6000 - ranks[2] * 650 });

  let pendingSpec = null;
  function preload(s) {
    s.rfTiledSpec = pendingSpec;
    A.preloadCombat(s);
    const spec = s.rfTiledSpec;
    for (const key of spec?.textures || []) {
      const url = spec.textureUrls[key];
      if (url) s.load.image(key, url);
    }
  }

  const CSS = `
  .rf-tiled {position:absolute;inset:0;pointer-events:none;font:600 13px/1.24 system-ui;color:#e2f3fc}
  .rf-tiled *{box-sizing:border-box}
  .rf-tiled button{pointer-events:auto;touch-action:none;color:#e9f9ff;background:#112d3fef;border:1px solid #54819b;border-radius:8px;font:inherit;min-height:44px;padding:6px 8px}
  .rf-tiled button:focus-visible{outline:2px solid #a3edff;outline-offset:2px}
  .rf-tiled button:disabled{opacity:.55}
  .rf-tiled .rf-meta{position:absolute;inset:8px 10px auto;padding:8px 10px;border:1px solid #386278;background:#081925e8;border-radius:8px;display:grid;gap:4px}
  .rf-tiled .rf-meta strong{font-size:15px;color:#ddfaff}
  .rf-tiled .rf-line{display:flex;justify-content:space-between;gap:8px}
  .rf-tiled .rf-meta .rf-options{display:flex;gap:4px;margin:-6px -4px -4px 0;flex:none}
  .rf-tiled .rf-meta .rf-options button{min-height:44px;min-width:44px;padding:2px 6px;font-size:10px}
  .rf-tiled .rf-meta small{color:#a9c7d9;font-size:11px}
  .rf-tiled .rf-meta progress{width:100%;height:7px;accent-color:#65dbef;display:block}
  .rf-tiled .rf-controls{position:absolute;inset:auto 10px max(14px,env(safe-area-inset-bottom)) 10px;display:flex;align-items:end;justify-content:space-between;gap:4px}
  .rf-tiled .rf-stick{display:grid;place-items:center;position:relative;width:72px;height:72px;padding:0;border-radius:50%;background:#123347ca;flex:none}
  .rf-tiled .rf-thumb{width:30px;height:30px;border-radius:50%;background:#84d8ee98;pointer-events:none}
  .rf-tiled .rf-skills{display:flex;align-items:end;gap:4px}
  .rf-tiled .rf-skills button{display:grid;align-content:center;min-width:60px;font-size:10px;min-height:58px;justify-items:center;position:relative;overflow:hidden}
  .rf-tiled .rf-skills img{width:24px;height:22px;object-fit:contain;pointer-events:none}
  .rf-tiled .rf-choice{position:absolute;inset:0;pointer-events:auto;display:grid;place-items:center;background:#051019a8;padding:14px;overflow:auto}
  .rf-tiled [hidden]{display:none!important}
  .rf-tiled .rf-card{width:min(360px,100%);padding:14px;border-radius:11px;border:1px solid #54819b;background:#0b1c2af5;display:grid;gap:10px}
  .rf-tiled .rf-card strong{font-size:19px}
  `;

  function createUI(s, ctx) {
    const style = document.createElement("style"); style.textContent = CSS;
    const ui = document.createElement("div"); ui.className = "rf-tiled";
    ui.innerHTML = `<section class="rf-meta"><div class="rf-line"><strong data-rf-stage></strong><div class="rf-options"><button type="button" data-fx aria-pressed="false" aria-label="Full combat effects">FX: Lite</button><button type="button" data-sound aria-pressed="true" aria-label="Combat sound">Sound on</button></div></div>
      <div class="rf-line"><span data-rf-goal></span><span data-rf-hp></span></div><progress aria-label="Health"></progress>
      <small data-rf-tip></small></section><div class="rf-controls"><button class="rf-stick" type="button" aria-label="Move"><span class="rf-thumb"></span></button>
      <div class="rf-skills">${LABELS.map((name, i) => `<button type="button" data-skill="${i}"><img alt="" src="/assets/world_exploration/relay_fringe_01/ui/${ICONS[i]}"><span>${name}</span><small></small></button>`).join("")}</div></div>
      <div class="rf-choice" hidden><section class="rf-card" aria-live="polite"></section></div>`;
    ctx.mount.querySelector("[data-action-sector-seal]").textContent = "TILED";
    ctx.mount.querySelector(".ah-exploration-room__stage").append(style, ui);
    const control = new AbortController(), opts = { signal: control.signal };
    const stick = ui.querySelector(".rf-stick"), thumb = stick.firstElementChild;
    const q = sel => ui.querySelector(sel);
    const fxButton = q("[data-fx]");
    function syncFX() {
      const lite = s.rfFx?.isLite() ?? s.rfLite;
      fxButton.textContent = lite ? "FX: Lite" : "FX: Full";
      fxButton.setAttribute("aria-pressed", String(!s.rfLite));
    }
    syncFX();
    let pointer = null, sx = 0, sy = 0;
    const keys = new Set();
    const reset = () => { pointer = null; sx = sy = 0; keys.clear(); thumb.style.transform = ""; s.ahPlayer.body.setVelocity(0, 0); };
    function move(e) {
      if (e.pointerId !== pointer) return;
      const rect = stick.getBoundingClientRect();
      let x = e.clientX - rect.left - rect.width / 2, y = e.clientY - rect.top - rect.height / 2;
      const d = Math.hypot(x, y);
      if (d > 25) { x *= 25 / d; y *= 25 / d; }
      sx = x / 25; sy = y / 25; thumb.style.transform = `translate(${x}px,${y}px)`;
    }
    stick.addEventListener("pointerdown", e => {
      if (pointer !== null || s.rf.status !== "active") return;
      e.preventDefault(); pointer = e.pointerId; stick.setPointerCapture(e.pointerId); move(e);
    }, opts);
    stick.addEventListener("pointermove", move, opts);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) stick.addEventListener(name, e => {
      if (pointer === e.pointerId) { pointer = null; sx = sy = 0; thumb.style.transform = ""; }
    }, opts);
    const bindings = { f: 0, g: 1, h: 2, "1": 0, "2": 1, "3": 2 };
    const nav = ["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"];
    w.addEventListener("keydown", e => {
      const key = e.key.toLowerCase();
      if (key === "escape") { e.preventDefault(); void ctx.close(); return; }
      if (nav.includes(key)) { e.preventDefault(); keys.add(key); }
      if (Object.hasOwn(bindings, key) && !e.repeat) { e.preventDefault(); cast(s, bindings[key]); }
    }, opts);
    w.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()), opts);
    w.addEventListener("blur", reset, opts);
    document.addEventListener("visibilitychange", () => {
      reset();
      if (document.hidden) s.physics.world.pause();
      else s.physics.world.resume();
    }, opts);
    ui.addEventListener("click", e => {
      const btn = e.target.closest("button"); if (!btn) return;
      if (btn.hasAttribute("data-fx")) {
        s.rfLite = !s.rfLite;
        try { w.localStorage.setItem(FX_PREF, s.rfLite ? "lite" : "full"); } catch (_) {}
        s.rfFx?.changeQuality(); syncFX(); return;
      }
      if (btn.hasAttribute("data-sound")) {
        const enable = btn.getAttribute("aria-pressed") !== "true";
        btn.setAttribute("aria-pressed", String(enable)); btn.textContent = enable ? "Sound on" : "Sound off";
        s.rfFx?.setVolume(enable ? .22 : 0); return;
      }
      if (btn.hasAttribute("data-skill")) cast(s, Number(btn.dataset.skill));
      if (btn.hasAttribute("data-retry") && ["failed", "complete"].includes(s.rf.status)) restart(s);
      if (btn.hasAttribute("data-exit")) void ctx.close();
    }, opts);
    s.rfControls = {
      reset, dispose: () => control.abort(),
      axes: () => [
        sx + Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft")),
        sy + Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup")),
      ],
      ui, q, stage: q("[data-rf-stage]"), goal: q("[data-rf-goal]"), hp: q("[data-rf-hp]"),
      tip: q("[data-rf-tip]"), meter: q("progress"), choice: q(".rf-choice"), card: q(".rf-card"),
      skill: [...ui.querySelectorAll("[data-skill]")],
    };
  }

  function copy(el, value) { if (el && el.textContent !== value) el.textContent = value; }
  function drawUI(s, force = false) {
    if (!s.rfControls || (!force && s.rf.clock < (s.rfUiAt || 0))) return;
    const r = s.rf, d = s.rfControls, spec = s.rfTiledSpec;
    s.rfUiAt = r.clock + 90;
    copy(d.stage, spec.name);
    copy(d.goal, r.status === "active" ? `${r.remaining} hostile${r.remaining === 1 ? "" : "s"}` : spec.goal);
    copy(d.hp, `HP ${r.hp}/${r.build.combat.maxHp}`);
    d.meter.max = r.build.combat.maxHp; d.meter.value = r.hp;
    copy(d.tip, r.note && r.clock < r.noteUntil ? r.note : spec.tip);
    d.skill.forEach((button, i) => {
      const ms = Math.max(0, r.ready[i] - r.clock);
      button.disabled = !!ms || r.status !== "active";
      copy(button.lastElementChild, ms > 0 ? (ms / 1000).toFixed(1) + "s" : "Ready");
    });
  }

  function showMenu(s) {
    const r = s.rf, d = s.rfControls; d.reset(); d.choice.hidden = false;
    d.card.innerHTML = `<strong>${r.status === "complete" ? "Encounter secured" : "Encounter ended"}</strong>
      <small>${r.status === "complete" ? "All authored waves cleared." : "Alpha was downed."}</small>
      <button data-retry type="button">Run again</button><button data-exit type="button">Return</button>`;
    d.card.querySelector("button")?.focus();
    drawUI(s, true);
  }

  function disposeWorld(s) {
    s.rfFx?.clear();
    C.clearHowlBurstState(s, false);
    A.clearCombatFx(s);
    s.ahProjectiles.clear(true, true);
    A.enemyChildren(s).forEach(e => { s.tweens.killTweensOf(e); A.destroyActorShadow(e); });
    s.ahEnemies.clear(true, true);
    for (const item of s.rfArt || []) item.destroy();
    s.rfArt = [];
    s.ahBlockers?.clear(true, true);
    s.rfGraphics?.clear(); s.rfWarnings?.clear();
  }

  function addSolid(s, blocker) {
    const body = s.add.rectangle(blocker.x, blocker.y, blocker.w, blocker.h, 0x1a3344, 0.001);
    s.physics.add.existing(body, true);
    s.ahBlockers.add(body);
    s.rfArt.push(body);
    return body;
  }

  function dress(s) {
    const spec = s.rfTiledSpec, add = o => s.rfArt.push(o);
    add(s.add.rectangle(spec.world.width / 2, spec.world.height / 2, spec.world.width, spec.world.height, 0x0b1924).setStrokeStyle(5, spec.tint, .35).setDepth(-1));
    for (const floor of spec.floors) {
      const img = s.add.image(floor.x, floor.y, floor.key).setDisplaySize(floor.w, floor.h).setDepth(floor.depth).setAlpha(floor.alpha);
      if (floor.tint != null) img.setTint(floor.tint);
      add(img);
    }
    const light = s.add.graphics().setDepth(1.5); add(light);
    const nodes = spec.lights.length ? spec.lights : spec.props.filter(p => p.role === "generator" || p.role === "emitter").map(p => [p.x, p.y]);
    for (const [x, y] of nodes) {
      light.fillStyle(spec.ambience, .07).fillEllipse(x, y, 111, 41);
      light.fillStyle(spec.ambience, .065).fillEllipse(x, y, 70, 26);
    }
    s.rfFx?.ambience(0, spec.ambience, nodes);
    for (const prop of spec.props) {
      const img = s.add.image(prop.x, prop.y, prop.key).setDisplaySize(prop.w, prop.h).setDepth(prop.depth).setAlpha(prop.alpha);
      if (prop.rotation) img.setRotation(prop.rotation);
      add(img);
    }
    for (const hazard of spec.hazards) {
      add(s.add.rectangle(hazard.x + hazard.w / 2, hazard.y + hazard.h / 2, hazard.w, hazard.h, hazard.color, .13).setDepth(5).setStrokeStyle(2, hazard.color, .33));
    }
    for (const blocker of spec.blockers) addSolid(s, blocker);
  }

  function spawnEnemy(s, row) {
    const e = A.spawn(s, [row.x, row.y, row.type, 1], { id: s.rfTiledSpec.id });
    e.ah.hp = e.ah.maxHp = row.hp; e.ah.damage = row.damage;
    if (row.type === "sentinel") e.ah.recoveryMs += 390;
    if (e.setScale) e.setScale(e.scaleX * 1.19);
    e.ah.next = s.rf.clock + (row.delayMs || 800);
    e.ah.until = s.rf.clock + 700;
    e.ah.wave = row.wave;
    s.physics.add.collider(e, s.ahBlockers);
    return e;
  }

  function waveReady(s, wave) {
    const r = s.rf, spec = s.rfTiledSpec;
    const rule = spec.waves.find(item => item.wave === wave) || spec.enemies.find(item => item.wave === wave);
    const when = rule?.spawnWhen || (wave === 0 ? "start" : "previous_cleared");
    if (when === "start") return true;
    if (when === "elapsed") return r.clock - r.started >= (rule.elapsedMs || 0);
    if (when === "previous_cleared") {
      const prev = rule.afterWave || wave - 1;
      return r.spawnedWaves.has(prev) && !live(s).some(e => e.ah.wave === prev);
    }
    return false;
  }

  function spawnDueWaves(s) {
    const r = s.rf, spec = s.rfTiledSpec;
    const waves = [...new Set(spec.enemies.map(row => row.wave))].sort((a, b) => a - b);
    for (const wave of waves) {
      if (r.spawnedWaves.has(wave) || !waveReady(s, wave)) continue;
      r.spawnedWaves.add(wave);
      for (const row of spec.enemies.filter(item => item.wave === wave)) spawnEnemy(s, row);
      const note = spec.waves.find(item => item.wave === wave)?.note;
      if (note) { r.note = note; r.noteUntil = r.clock + 1250; }
    }
    r.remaining = spec.enemies.length - r.killed;
  }

  function startEncounter(s) {
    const spec = s.rfTiledSpec, r = s.rf;
    disposeWorld(s);
    dress(s);
    s.ahPlayer.body.reset(spec.world.spawn.x, spec.world.spawn.y); A.syncActorShadow(s.ahPlayer);
    s.cameras.main.centerOn(s.ahPlayer.x, s.ahPlayer.y);
    if (!(s.rfFx?.isLite() ?? s.rfLite)) s.cameras.main.fadeIn(175, 4, 10, 16);
    r.clock = 0; r.started = 0; r.killed = 0; r.remaining = spec.enemies.length;
    r.spawnedWaves = new Set(); r.status = "active"; r.note = ""; r.ready = [0, 0, 0];
    r.hazardState = {};
    spawnDueWaves(s);
    s.rfControls.reset(); s.rfControls.choice.hidden = true;
    drawUI(s, true);
  }

  function restart(s) {
    s.rf.hp = s.rf.build.combat.maxHp;
    s.ahPlayer.clearTint?.();
    startEncounter(s);
  }

  function note(s, msg) { s.rf.note = msg; s.rf.noteUntil = s.rf.clock + 1250; drawUI(s, true); }

  function hitPlayer(s, base, projectile = false, incoming = Math.PI / 2) {
    const r = s.rf; if (r.status !== "active") return;
    const damage = C.incomingPlayerDamage(base, r.build.combat);
    r.hp = Math.max(0, r.hp - Math.max(1, Math.round(damage)));
    s.ahPlayer.setTint?.(0xff8298); s.rfHurtUntil = r.clock + 100;
    s.rfFx?.hurt(s.ahPlayer, incoming);
    if (projectile) A.showProjectileImpact(s, s.ahPlayer.x, s.ahPlayer.y);
    if (!r.hp) { r.status = "failed"; showMenu(s); }
    drawUI(s, true);
  }

  function hit(s, e, damage, source) {
    const r = s.rf;
    if (!e?.active || e.ah.dead || r.status !== "active") return false;
    if (e.ah.type === "sentinel" && e.ah.state !== "recovery" && source !== "bleed") {
      A.showSentinelBlock(s, e); note(s, "Shield up · dodge the charge"); return false;
    }
    const actual = Math.min(e.ah.hp, damage);
    e.ah.hp -= actual;
    s.rfFx?.hit(source, e, s.ahPlayer, !e.ah.hp);
    if (source !== "bleed") {
      A.flashEnemy(s, e);
      if (s.rfFx && source === "strike" && !(s.rfFx?.isLite() ?? s.rfLite)) A.showMeleeHit(s, e, e.x - s.ahPlayer.x, e.y - s.ahPlayer.y);
    }
    A.showCombatNumber(s, e.x, e.y, (source === "bleed" ? "Bleed " : "") + actual,
      source === "bleed" ? "#ff839d" : source === "rend" ? "#ffe2bd" : source === "howl" ? "#d7cdff" : "#eafaff",
      source === "rend" ? "16px" : source === "bleed" ? "11px" : "14px");
    if (!e.ah.hp) {
      e.ah.dead = true; e.body.setVelocity(0, 0); e.body.enable = false;
      A.showDeathBurst(s, e);
      s.tweens.add({ targets: e, alpha: 0, duration: 180, onComplete: () => { A.destroyActorShadow(e); e.destroy(); } });
      r.killed++;
      spawnDueWaves(s);
      if (r.killed >= s.rfTiledSpec.enemies.length && live(s).length === 0) {
        r.status = "complete"; s.rfControls.reset(); s.ahProjectiles.clear(true, true); showMenu(s);
      }
      drawUI(s, true);
    }
    return true;
  }

  function cast(s, index) {
    const r = s.rf, c = r.build.combat, k = r.build.skills, time = r.clock, p = s.ahPlayer;
    if (r.status !== "active" || !SKILLS[index] || time < r.ready[index] || document.hidden) return;
    if (index === 2) {
      s.rfAttackUntil = time + 160;
      const out = C.triggerHowlBurst(s, time, (sc, e, d) => hit(sc, e, d, "howl"), { cooldownMs: k.howlMs, showVfx: !s.rfFx, damage: Math.round(4 + c.howlDamage * .44) });
      if (out.activated) { s.rfFx?.cast("howl", p, 0, C.HOWL_BURST.radius); r.ready[index] = time + k.howlMs; drawUI(s, true); }
      return;
    }
    const range = index === 0 ? k.strikeRange : 104;
    s.rfAttackUntil = time + (index === 0 ? 130 : 235); r.ready[index] = time + (index === 0 ? 370 : 2600);
    const targets = live(s).filter(e => near(p, e, range)).sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y));
    const target = targets[0], facing = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.ahDirection] || [0, -1];
    const aim = target || { x: p.x + facing[0] * range, y: p.y + facing[1] * range };
    A.animateActor(p, "rf02-player", aim.x - p.x, aim.y - p.y, false); if (!s.rfFx) A.showSlash(s, aim);
    s.rfFx?.cast(index === 0 ? "strike" : "rend", p, Math.atan2(aim.y - p.y, aim.x - p.x), range);
    if (target) {
      const power = 4 + c.meleeDamage * .43;
      if (hit(s, target, Math.round(power * (index === 0 ? 1 : 1.35)), index === 0 ? "strike" : "rend") && index === 1 && !target.ah.dead)
        target.ah.bleed = { next: time + 1000, left: k.rendTicks, damage: Math.max(2, Math.round(power * .23)) };
    }
    drawUI(s, true);
  }

  function updateHazards(s) {
    const r = s.rf, spec = s.rfTiledSpec, fx = s.rfGraphics, p = s.ahPlayer;
    if (!spec.hazards.length) { fx.clear(); return; }
    const groups = new Map();
    for (const hazard of spec.hazards) {
      const list = groups.get(hazard.cycleGroup) || [];
      list.push(hazard); groups.set(hazard.cycleGroup, list);
    }
    fx.clear();
    for (const [group, lanes] of groups) {
      const state = r.hazardState[group] || (r.hazardState[group] = { index: 0, phase: 0, nextAt: lanes[0].startDelayMs });
      const lane = lanes[state.index % lanes.length];
      if (r.clock >= state.nextAt) {
        if (state.phase === 0) { state.phase = 1; state.nextAt = r.clock + lane.telegraphMs; }
        else if (state.phase === 1) {
          state.phase = 2; state.nextAt = r.clock + lane.activeMs;
          if (p.x > lane.x && p.x < lane.x + lane.w && p.y > lane.y && p.y < lane.y + lane.h) hitPlayer(s, lane.damage);
        } else { state.phase = 0; state.nextAt = r.clock + lane.idleMs; state.index = (state.index + 1) % lanes.length; }
      }
      if (state.phase === 1) {
        fx.fillStyle(0xd69048, .22).fillRect(lane.x, lane.y, lane.w, lane.h).lineStyle(4, 0xffb867, .9).strokeRect(lane.x, lane.y, lane.w, lane.h);
      } else if (state.phase === 2) {
        fx.fillStyle(0x86e9ff, .36).fillRect(lane.x, lane.y, lane.w, lane.h).lineStyle(4, 0xaef8ff, 1).strokeRect(lane.x, lane.y, lane.w, lane.h);
      }
    }
  }

  const runtimes = new Map();
  function runtimeFor(spec) {
    const id = spec.id;
    if (runtimes.has(id)) return runtimes.get(id);
    const runtime = w.AlphaActionSectorRuntime.create({
      sectorId: "relay_frontier_tiled_" + id,
      displayName: spec.name,
      kicker: "TILED ENCOUNTER",
      hud: false,
      startupTimeout: 18000,
      preloadScene: preload,
      createScene(s, ctx) {
        s.rfClosed = false;
        s.rfTiledSpec = spec;
        s.rfLite = !preferFull();
        s.ahBlockers = s.physics.add.staticGroup();
        A.makePlayer(s, spec.world);
        if (s.ahPlayer.setScale) s.ahPlayer.setScale(s.ahPlayer.scaleX * 1.23);
        s.rfFx = w.AlphaRelayFrontierFX?.create(s);
        s.ahEnemies = s.physics.add.group({ collideWorldBounds: true });
        s.ahProjectiles = s.physics.add.group();
        s.physics.add.collider(s.ahPlayer, s.ahEnemies);
        s.physics.add.collider(s.ahProjectiles, s.ahBlockers, projectile => projectile?.destroy?.());
        s.physics.add.overlap(s.ahPlayer, s.ahProjectiles, (_, b) => {
          if (b.active) {
            const damage = b.ahDamage, velocity = b.body.velocity, incoming = Math.atan2(velocity.y, velocity.x);
            b.destroy(); hitPlayer(s, damage, true, incoming);
          }
        });
        s.rfGraphics = s.add.graphics().setDepth(12);
        s.rfWarnings = s.add.graphics().setDepth(27);
        const cam = s.cameras.main;
        const frame = () => { cam.setZoom(clamp((s.scale.width - 18) / 490, .63, 1.18)); };
        s.rfResize = frame; s.scale.on("resize", frame); frame();
        cam.setBounds(0, 0, spec.world.width, spec.world.height).startFollow(s.ahPlayer, true, .17, .17);
        const combat = C.makeRunCombatSnapshot(ctx.combatProfile);
        s.rf = { hp: combat.maxHp, build: { combat, skills: skillValues([0, 0, 0]) }, ready: [0, 0, 0], clock: 0, status: "active", killed: 0, remaining: spec.enemies.length, spawnedWaves: new Set(), hazardState: {} };
        s.ahRun = { combatSnapshot: combat, threatSnapshot: C.makeRunThreatSnapshot("standard"), runId: spec.id };
        s.ahNextHowlAt = 0; s.rfHurtUntil = 0; s.rfAttackUntil = 0;
        createUI(s, ctx); startEncounter(s);
      },
      updateScene(s, _, dt) {
        const r = s.rf;
        if (!r || document.hidden || s.rfClosed) return;
        if (r.status !== "active") return;
        r.clock += Math.min(45, Math.max(0, dt || 0));
        spawnDueWaves(s);
        const p = s.ahPlayer, [x, y] = s.rfControls.axes(), len = Math.hypot(x, y);
        const speed = 220 / Math.max(1, len);
        p.body.setVelocity(x * speed, y * speed);
        if (r.clock >= (s.rfAttackUntil || 0)) A.animateActor(p, "rf02-player", x * speed, y * speed, len > .08);
        if (s.rfHurtUntil && r.clock >= s.rfHurtUntil) { s.rfHurtUntil = 0; p.clearTint?.(); }
        A.syncActorShadow(p);
        const fx = s.rfWarnings; fx.clear();
        for (const e of live(s)) {
          const a = e.ah, b = a.bleed;
          if (b && r.clock >= b.next) {
            hit(s, e, b.damage, "bleed"); b.next += 1000;
            if (--b.left === 0) delete a.bleed;
            if (e.ah.dead || r.status !== "active") continue;
          }
          if (!C.updateHowlKnockback(e, r.clock)) A.enemyUpdate(s, e, r.clock, (sc, damage) => {
            hitPlayer(sc, damage, false, Math.atan2(p.y - e.y, p.x - e.x));
          });
          if (r.status !== "active") break;
          if (a.type === "sentinel" && a.state === "telegraph") {
            const dx = p.x - e.x, dy = p.y - e.y, length = Math.hypot(dx, dy) || 1;
            fx.lineStyle(24, 0xf7a753, .28).lineBetween(e.x, e.y, e.x + 210 * dx / length, e.y + 210 * dy / length);
            fx.lineStyle(2, 0xffc481, .95).strokeCircle(e.x, e.y, 41);
          }
          if (a.type === "sentinel" && a.state === "recovery") fx.lineStyle(3, 0xa4f2ff, .8).strokeCircle(e.x, e.y, 43);
          if (a.bleed) fx.fillStyle(0xff819e, .9).fillCircle(e.x - 18, e.y - 46, 4);
          fx.fillStyle(0x101622, .84).fillRect(e.x - 17, e.y - 39, 34, 4);
          fx.fillStyle(a.type === "sentinel" ? 0xffbd6d : 0xe96c7e, .95).fillRect(e.x - 17, e.y - 39, 34 * a.hp / a.maxHp, 4);
        }
        for (const b of s.ahProjectiles.getChildren().slice()) if (b.active && (s.time.now > b.ahEnd || b.x < 0 || b.x > s.rfTiledSpec.world.width || b.y < 0 || b.y > s.rfTiledSpec.world.height)) b.destroy();
        updateHazards(s); drawUI(s);
      },
      cleanupSector(s) {
        if (!s || s.rfClosed) return;
        s.rfClosed = true;
        s.rfControls?.dispose(); s.scale?.off("resize", s.rfResize);
        if (s.ahEnemies && s.rfGraphics) disposeWorld(s);
        s.rfFx?.dispose();
      },
    });
    runtimes.set(id, runtime);
    return runtime;
  }

  async function open(options = {}) {
    const registry = w.AlphaRelayFrontierTiledRegistry;
    if (registry && !registry.enabled()) return false;
    const combatProfile = C.normalizeCombatProfile(options.combatProfile);
    if (!combatProfile) throw new Error("Unable to load combat profile.");
    const mapUrl = registry?.resolveMapUrl?.(options.mapUrl || options.encounterId) || options.mapUrl;
    if (!mapUrl) return false;
    const spec = await Loader().loadEncounter(mapUrl);
    pendingSpec = spec;
    const runtime = runtimeFor(spec);
    return runtime.open({
      sectorId: "relay_frontier_tiled_" + spec.id,
      combatProfile,
      threatTier: "standard",
      launch: { spec },
      onClose: options.onClose,
    });
  }

  w.AlphaRelayFrontierTiledRoom = Object.freeze({
    open,
    close: async options => {
      for (const runtime of runtimes.values()) if (runtime.isOpen()) return runtime.close(options);
      return false;
    },
    isOpen: () => [...runtimes.values()].some(runtime => runtime.isOpen()),
  });
})(window);
