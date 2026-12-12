// Cinematic staging only. The mission service supplies the ending, never a hit log.
const sheets = [
  "../assets/ftue/first_signal_v2/signal_intercept_environment.webp",
  "../images/tactical_ops/unit_motion/v1/alpha-strike.webp",
  "../assets/missions/old_guard/alpha.webp",
  "../assets/missions/old_guard/goliath.webp",
];

async function bitmap(path) {
  const img = new Image();
  img.src = new URL(path, import.meta.url).href;
  await img.decode();
  return img;
}

// Atlas source rectangle, hip x and sole y. Poses use their own pivots;
// translations run independently of the held animation cells.
const alpha = [
  [42, 76, 312, 324, 205, 392],
  [424, 58, 406, 318, 625, 365],
  [890, 52, 280, 350, 1045, 391],
  [30, 449, 376, 303, 204, 743],
  [420, 520, 450, 273, 610, 781],
  [884, 540, 318, 256, 1040, 782],
  [60, 858, 305, 380, 214, 1225],
  [440, 949, 350, 290, 616, 1223],
  [890, 864, 310, 376, 1040, 1229],
];
const giant = [
  [24, 8, 308, 402, 228, 403],
  [420, 14, 343, 394, 627, 401],
  [826, 39, 424, 371, 1042, 397],
  [40, 455, 382, 375, 197, 815],
  [448, 411, 337, 418, 610, 815],
  [802, 469, 452, 363, 1085, 814],
  [0, 920, 420, 314, 214, 1214],
  [426, 865, 396, 368, 670, 1216],
  [830, 925, 424, 300, 1050, 1211],
];
const strike = Array.from({ length: 8 }, (_, i) => {
  const x = (i % 4) * 512,
    y = Math.floor(i / 4) * 512;
  return [x, y, 512, 512, x + 256, y + 480];
});
const clamp = (x) => Math.max(0, Math.min(1, x));
function curve(t, keys) {
  for (let i = 1; i < keys.length; i++) {
    const [end, b] = keys[i];
    if (end < t) continue;
    const [start, a] = keys[i - 1],
      p = clamp((t - start) / (end - start));
    return a + (b - a) * p * p * (3 - 2 * p);
  }
  return keys[keys.length - 1][1];
}
function pose(t, keys) {
  for (let i = keys.length - 1; i >= 0; i--) if (t >= keys[i][0]) return keys[i][1];
  return keys[0][1];
}

// s = existing Strike sheet, numbers = locomotion and reactions.
const approach = [
  [0, "s0"],
  [640, "s1"],
  [920, 8],
  [1280, 0],
  [1370, 1],
  [1450, 2],
  [1530, 4],
  [1730, 5],
  [1990, 7],
  [2200, 8],
  [2540, "s1"],
  [2750, "s2"],
  [2890, "s3"],
  [3000, "s4"],
  [3130, "s5"],
  [3220, "s6"],
  [3400, 8],
  [3930, 0],
  [4050, 3],
  [4130, 2],
];
const pressure = [
  [0, 0],
  [480, 1],
  [735, 2],
  [1120, 3],
  [1370, 4],
  [1640, 5],
  [1760, 6],
  [2350, 2],
  [2910, 7],
  [3340, 2],
  [3790, 3],
  [4070, 4],
];
const finish = {
  cleared: {
    hero: [
      [4230, "s2"],
      [4360, "s3"],
      [4520, "s4"],
      [4710, "s5"],
      [4900, "s6"],
      [5310, "s0"],
    ],
    foe: [
      [4310, 5],
      [4400, 7],
      [4870, 2],
      [5030, 8],
    ],
    x: [
      [4380, 180],
      [4600, 180],
      [5250, 145],
    ],
    z: [
      [4360, 277],
      [4800, 285],
      [5140, 287],
    ],
  },
  retreat: {
    hero: [
      [4210, 8],
      [4400, 6],
      [4890, 7],
    ],
    foe: [
      [4290, 5],
      [4630, 6],
      [5270, 2],
    ],
    x: [
      [4290, 159],
      [4770, 86],
      [4900, 96],
    ],
    z: [
      [4310, 283],
      [4670, 256],
      [5360, 278],
    ],
  },
  partial: {
    hero: [
      [4210, 8],
      [4500, 4],
      [4890, 5],
      [5290, 8],
    ],
    foe: [
      [4290, 5],
      [4630, 6],
      [5270, 2],
    ],
    x: [
      [4270, 160],
      [4880, 92],
      [5330, 115],
    ],
    z: [
      [4330, 288],
      [4740, 275],
      [5350, 281],
    ],
  },
};

