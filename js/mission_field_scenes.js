// A visual reconstruction of a resolved mission. No inventory, timer or combat inputs.
const root = "../images/tactical_ops/presentation/";
const tau = Math.PI * 2;
const sat = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => sat((t - a) / (b - a));
function ease(t, a, b) {
  const p = ramp(t, a, b);
  return p * p * (3 - 2 * p);
}
const pulse = (t, at, len) => (t < at ? 0 : Math.max(0, 1 - (t - at) / len) ** 2);
const seed = (n) => {
  const f = Math.sin(n * 78.233 + 1.8) * 43758.545;
  return f - Math.floor(f);
};
const cyan = "#7afaff",
  amber = "#ffbc58";
function line(c, x, y, X, Y, ink, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.strokeStyle = ink;
  c.lineWidth = w;
  c.stroke();
}
function ring(c, x, y, r, ink, w = 1, a = 0, b = tau) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = ink;
  c.lineWidth = w;
  c.stroke();
}
function wash(c, x, y, r, color, k = 1) {
  if (k <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha *= sat(k);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
function metal(c, a, b, bright = false) {
  const g = c.createLinearGradient(0, a, 0, b);
  (bright
    ? ["#fff0b7", "#b07742", "#492e20", "#dc9b52", "#532c17"]
    : ["#bdd1d0", "#4d6670", "#182932", "#35414a", "#071019"]
  ).forEach((v, i) => g.addColorStop(i / 4, v));
  return g;
}
function plate(c, x, y, w, h, r, fill, stroke = "#060c10", lw = 1) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.lineTo(x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.lineTo(x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.lineTo(x, y + h - r);
  c.lineTo(x, y + r);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.stroke();
}
function layer(size, paint) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  const ctx = el.getContext("2d");
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 400, size / 400);
  paint(ctx);
  return el;
}
function dust(c, t, lite, ice, light) {
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < (lite ? 54 : 142); i++) {
    const z = seed(i),
      speed = 0.025 + 0.17 * z * z;
    const x = ((seed(i + 331) * 500 + t * speed * (ice ? 1 : 0.16)) % 500) - 50;
    const y = ice
      ? ((seed(i + 478) * 600 + t * speed * 0.46) % 600) - 25
      : 540 - ((seed(i + 478) * 550 + t * speed * 0.24) % 550);
    c.globalAlpha = (0.15 + 0.55 * z) * (0.45 + light * 0.55);
    line(
      c,
      x,
      y,
      x + (ice ? speed * 38 : 1),
      y + (ice ? speed * 15 : -z * 3),
      ice ? "#ccf6ff" : "#f9c082",
      0.35 + z * z * 1.5,
    );
  }
  c.restore();
}
// The rail deck, insulators, overhead cables and travelling fronts share a perspective.
function overpass(c, back, portrait, lite, ending) {
  const trace =
    portrait &&
    layer(lite ? 400 : 528, (g) => {
      g.drawImage(portrait, -135, -200, 270, 400);
      g.globalCompositeOperation = "screen";
      g.drawImage(portrait, -135, -200, 270, 400);
      g.fillStyle = "#0a5065";
      g.fillRect(-135, -200, 270, 400);
      g.globalCompositeOperation = "destination-in";
      const mask = g.createRadialGradient(0, 0, 53, 0, 0, 137);
      mask.addColorStop(0, "#fff");
      mask.addColorStop(1, "#fff0");
      g.scale(1, 1.45);
      g.fillStyle = mask;
      g.fillRect(-200, -200, 400, 400);
    });
  const receiver = layer(lite ? 400 : 528, (g) => {
    plate(g, -86, -45, 172, 116, 14, metal(g, -45, 70), "#030b10", 5);
    plate(g, -78, -38, 156, 88, 9, "#0a161e", "#76868c");
    for (let i = -1; i <= 1; i += 2) {
      plate(g, i * 70 - 10, -33, 20, 94, 5, metal(g, -33, 61, true));
      for (let j = 0; j < 7; j++) line(g, i * 70 - 7, -21 + j * 10, i * 70 + 6, -21 + j * 10, "#201711", 4);
    }
    plate(g, -55, -28, 110, 65, 6, "#021b21", "#576c6c", 2);
    for (let y = -22; y <= 32; y += 7) line(g, -51, y, 51, y, "#15404a", 0.5);
    for (let x = -48; x <= 48; x += 8) line(g, x, -24, x, 33, "#15404a", 0.5);
  });
  return (t, press) => {
    const end = ease(t, 4030, 5120),
      ok = ending === "cleared",
      fail = ending === "retreat";
    const color = end > 0.4 && !ok ? (fail ? "#ff6947" : amber) : cyan;
    const active = 1 - end * (fail ? 1 : ok ? 0 : 0.55);
    const coast = ease(t, 0, 5200),
      travel = 36 * coast;
    const sway = Math.sin(t * 0.0022) * 21 * (1 - end);
    const shake = Math.sin(t * 0.029) * (1 - end) * 1.7;
    const hx = 200 + sway,
      hy = 219 + Math.cos(t * 0.0025) * 7 + shake;
    const hit = Math.max(
      pulse(t, 1560, 460),
      pulse(t, 2950, 480),
      pulse(t, 4360, 810),
      pulse(t, press.t, 520),
    );
    c.save();
    c.translate(200, 275);
    c.rotate(0.032 * Math.sin(t * 0.002) * (1 - end));
    c.translate(-200, -275);
    const h = 635 + coast * 145,
      w = (back.width * h) / back.height;
    c.drawImage(back, hx - w * 0.605, hy - h * 0.455, w, h);
    const shade = c.createLinearGradient(0, 190, 0, 540);
    shade.addColorStop(0, "#001b2a00");
    shade.addColorStop(0.6, "#04152296");
    shade.addColorStop(1, "#051119");
    c.fillStyle = shade;
    c.fillRect(-40, 190, 480, 410);
    const project = (z) => 340 / (z - travel + 1);
    for (let side of [-1, 1]) {
      const rail = side * 1.04;
      line(c, hx, hy, hx + rail * 365, hy + 365, "#07141b", 6);
      line(c, hx, hy, hx + rail * 365, hy + 365, "#9fc7c4", 1.6);
      line(c, hx, hy, hx + rail * 347, hy + 365, color, 1.1);
    }
    for (let z = Math.min(54, Math.floor(travel) + (lite ? 16 : 24)); z > travel - 0.15; z--) {
      const p = project(z),
        y = hy + p;
      c.globalAlpha = sat((p - 6) / 19);
      const front = travel + 9 - z;
      const voltage = (0.34 + 0.66 * Math.exp(-Math.abs(front) * 0.58)) * active;
      line(c, hx - p, y, hx + p, y, "#10222caa", p * 0.023);
      line(c, hx - p, y - 1, hx + p, y - 1, "#b2d8dc77", p * 0.008);
      for (let side of [-1, 1]) {
        const x = hx + side * p * 1.04;
        line(c, x, y, x + side * p * 0.17, y, "#081823", p * 0.11);
        line(c, x, y - p * 0.025, x + side * p * 0.12, y - p * 0.025, color, p * 0.026);
        if (z % 4 !== 0) continue;
        c.save();
        c.translate(x, y);
        c.scale((side * p) / 100, p / 100);
        const next = (100 * (z - travel + 1)) / (z - travel + 5);
        c.beginPath();
        c.moveTo(0, -182);
        c.quadraticCurveTo((next - 100) * 0.51, -109, 1.04 * (next - 100), -100 - next * 0.82);
        c.strokeStyle = "#122332";
        c.lineWidth = 2;
        c.stroke();
        plate(c, -5, -169, 17, 169, 4, metal(c, -170, 0), "#081218", 2);
        plate(c, -11, -135, 26, 38, 5, "#172734", "#93a3a4", 1.4);
        line(c, -9, -127, -9, -104, amber, 4);
        line(c, 2, -165, 2, -145, "#deebed", 2);
        line(c, -3, -92, -3, -48, "#667782", 1.4);
        for (const h of [-147, -93, -53]) line(c, -7, h, 14, h, "#080f17", 4);
        line(c, -11, -135, 12, -135, "#fbf7da", 1.2);
        line(c, -8, -118, 11, -118, "#0a1015", 2);
        plate(c, -8, -44, 20, 43, 3, "#263740");
        line(c, -5, -40, -5, -12, color, 3);
        c.globalAlpha *= voltage;
        wash(c, -9, -117, 38, "#ff9d29", 0.85);
        wash(c, -5, -26, 42, color, 0.9);
        c.restore();
      }
    }
    c.globalAlpha = 1;
    // Fast electrical echo in the wet centre channel, reflected at each sleeper.
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      for (let d = 6; d < 380; d += 4) {
        const x = hx + Math.sin(0.05 * d + t * 0.009 + j * 0.37) * d * 0.066 + Math.sin(t * 0.003) * d * 0.13;
        c.lineTo(x, hy + d);
      }
      c.globalAlpha = active * [0.09, 0.31, 0.91][j];
      c.strokeStyle = color;
      c.lineWidth = [19, 6, 1.55][j];
      c.stroke();
    }
    c.globalAlpha = 1;
    const lock = ease(t, 3030, 4300);
    wash(c, hx, hy, 118, color, 0.2 + hit * 0.66 + end * active * 0.4);
    for (const at of [700, 1560, 2950, 4360, press.t]) {
      const p = ramp(t, at, at + 820);
      if (p <= 0 || p >= 1) continue;
      c.globalAlpha = (1 - p) * 0.88;
      ring(c, hx, hy, 8 + p * p * 270, color, 2.3);
      c.save();
      c.translate(hx, hy);
      c.scale(1, 0.27);
      ring(c, 0, 0, p * 340, color, 4);
      c.restore();
    }
    c.globalAlpha = 1;
    c.save();
    c.translate(hx, hy);
    c.rotate(0.0007 * t);
    for (let j = 0; j < 4; j++) {
      const r = 18 + lock * (trace ? 129 : 42) + hit * 10;
      ring(c, 0, 0, r, color, 2, 0, 1.13);
      line(c, r - 5, 0, r + 6, 0, "#fff", 1.3);
      c.rotate(Math.PI / 2);
    }
    c.restore();
    if (trace && lock > 0 && active > 0) {
      c.save();
      c.translate(hx, hy + 21);
      const zoom = 0.25 + lock * 0.63;
      c.scale(zoom, zoom);
      c.globalAlpha = active * lock;
      c.drawImage(trace, -200, -200, 400, 400);
      const scan = -160 + (320 * ((t - 3030) % 1480)) / 1480;
      c.globalCompositeOperation = "lighter";
      line(c, -115, scan, 115, scan, cyan, 1.35);
      wash(c, -13, -96, 29, cyan, 0.6 + 0.28 * Math.sin(t * 0.013));
      c.globalAlpha *= 0.21;
      for (let j = -142; j < 145; j += lite ? 9 : 5) {
        const length = Math.sqrt(145 * 145 - j * j) * 0.71;
        line(c, -length, j, length, j, cyan, 0.74);
      }
      c.restore();
    }
    c.restore();
    // A near-field wake expands from the actual point of contact.
    const u = ramp(t, press.t, press.t + 680);
    if (u > 0 && u < 1) {
      c.save();
      c.globalAlpha = 1 - u;
      ring(c, press.x, press.y, u * 102, cyan, 1.7);
      wash(c, press.x, press.y, 90, cyan, 0.48);
      for (let i = 0; i < 18; i++) {
        const a = (i * tau) / 18,
          r = u * (76 + seed(i) * 63);
        line(
          c,
          press.x + Math.cos(a) * r,
          press.y + Math.sin(a) * r,
          press.x + Math.cos(a) * (r + 4),
          press.y + Math.sin(a) * (r + 4),
          cyan,
          1.4,
        );
      }
      c.restore();
    }
    dust(c, t, lite, true, 0.56 + hit * 0.44);
    c.save();
    c.translate(
      200 + Math.sin(t * 0.005) * 5 * (1 - end),
      443 + shake * 2 + end * 61 + 37 * (1 - ease(t, 0, 550)),
    );
    c.rotate(-sway * 0.002);
    c.drawImage(receiver, -200, -200, 400, 400);
    c.beginPath();
    for (let i = -50; i <= 50; i++) {
      const wave = Math.sin(i * 0.18 + t * 0.015) * (6 + 13 * hit) * active;
      c.lineTo(i, 4 + wave + Math.sin(i * 2 + t * 0.04) * 7 * (1 - lock));
    }
    c.strokeStyle = color;
    c.lineWidth = 1.7;
    c.stroke();
    wash(c, 0, 4, 73, color, 0.16 + hit * 0.3);
    c.restore();
  };
}
// Pre-bake engraved surfaces once. Splitting the shutter exposes a recessed core.
function vault(c, back, emblem, lite, ending) {
  const quality = lite ? 400 : 528;
  const shutter = layer(quality, (g) => {
    plate(g, -188, -169, 376, 338, 27, metal(g, -169, 169), "#0b0c0d", 8);
    plate(g, -174, -154, 348, 308, 23, "#14212a", "#f4d5a1", 1);
    g.save();
    g.globalAlpha = 0.32;
    g.drawImage(
      back,
      back.width * 0.32,
      back.height * 0.28,
      back.width * 0.26,
      back.height * 0.35,
      -160,
      -145,
      320,
      290,
    );
    g.restore();
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      plate(g, 109, -139, 46, 278, 8, metal(g, -144, 131), "#111a1f", 3);
      for (let i = -8; i <= 8; i++) line(g, 123, i * 11, 145, i * 11 - 5, "#0d161f", 5);
      for (let i of [-1, 1]) {
        plate(g, 16, i * 131 - 10, 86, 20, 4, metal(g, i * 131 - 10, i * 131 + 10, true));
        for (let j = 0; j < 6; j++) line(g, 24 + j * 13, i * 131 + 6, 31 + j * 13, i * 131 - 6, "#413224", 4);
        ring(g, 132, i * 117, 6, "#13191a", 4);
        line(g, 129, i * 117, 135, i * 117, "#ad9073", 2);
      }
      g.restore();
    }
    for (let i = 0; i < 670; i++) {
      const x = seed(i) * 325 - 162,
        y = seed(i + 920) * 300 - 150;
      line(g, x, y, x + seed(i + 311) * 8, y - 2, "#f9e8bf33", 0.4);
    }
    line(g, 0, -155, 0, 155, "#09131d", 6);
  });
  const wheel = layer(quality, (g) => {
    for (const [r, w, b] of [
      [110, 15, 0],
      [95, 9, 1],
      [80, 19, 0],
      [61, 7, 1],
      [48, 14, 0],
    ]) {
      ring(g, 0, 0, r, "#020a0f", w + 5);
      ring(g, 0, 0, r, metal(g, -r, r, b), w);
    }
    for (let j = 0; j < 72; j++) {
      g.rotate(tau / 72);
      line(g, 100, 0, j % 6 ? 108 : 115, 0, j % 6 ? "#111c25" : "#f1d0a6", j % 6 ? 1.6 : 3);
      if (j % 6 === 0) {
        plate(g, 71, -6, 18, 12, 2, "#19232a", "#a49b86");
        ring(g, 80, 0, 3, "#050d11", 2);
      }
    }
  });
  const interior = layer(quality, (g) => {
    plate(g, -194, -172, 388, 344, 25, "#0a0e11", "#5f574c", 5);
    plate(g, -160, -137, 320, 274, 21, "#101f29", "#986739", 3);
    for (let j = 0; j < 15; j++) {
      const d = 160 - j * 5;
      plate(g, -d, -d * 0.83, 2 * d, 1.66 * d, 16, "#091218", j % 3 ? "#222f3a" : cyan, 1);
    }
    for (let j = 0; j < 8; j++) {
      g.rotate(tau / 8);
      plate(g, 58, -12, 40, 24, 4, metal(g, -12, 12));
      line(g, 65, 0, 88, 0, cyan, 2);
    }
    ring(g, 0, 0, 62, "#010706", 14);
    ring(g, 0, 0, 62, metal(g, -68, 68, true), 9);
  });
  const success = ending === "cleared",
    failed = ending === "retreat";
  return (t, press) => {
    const focus = ease(t, 300, 1610);
    const unlock = ease(t, 3420, 3940);
    const open = ease(t, 3800, 4840) * (success ? 1 : failed ? 0.046 : 0.34);
    const slide = open * 153;
    const shock = Math.max(...[1610, 2180, 2780, 3410, 3960, press.t].map((at) => pulse(t, at, 340)));
    const light = ease(t, 3700, 4660);
    const tint = failed && unlock ? "#ff6536" : success && light ? cyan : amber;
    const zoom = 1 + focus * 0.31;
    const h = 590 * zoom,
      w = (h * back.width) / back.height;
    c.drawImage(back, 200 - w * 0.48, 270 - h * 0.48, w, h);
    c.fillStyle = "rgba(5,10,15," + (0.04 + focus * 0.64) + ")";
    c.fillRect(0, 0, 400, 550);
    c.save();
    c.translate(200 + shock * Math.sin(t * 0.16) * 2, 278 + shock * Math.cos(t * 0.11) * 2);
    c.rotate(-0.26 * (1 - focus));
    const size = 0.12 + 0.88 * focus - 0.1 * open;
    c.scale(size, size * (0.76 + 0.24 * focus));
    c.globalAlpha = ease(t, 340, 1000);
    if (open > 0) {
      c.drawImage(interior, -200, -200, 400, 400);
      wash(c, 0, 0, 155, tint, 0.55);
      if (!failed) {
        const r = 55 + open * 27;
        c.drawImage(emblem, -r, -r + Math.sin(t * 0.004) * 4, 2 * r, 2 * r);
      }
      const lift = ease(t, 4270, 5260);
      for (let j = 0; j < 7; j++) {
        ring(c, 0, 0, 67 + lift * 14, tint, 1.7, t * 0.001 + j * 0.9, t * 0.001 + j * 0.9 + 0.42);
      }
    }
    // During approach both shutter halves still share a single transform.
    for (let s of slide > 0 ? [-1, 1] : [0]) {
      c.save();
      c.translate(s * slide, 0);
      if (!s) c.drawImage(shutter, -200, -200, 400, 400);
      else {
        c.drawImage(
          shutter,
          s < 0 ? 0 : quality / 2,
          0,
          quality / 2,
          quality,
          s < 0 ? -200 : 0,
          -200,
          200,
          400,
        );
        c.beginPath();
        c.rect(s < 0 ? -200 : 0, -200, 200, 400);
        c.clip();
      }
      c.drawImage(wheel, -200, -200, 400, 400);
      for (let j = 0; j < 3; j++) {
        c.save();
        const start = 1060 + j * 590,
          stop = start + 550;
        const progress = ease(t, start, stop);
        const r = 97 - j * 21;
        c.rotate((j % 2 ? -1 : 1) * (1 - progress) * (3.8 + j) + 0.065 * pulse(t, stop, 200));
        for (let k = 0; k < 8; k++) {
          const ink = progress === 1 ? tint : "#62747c";
          ring(c, 0, 0, r, ink, 3.8, 0.08, 0.59);
          if (k === 0) {
            line(c, 0, -r - 4, 0, -r + 4, "#ffffff", 4);
            wash(c, 0, -r, 27, tint, 0.72);
          }
          c.rotate(tau / 8);
        }
        c.restore();
      }
      ring(c, 0, 0, 34, "#101821", 12);
      c.drawImage(emblem, -32, -32, 64, 64);
      for (const side of s ? [s] : [-1, 1])
        for (let y of [-56, 56]) {
          const x = side * (125 + unlock * 26);
          plate(c, x - 18, y - 10, 36, 20, 4, metal(c, y - 10, y + 10, true));
          line(c, x - 12, y, x + 12, y, tint, 3);
        }
      if (s) {
        const edge = -s * 6;
        line(c, edge, -148, edge, 148, "#060a10", 12);
        line(c, edge, -148, edge, 148, metal(c, -148, 148), 7);
        for (let j = -4; j <= 4; j++) line(c, edge, j * 30 - 6, edge, j * 30 + 6, tint, 2);
      }
      c.restore();
    }
    c.restore();
    // The search lamp travels across the find, then follows the player's touch.
    const follow = 1 - ease(t, press.t + 220, press.t + 900);
    const x = (117 + 86 * Math.sin(t * 0.0031) + 83 * focus) * (1 - follow) + press.x * follow;
    const y = (290 + 67 * Math.cos(t * 0.0022)) * (1 - follow) + press.y * follow;
    wash(c, x, y, 150, "#ffd896", 0.28 * (1 - light) + follow * 0.28);
    wash(c, 200, 278, 85 + open * 145, tint, shock * 0.36 + open * 0.38);
    if (open > 0.06) {
      c.save();
      c.translate(200, 278);
      c.scale(0.11 + open, 0.18);
      wash(c, 0, 0, 180, tint, 0.52 * (1 - ease(t, 4650, 5300)));
      c.restore();
    }
    if (success && open > 0.4) {
      const up = ease(t, 4350, 5280);
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let j = 0; j < (lite ? 14 : 36); j++) {
        const x = 200 + (seed(j) - 0.5) * 175,
          y = 350 - ((up * 155 + seed(j + 81) * 178) % 178);
        c.globalAlpha = Math.sin(((350 - y) / 178) * Math.PI) * up * 0.68;
        line(c, x, y, x + 1, y + seed(j + 33) * 9, cyan, 1.4);
      }
      c.restore();
    }
    dust(c, t, lite, false, 0.5 + shock * 0.5);
    for (const at of [870, 3410, 3970, press.t]) {
      const u = ramp(t, at, at + 1050);
      if (!u || u === 1) continue;
      const touch = at === press.t;
      const ox = touch ? press.x : 200,
        oy = touch ? press.y : 278;
      c.save();
      c.globalAlpha = 1 - u;
      for (let i = 0; i < (lite ? 22 : 58); i++) {
        const a = i * 2.4,
          d = seed(i + 14) * 250 * (1 - (1 - u) ** 3);
        const dx = Math.cos(a) * d,
          dy = Math.sin(a) * d * 0.68;
        const px = ox + dx,
          py = oy + dy + u * u * 84;
        line(c, px, py, px - dx * 0.065, py - dy * 0.065, tint, 0.6 + seed(i) * 2);
      }
      c.restore();
    }
  };
}

// Original cue score. Timings are scene beats, independent of any reward calculation.
function playTone(audio, hz, duration, volume, tail = hz, delay = 0, type = "sine") {
  const t = audio.currentTime + delay,
    osc = audio.createOscillator(),
    g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(tail, t + duration);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}
function soundscape(echo, ending) {
  const beats = echo
    ? [510, 700, 1020, 1560, 1930, 2300, 2610, 2950, 3300, 3650, 4030, 4360, 4960]
    : [510, 870, 1260, 1610, 1880, 2180, 2490, 2780, 3080, 3410, 3690, 3960, 4500, 4960];
  let noise, context;
  return (prev, t, audio) => {
    if (!audio || audio.state !== "running") return;
    if (!noise || context !== audio) {
      context = audio;
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    for (const at of beats) {
      if (prev >= at || t < at || t - at > 180) continue;
      const major = (echo ? [700, 1560, 2950, 4360] : [870, 1610, 2180, 2780, 3410, 3960]).includes(at);
      const when = audio.currentTime,
        src = audio.createBufferSource(),
        g = audio.createGain(),
        filter = audio.createBiquadFilter();
      const d = echo ? (major ? 0.76 : 0.42) : major ? 0.42 : 0.15;
      src.buffer = noise;
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(
        echo ? 200 + seed(at) * 500 : major ? 1200 + seed(at) * 2900 : 3950,
        when,
      );
      filter.frequency.exponentialRampToValueAtTime(echo ? 750 + seed(at) * 950 : 310, when + d);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(
        echo ? (major ? 0.079 : 0.045) : major ? 0.27 : 0.14,
        when + (echo ? 0.15 : 0.008),
      );
      g.gain.exponentialRampToValueAtTime(0.0001, when + d);
      src.connect(filter).connect(g).connect(audio.destination);
      src.start();
      src.stop(when + d + 0.02);
      if (major) {
        playTone(audio, echo ? 98 : 94 + seed(at) * 55, 0.62, 0.22, 42, 0, "triangle");
        if (!echo) {
          playTone(audio, 3100 + seed(at) * 470, 0.074, 0.034, 3030, 0.019, "triangle");
          playTone(audio, 720 + seed(at) * 241, 0.095, 0.046, 711, 0.046);
          if (at === 3960) playTone(audio, 112, 0.86, 0.31, 29, 0.063, "triangle");
        }
        const f = echo
          ? [392, 493.88, 587.33, 784][[700, 1560, 2950, 4360].indexOf(at)]
          : [293.66, 392, 440, 587.33, 220, 146.83][[870, 1610, 2180, 2780, 3410, 3960].indexOf(at)];
        playTone(audio, f, echo ? 0.71 : 0.19, 0.09, f * 0.993);
        playTone(audio, f * 1.5, 0.48, 0.047, f * 1.51, echo ? 0.165 : 0.035);
      } else playTone(audio, echo ? 73 : 148 + seed(at) * 75, 0.24, 0.075, echo ? 54 : 62);
      if (at === 510 || at === 2300 || at === 2490 || at === 4030 || at === 3960) {
        const key = at === 510 ? 146.83 : at < 3900 ? 130.81 : ending === "retreat" ? 110 : 196;
        for (const ratio of [1, 1.502, 2.005]) {
          const pad = audio.createOscillator(),
            vol = audio.createGain();
          pad.frequency.value = key * ratio;
          vol.gain.setValueAtTime(0.0001, when);
          vol.gain.linearRampToValueAtTime(0.031, when + 0.48);
          vol.gain.exponentialRampToValueAtTime(0.0001, when + 2.25);
          pad.connect(vol).connect(audio.destination);
          pad.start();
          pad.stop(when + 2.3);
        }
      }
      if (at === 510 || at === 2950 || at === 2780) playTone(audio, 73.42, 2.7, 0.115, 73.12);
      if (at === 4960) {
        const notes =
          ending === "retreat"
            ? [220, 146.83]
            : ending === "partial"
              ? [293.66, 392]
              : [293.66, 440, 587.33, 880];
        notes.forEach((f, i) => playTone(audio, f, 1.1, 0.095, f, 0.105 * i));
      }
    }
  };
}
// A stranded pack runner, not an assertion about the player's equipped companion.
// The existing transition between standing, bracing and resting is sampled in reverse.
function search(c, back, runner, lite, ending) {
  const found = ending === "cleared",
    weak = ending === "partial";
  const fog = layer(400, (g) => {
    for (let i = 0; i < 72; i++) {
      const x = seed(i + 114) * 320 - 160,
        y = seed(i) * 118 - 59;
      wash(g, x, y, 18 + seed(i + 90) * 59, "#a2cee2", 0.1);
    }
  });
  return (t, press) => {
    const push = ease(t, 0, 5300),
      rise = ease(t, 2440, 3550);
    const wind = 1 - ease(t, 2640, 4900) * (found ? 0.88 : weak ? 0.41 : 0);
    const answer = ease(t, 3500, 4450);
    const warmth = answer * (found ? 1 : weak ? 0.43 : 0);
    const beacon = Math.max(...[440, 770, 1600, 1960, 2980, 3340, 4180, 4650].map((at) => pulse(t, at, 480)));
    const user = 1 - ease(t, press.t + 340, press.t + 1190);
    const arc = ease(t, 300, 1850) - 0.52 * ease(t, 1850, 3070);
    const x = 264 - 59 * push,
      y = 337 + 65 * push;
    const size = 126 + 146 * push;
    const lampX = (33 + arc * 318) * (1 - user) + press.x * user;
    const lampY = (296 - 85 * Math.sin(t * 0.0021) * (1 - rise)) * (1 - user) + press.y * user;
    const h = 737 + push * 204,
      w = (h * back.width) / back.height;
    c.drawImage(back, x - w * 0.47, y - h * 0.68, w, h);
    c.fillStyle = "#00132548";
    c.fillRect(0, 0, 400, 550);
    // The suspended wire and the remaining mast disappear past the camera.
    c.save();
    c.translate(64 - push * 157, 287 + push * 90);
    c.rotate(-0.17);
    c.scale(1 + push, 1 + push);
    for (let k = 0; k < 2; k++) {
      const h = -164 + k * 31;
      c.beginPath();
      c.moveTo(0, h);
      c.quadraticCurveTo(170, h + 115, 490, h - 96);
      c.strokeStyle = "#0a1b28";
      c.lineWidth = 2;
      c.stroke();
      line(c, -20, h, 20, h, "#1e3039", 7);
      line(c, -20, h - 4, 20, h - 4, "#9bbbc9", 2);
    }
    plate(c, -6, -201, 12, 202, 4, metal(c, -201, 0));
    line(c, -5, -185, -5, -10, "#9cc6d9", 1.5);
    wash(c, 0, -197, 39, "#ff4027", 0.22 + beacon * 0.6);
    line(c, -2, -197, 2, -197, "#ff7750", 6);
    c.restore();
    const lamp = c.createRadialGradient(lampX, lampY, 20, lampX, lampY, 142 + push * 28);
    lamp.addColorStop(0, "#01112800");
    lamp.addColorStop(0.64, "#04102342");
    lamp.addColorStop(1, "#020b1b86");
    c.fillStyle = lamp;
    c.fillRect(0, 0, 400, 550);
    wash(c, lampX, lampY, 140, "#aad7ef", 0.2 + user * 0.27);
    wash(c, x + 86, y - 156, 242, "#ff8448", warmth * 0.85);
    // A trail in the crust locates the runner in the same camera move as the ground.
    for (let j = 0; j < 7; j++) {
      const p = j / 6,
        px = x + (j % 2 ? 1 : -1) * (12 + 9 * p) - 122 * p,
        py = y + 14 + p * (142 + push * 52);
      c.save();
      c.translate(px, py);
      c.rotate(0.28);
      c.scale(1 + p * 0.6, 0.5 + p * 0.46);
      for (const [xx, yy, r] of [
        [0, 1, 6],
        [-6, -5, 2.3],
        [0, -8, 2.5],
        [6, -5, 2.3],
      ]) {
        c.beginPath();
        c.arc(xx, yy, r, 0, tau);
        c.fillStyle = "#020d19b0";
        c.fill();
        ring(c, xx, yy, r, "#aed3ef80", 1, 0, Math.PI);
      }
      c.restore();
    }
    // Snow drifts behind and across the paws, with a contact shadow beneath.
    c.save();
    c.translate(x, y);
    c.scale(1, 0.17);
    const shadow = c.createRadialGradient(0, 0, 0, 0, 0, size * 0.52);
    shadow.addColorStop(0, "#010609ed");
    shadow.addColorStop(1, "#01060900");
    c.fillStyle = shadow;
    c.fillRect(-size, -size, 2 * size, 2 * size);
    c.restore();
    const r = ending === "retreat" ? Math.min(rise, 0.55) : rise;
    const rest = r < 1;
    const col = rest
      ? r < 0.13
        ? 6
        : r < 0.32
          ? 5
          : r < 0.59
            ? 4
            : r < 0.72
              ? 3
              : r < 0.87
                ? 2
                : 1
      : Math.floor((t - 3550) / 144) % 9;
    const row = rest ? 4 : 0;
    const lit = 1 - sat(Math.hypot(lampX - x, lampY - (y - size * 0.35)) / 172);
    c.save();
    c.globalAlpha = 0.25 + 0.73 * Math.max(lit, warmth);
    c.drawImage(runner, col * 192, row * 192, 192, 192, x - size * 0.5, y - size * 0.91, size, size);
    c.restore();
    const bx = x - size * (rest ? 0.22 : 0.16),
      by = y - size * (rest ? [0, 0.32, 0.32, 0.32, 0.32, 0.15, 0.15][col] : 0.6);
    if (!rest) {
      for (const paw of [-0.26, -0.13, 0.06, 0.19]) {
        c.save();
        c.translate(x + size * paw, y);
        c.scale(1, 0.24);
        c.fillStyle = "#020811b8";
        c.beginPath();
        c.arc(0, 0, size * 0.06, 0, tau);
        c.fill();
        c.restore();
      }
    }
    wash(c, bx, by, 9 + beacon * 20, cyan, (0.21 + beacon * 0.48) * (1 - answer * 0.7));
    if (!rest) {
      // A short, expanding exhalation in cold air.
      const mist = ((t - 3550) % 1360) / 1360;
      c.save();
      c.globalAlpha = 0.68 * Math.sin(mist * Math.PI);
      c.drawImage(fog, x - size * 0.29 - 115 * mist, y - size * 0.67 - 51 * mist, 130 * mist, 85 * mist);
      c.restore();
    }
    for (let j = 0; j < (lite ? 3 : 6); j++) {
      c.save();
      c.globalAlpha = 0.085 + wind * 0.37;
      const u = ((t * (0.16 + j * 0.038) + j * 415) % 1260) - 510;
      c.drawImage(fog, u - 185, 95 + j * 47, 746, 257);
      c.restore();
    }
    dust(c, t, lite, true, wind);
    // A warm guide flare appears only on the corresponding resolved return.
    if (warmth) {
      const px = 54,
        py = 427;
      c.save();
      c.translate(px, py + 31);
      c.scale(1, 0.22);
      wash(c, 0, 0, 165, "#ff9532", warmth * 0.68);
      c.restore();
      wash(c, px, py, 188, "#ff692a", warmth * 0.81);
      line(c, px, py + 35, px, py, "#36222a", 8);
      line(c, px, py, px + 2, py - 9, "#fff4bc", 5);
      c.save();
      c.globalAlpha = warmth;
      for (let j = 0; j < 6; j++) {
        const f = (t * 0.0021 + j / 6) % 1;
        const fx = px + 18 * f * f + Math.sin(t * 0.032 + j) * 3;
        wash(c, fx, py - 6 - f * 40, 16 - f * 6, "#ff7628", 1 - f * 0.79);
      }
      c.translate(px, py - 6);
      c.scale(1, 0.14);
      wash(c, 0, 0, 108, "#ffad4c", 0.69);
      c.restore();
      for (let j = 0; j < (lite ? 14 : 42); j++) {
        const f = (t * 0.0015 + seed(j)) % 1;
        const xx = px + f * f * 94 + Math.cos(j * 2) * 14 * f,
          yy = py - f * seed(j + 42) * 137;
        c.save();
        c.globalAlpha = warmth * (1 - f);
        line(c, xx, yy, xx + 2, yy - 5, amber, 1.65);
        c.restore();
      }
    }
    if (user) {
      ring(c, press.x, press.y, 13 + 20 * (1 - user), "#cae9f9", 1, 0, tau * user);
    }
  };
}
function distress(ending) {
  let context, noise;
  return (prev, t, audio) => {
    if (!audio || audio.state !== "running") return;
    const now = audio.currentTime;
    if (audio !== context || prev < 0) {
      context = audio;
      noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
      const gust = audio.createBufferSource(),
        filter = audio.createBiquadFilter(),
        g = audio.createGain();
      gust.buffer = noise;
      gust.loop = true;
      filter.type = "bandpass";
      filter.Q.value = 1.45;
      filter.frequency.setValueAtTime(390, now);
      filter.frequency.linearRampToValueAtTime(740, now + 1.6);
      filter.frequency.linearRampToValueAtTime(275, now + 4);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.57);
      g.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.6, 6.2 - t / 1000));
      gust.connect(filter).connect(g).connect(audio.destination);
      gust.start();
      gust.stop(now + 6.3);
    }
    if (prev < 3540 && t >= 3540 && ending !== "retreat") {
      // A distant answering call. Breath and harmonics share the same pitch contour.
      const envelope = audio.createGain();
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.linearRampToValueAtTime(0.063, now + 0.28);
      envelope.gain.exponentialRampToValueAtTime(0.022, now + 0.91);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      envelope.connect(audio.destination);
      for (let h = 1; h <= 5; h++) {
        const voice = audio.createOscillator(),
          level = audio.createGain();
        level.gain.value = [0, 1, 0.41, 0.23, 0.09, 0.035][h];
        for (const [dt, f] of [
          [0, 281],
          [0.11, 344],
          [0.32, 455],
          [0.51, 468],
          [0.7, 453],
          [0.87, 459],
          [1.24, 351],
          [1.42, 241],
        ])
          voice.frequency.linearRampToValueAtTime(h * f, now + dt);
        voice.connect(level).connect(envelope);
        voice.start();
        voice.stop(now + 1.43);
      }
    }
    for (const at of [440, 770, 1600, 1960, 2980, 3340, 4180, 4650]) {
      if (prev >= at || t < at || t - at > 160) continue;
      if (at < 3800) {
        playTone(audio, [440, 1600, 2980].includes(at) ? 659 : 784, 0.32, 0.073, 649);
        playTone(audio, 110, 0.86, 0.095, 109);
      } else if (ending !== "retreat") {
        const hz = at === 4180 ? 246.94 : 329.63;
        [1, 1.5, 2.01].forEach((v, i) =>
          playTone(audio, hz * v, 1.45, 0.1 / (i + 1), hz * v * 1.01, 0.08 * i),
        );
      } else playTone(audio, 147, 0.91, 0.084, 87);
    }
  };
}