function renderer(canvas, [back, punch, run, boss], ending, lite) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("Canvas unavailable");
  const end = finish[ending];
  const hero = approach.concat(end.hero),
    foe = pressure.concat(end.foe);
  const xKeys = [
    [0, 71],
    [1210, 78],
    [1640, 130],
    [1850, 111],
    [2350, 130],
    [2770, 136],
    [2920, 174],
    [3600, 105],
    [3900, 106],
  ].concat(end.x);
  const zKeys = [
    [0, 325],
    [445, 325],
    [802, 283],
    [1420, 273],
    [1780, 275],
    [2760, 281],
    [3190, 315],
    [3810, 296],
  ].concat(end.z);
  const impacts = [
    [1760, 192, 353],
    [2910, 244, 274],
    [4400, ending === "cleared" ? 256 : 179, 259],
  ];
  const zoom = [
    [0, 1.04],
    [1060, 1.09],
    [1240, 1.035],
    [1770, 1.01],
    [2420, 1.03],
    [2910, 1.16],
    [3140, 1.05],
    [3730, 1.01],
    [4410, 1.08],
    [4770, 1.01],
    [5730, 1.01],
  ];
  const glow = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  function draw(img, rect, x, y, scale, lift) {
    const [sx, sy, w, h, px, py] = rect;
    const dx = (sx - px) * scale,
      dy = (sy - py) * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.scale(1, 0.14);
    glow(0, 0, 96, "#000e");
    ctx.restore();
    const stamp = () => ctx.drawImage(img, sx, sy, w, h, dx, dy, w * scale, h * scale);
    if (!lite) {
      ctx.save();
      ctx.scale(1, -0.52);
      ctx.globalAlpha = 0.19;
      stamp();
      ctx.restore();
    }
    ctx.translate(0, -lift);
    stamp();
    ctx.restore();
  }
  const w = canvas.width,
    h = canvas.height;
  const floor = 354;
  return (t) => {
    const hit = impacts.find(([at]) => t >= at && t - at < 440);
    const age = hit ? (t - hit[0]) / 440 : 1;
    const shake = lite ? 0 : Math.max(0, 1 - age * 2) * 4;
    // Keep the rear foot and hammer in the shot even during the pullback.
    const z = curve(t, zKeys),
      g = pose(t, foe);
    const [left, , width, , pivot] = giant[g];
    const right = z + (left + width - pivot) * 0.565;
    const scale = lite ? 1 : Math.min(curve(t, zoom), 194 / Math.max(1, right - 200));
    ctx.setTransform(w / 400, 0, 0, h / 550, 0, 0);
    ctx.save();
    ctx.translate(200 + shake * Math.sin(t * 0.11), 280 + shake * Math.cos(t * 0.09));
    ctx.scale(scale, scale);
    ctx.translate(-200, -280);
    ctx.drawImage(back, -24 + Math.sin(t * 0.001) * 7, -131, 448, 796);
    ctx.fillStyle = "#04112940";
    ctx.fillRect(-10, -10, 420, 580);
    ctx.globalCompositeOperation = "screen";
    glow(190, 272, 175, "#59b9f484");
    glow(40, 289, 97, "#ff964855");
    if (!lite)
      for (let i = 0; i < 8; i++)
        glow(((i * 71 + t * 0.025) % 570) - 85, 305 + Math.sin(i * 41 + t * 0.002) * 22, 88, "#83cdf321");
    ctx.globalCompositeOperation = "source-over";
    const p = pose(t, hero);
    const x = curve(t, xKeys);
    draw(boss, giant[g], z, floor, 0.565, 0);
    if (typeof p === "string") draw(punch, strike[Number(p[1])], x, floor + 4, 0.465, 0);
    else draw(run, alpha[p], x, floor + 4, 0.54, p === 1 || p === 3 ? 12 : 0);
    ctx.globalCompositeOperation = "lighter";
    if (g === 4) glow(z + 66, 150, 77, "#0cf6");
    if (hit) {
      const [, cx, cy] = hit;
      ctx.globalAlpha = (1 - age) ** 2;
      glow(cx, cy, 133, "#71dcff");
      glow(cx, cy, 65, "#ffe5a5");
      ctx.lineWidth = 2;
      for (let i = 0; i < (lite ? 10 : 34); i++) {
        const angle = i * 2.4,
          d = (25 + ((i * 73) % 130)) * Math.sqrt(age);
        const dx = Math.cos(angle) * d,
          dy = Math.sin(angle) * d;
        ctx.strokeStyle = i % 3 ? "#ffb568" : "#acffff";
        ctx.beginPath();
        ctx.moveTo(cx + dx * 0.76, cy + dy * 0.76 + age * age * 44);
        ctx.lineTo(cx + dx, cy + dy + age * age * 44);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (!lite) {
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 0; i < 92; i++) {
        const rx = (421 + i * 79 - ((t * 0.036) % 421)) % 421,
          ry = (i * 113 + t * (0.28 + (i % 4) * 0.05)) % 570;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 1.3, ry + 11);
      }
      ctx.strokeStyle = "#b2e2ff42";
      ctx.stroke();
    }
    ctx.restore();
  };
}

// One filtered noise buffer for wind and the hammer's transient, synthesized
// only after a player opts in. The scene owns and closes this audio graph.
function wind(audio) {
  const length = audio.sampleRate * 2;
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    level = audio.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = "lowpass";
  filter.frequency.value = 430;
  level.gain.value = 0.18;
  source.connect(filter).connect(level).connect(audio.destination);
  source.start();
  return function contact() {
    const crack = audio.createBufferSource(),
      gain = audio.createGain();
    crack.buffer = buffer;
    gain.gain.setValueAtTime(0.22, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16);
    crack.connect(gain).connect(audio.destination);
    crack.start();
    crack.stop(audio.currentTime + 0.17);
  };
}

function cue(audio, hz, seconds, gain) {
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator(),
    volume = audio.createGain(),
    t = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(hz * 0.24, t + seconds);
  volume.gain.setValueAtTime(gain, t);
  volume.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(volume).connect(audio.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

export function play(signal, model) {
  const field = ["echo","cache","search"].includes(model.scene);
  const dialog = document.createElement("dialog");
  dialog.className = "old-guard";
  dialog.setAttribute("aria-label", (model.title || "Old Guard Resistance") + " cinematic reconstruction");
  dialog.innerHTML = `
    <style>
      dialog.old-guard{padding:0;border:0;width:100vw;height:100vh;width:min(100vw,520px,72dvh);height:min(100dvh,820px);max-width:100vw;max-height:100dvh;background:#04101b;color:#e7f4ff;font:14px/1.4 system-ui;overflow:hidden;color-scheme:dark}
      .old-guard::backdrop{background:#020812ef}
      .old-guard article{position:absolute;inset:max(10px,env(safe-area-inset-top)) 0 max(10px,env(safe-area-inset-bottom));display:flex;flex-direction:column;justify-content:center;gap:8px}
      .old-guard header,.old-guard footer,.old-guard section{padding:0 14px}
      .old-guard header,.old-guard footer{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .old-guard small{font:700 10px/1.4 system-ui;letter-spacing:1.4px;text-transform:uppercase;color:#94dff4}
      .old-guard strong{font:750 clamp(16px,4.7vw,21px)/1.3 system-ui;display:block}
      .old-guard button{min-height:44px;min-width:64px;font:600 14px system-ui;padding:0 12px;background:#0c2232;color:#e2f6ff;border:1px solid #42657a;border-radius:9px}
      .old-guard figure{margin:0;position:relative;min-height:0;aspect-ratio:400/550;align-self:center;max-width:100%;overflow:hidden;background:#071624;border-block:1px solid #345265}
      .old-guard canvas[role=button]:focus-visible{outline:2px solid #a6e9ff;outline-offset:-3px}
      .old-guard canvas{display:block;width:100%;height:100%}
      .old-guard figure:after{pointer-events:none;content:"";position:absolute;inset:0;background:linear-gradient(#02101ae6,transparent 22%,transparent 64%,#04101b 99%)}
      .old-guard figcaption,.old-guard aside{pointer-events:none;position:absolute;z-index:1;left:14px;right:14px}
      .old-guard figcaption{top:14px;display:flex;justify-content:space-between}
      .old-guard aside{bottom:15px;text-align:center;text-shadow:0 2px 3px black}
      .old-guard aside strong{font-size:24px;color:#ffe2a6;text-transform:uppercase;letter-spacing:2px}
      .old-guard section{overflow:auto;max-height:13dvh;color:#ceddea;overflow-wrap:anywhere}
      .old-guard progress{accent-color:#83dff8;width:100%;height:5px;display:block}
      .old-guard footer{justify-content:flex-end}
      .old-guard footer button:last-child{background:#b9ecfa;color:#051626}
      @media(max-height:490px){dialog.old-guard{width:100vw}.old-guard article{gap:2px}.old-guard header strong,.old-guard section{display:none}.old-guard figure{width:100%;aspect-ratio:auto;flex:1}.old-guard canvas{object-fit:contain}}
    </style>
    <article>
      <header><div><small>Cinematic reconstruction</small><strong>Old Guard Resistance</strong></div>
        <button type="button" aria-pressed="false">Sound off</button></header>
      <figure><canvas aria-hidden="true"></canvas><figcaption><small>Alpha</small><small>Neon Goliath</small></figcaption>
        <aside role="status">Entering checkpoint…</aside></figure>
      <progress max="6200" value="0" aria-label="Scene playback"></progress>
      <section><small>Mission report</small><div></div></section>
      <footer><button type="button" hidden>Replay</button><button type="button">Skip</button></footer>
    </article>`;
  const [sound, replay, skip] = dialog.querySelectorAll("button");
  const canvas = dialog.querySelector("canvas"),
    bar = dialog.querySelector("progress");
  const report = dialog.querySelector("section div"),
    status = dialog.querySelector("aside");
  if (field) {
    dialog.querySelector("header strong").textContent = model.title;
    const labels = dialog.querySelectorAll("figcaption small");
    labels[0].textContent = model.scene === "echo" ? "Blackwire" : model.scene === "search" ? "Search" : "Recovery";
    labels[1].textContent = model.scene === "echo" ? "Overpass" : model.scene === "search" ? "Antenna field" : "Subsurface";
    status.textContent = model.scene === "cache" ? "Approaching the site…" : "Tuning receiver…";
  }
  const lite =
    document.documentElement.classList.contains("ah-perf-lite") ||
    document.body.classList.contains("ah-perf-lite");
  canvas.width = lite ? 400 : field ? 528 : 720;
  canvas.height = lite ? 550 : field ? 726 : 990;
  report.textContent = "Dramatized scene · Outcome from mission report";
  return new Promise((resolve) => {
    let raf, audio, draw, start, previous, expiry, contact, director;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function finish() {
      clearTimeout(expiry);
      cancelAnimationFrame(raf);
      motion.removeEventListener?.("change", finish);
      document.removeEventListener("visibilitychange", finish);
      signal.removeEventListener("abort", finish);
      dialog.onclose = null;
      canvas.onpointerdown = canvas.onkeydown = null;
      audio?.close().catch(() => {});
      dialog.remove();
      resolve();
    }
    if (signal.aborted || motion.matches || document.hidden) return finish();
    signal.addEventListener("abort", finish);
    motion.addEventListener?.("change", finish);
    document.addEventListener("visibilitychange", finish);
    dialog.onclose = finish;
    skip.onclick = finish;
    dialog.oncancel = (e) => {
      e.preventDefault();
      finish();
    };
    sound.onclick = () => {
      try {
        if (audio) {
          audio.close();
          audio = null;
          contact = null;
        } else {
          audio = new AudioContext();
          contact = field ? null : wind(audio);
          audio.resume().catch(() => {});
          if (!field) cue(audio, 180, 0.24, 0.2);
        }
        sound.textContent = audio ? "Sound on" : "Sound off";
        sound.setAttribute("aria-pressed", String(!!audio));
      } catch {
        sound.disabled = true;
      }
    };
    function frame(now) {
      try {
        start ??= now;
        const t = Math.min(now - start, 6200);
        if (t - previous >= 1000 / (lite ? 20 : 30) - 2 || t === 6200) {
          draw(t);
          if (director) {
            director.tick(previous, t, audio);
            if (t < 5300) {
              const line = director.caption(t);
              if (report.textContent !== line) report.textContent = line;
            }
          }
          else for (const at of [735, 1370, 1760, 2910, 4070, 4400, 5300]) {
            if (previous < at && t >= at && t - at < 120) {
              const impact = [1760, 2910, 4400].includes(at);
              cue(audio, impact ? 165 : 96, impact ? 0.46 : 0.22, impact ? 0.42 : 0.16);
              if (impact) {
                contact?.();
                cue(audio, 940, 0.12, 0.12);
                cue(audio, 491, 0.32, 0.08);
              }
              if (at === 5300 && model.ending === "cleared") cue(audio, 740, 0.72, 0.11);
            }
          }
          if (previous < 5300 && t >= 5300) {
            const label = document.createElement("strong");
            label.textContent = model.tier;
            if (director) {
              canvas.tabIndex = -1;
              canvas.setAttribute("aria-disabled", "true");
              dialog.querySelector("section small").textContent = "Mission report";
            }
            status.replaceChildren(label);
            report.textContent = model.recovered || model.report || model.tier;
          }
          previous = t;
          bar.value = t;
        }
        if (t < 6200) raf = requestAnimationFrame(frame);
        else {
          replay.hidden = false;
          skip.textContent = "Continue";
        }
      } catch {
        finish();
      }
    }
    function begin() {
      start = null;
      previous = -100;
      status.textContent = director?.hint || "";
      if (director) {
        director.reset();
        canvas.tabIndex = 0;
        canvas.removeAttribute("aria-disabled");
        dialog.querySelector("section small").textContent = "Field radio";
      }
      bar.value = 0;
      report.textContent = "Dramatized scene · Outcome from mission report";
      replay.hidden = true;
      skip.textContent = "Skip";
      skip.focus({ preventScroll: true });
      raf = requestAnimationFrame(frame);
    }
    try {
      document.body.append(dialog);
      dialog.showModal();
      skip.focus();
      expiry = setTimeout(finish, 3500);
      const ready = field
        ? import("./mission_field_scenes.js?v=1").then(module => module.prepare(model, bitmap))
        : Promise.all(sheets.map(bitmap));
      ready
        .then((images) => {
          if (!dialog.isConnected) return;
          clearTimeout(expiry);
          if (field) {
            director = images(canvas, lite);
            draw = director.draw;
            canvas.removeAttribute("aria-hidden");
            canvas.setAttribute("role","button");
            canvas.setAttribute("aria-label",director.hint);
            canvas.onkeydown = e => {
              if (e.key !== " " && e.key !== "Enter") return;
              e.preventDefault();
              if (previous >= 0 && previous < 5300) director.touch(previous,200,275,audio);
            };
            canvas.onpointerdown = e => {
              if (!replay.hidden || previous < 0 || previous >= 5300) return;
              const rect = canvas.getBoundingClientRect();
              director.touch(previous, (e.clientX - rect.left) * 400 / rect.width,
                (e.clientY - rect.top) * 550 / rect.height, audio);
            };
          } else draw = renderer(canvas, images, model.ending, lite);
          replay.onclick = begin;
          begin();
        })
        .catch(finish);
    } catch {
      finish();
    }
  });
}