const scenes = {
  echo: {
    paint: overpass,
    backdrop: "op03-c03-direct-approach",
    art: "../images/bosses/phase_knight.png",
    hint: "Tap to send an echo",
    caption: (t) =>
      t < 2060
        ? "Static on the line. Follow the pulse."
        : t < 4110
          ? "The echo is coming back through the rails."
          : "Hold the frequency…",
    ping: [784, 588],
  },
  cache: {
    paint: vault,
    backdrop: "op03-c02-unverified-record",
    art: root + "command_deck/mission_emblems/alpha_emblem_recover_v1_256.webp",
    hint: "Tap to sweep the dust",
    caption: (t) =>
      t < 1810
        ? "Metal under the dust. Bring the light closer."
        : t < 3530
          ? "Three rings. Listen for the pins."
          : "Stand clear of the seal…",
    ping: [171, 54],
  },
  search: {
    paint: search,
    backdrop: "op03-c01-defeat",
    art: "../images/pet_arena/motion-v2/husky_alpha-organic-q82-1.webp",
    hint: "Tap to aim the searchlight",
    caption: (t) =>
      t < 2190
        ? "Two short pulses. Somewhere in the whiteout."
        : t < 3820
          ? "There. Below the aerial."
          : "Come on, Pack. Answer me.",
    ping: [512, 480],
  },
};
export async function prepare(model, bitmap) {
  const scene = scenes[model.scene];
  const [back, art] = await Promise.all([
    bitmap(root + "campaign/op03/" + scene.backdrop + ".webp"),
    model.scene === "echo" ? (model.knight ? bitmap(scene.art).catch(() => null) : null) : bitmap(scene.art),
  ]);
  return (canvas, lite) => {
    const c = canvas.getContext("2d", { alpha: false }),
      paint = scene.paint(c, back, art, lite, model.ending);
    const press = { t: -5000, x: 200, y: 275 };
    return {
      hint: scene.hint,
      caption: scene.caption,
      reset() {
        press.t = -5000;
      },
      draw(t) {
        c.setTransform(canvas.width / 400, 0, 0, canvas.height / 550, 0, 0);
        paint(t, press);
      },
      tick:
        model.scene === "search" ? distress(model.ending) : soundscape(model.scene === "echo", model.ending),
      touch(t, x, y, audio) {
        if (t - press.t < 300) return;
        Object.assign(press, { t, x, y });
        if (audio?.state === "running") playTone(audio, scene.ping[0], 0.32, 0.085, scene.ping[1]);
      },
    };
  };
}
