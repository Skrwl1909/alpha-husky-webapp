// Native World Interaction V1 — Unified Data-Driven Canvas2D Architecture (All 4 Regions)
// Zero runtime 3D, zero terrain rebuilds, lazy-loaded per-region datasets, per-region feature flags.

export const NATIVE_WORLD_FLAGS = Object.freeze({
  blackglass_reach: false,
  shattered_front: false,
  iron_march: false,
  citadel: false,
});

const KNOWN_REGIONS = Object.freeze([
  'blackglass_reach',
  'shattered_front',
  'iron_march',
  'citadel',
]);

const NEUTRAL_TONE = '#8EA6B2';
const TOUCH_FLOOR_RADIUS = 22; // 44x44 px minimum mobile touch target

export function normalizeRegionKey(regionId, isFrontMode = false) {
  if (regionId === 'locked_horizons') return isFrontMode ? 'shattered_front' : null;
  if (KNOWN_REGIONS.includes(regionId)) return regionId;
  return null;
}

export function resolveNativeRegionFlags(search = typeof location !== 'undefined' ? location.search : '', overrides = null) {
  const flags = { ...NATIVE_WORLD_FLAGS };
  if (overrides && typeof overrides === 'object') {
    for (const k of KNOWN_REGIONS) {
      if (typeof overrides[k] === 'boolean') flags[k] = overrides[k];
    }
  }
  const params = new URLSearchParams(search || '');
  const raw = params.get('nativeHit');
  if (raw == null) return flags;
  const v = raw.trim().toLowerCase();
  if (v === '0' || v === 'false' || v === 'off' || v === 'none') {
    for (const k of KNOWN_REGIONS) flags[k] = false;
    return flags;
  }
  if (v === '1' || v === 'true' || v === 'all' || v === 'on') {
    for (const k of KNOWN_REGIONS) flags[k] = true;
    return flags;
  }
  for (const token of v.split(',').map(s => s.trim()).filter(Boolean)) {
    const key = token === 'locked_horizons' ? 'shattered_front' : token;
    if (KNOWN_REGIONS.includes(key)) flags[key] = true;
  }
  return flags;
}

export function isNativeRegionEnabled(regionId, isFrontMode = false, flags = NATIVE_WORLD_FLAGS) {
  const key = normalizeRegionKey(regionId, isFrontMode);
  return !!(key && flags?.[key] === true);
}

const datasetCache = new Map();
// Explicit static file URLs work both in the static production server and
// module-aware development servers; a transformed directory URL may lose its
// trailing slash. Constructing URLs does not fetch or preload any region.
const datasetUrls = Object.freeze({
  blackglass_reach: new URL('./native-hit-data/blackglass_reach.json', import.meta.url),
  shattered_front: new URL('./native-hit-data/shattered_front.json', import.meta.url),
  iron_march: new URL('./native-hit-data/iron_march.json', import.meta.url),
  citadel: new URL('./native-hit-data/citadel.json', import.meta.url),
});

export async function loadRegionNativeData(regionKey, baseUrl = null) {
  if (!KNOWN_REGIONS.includes(regionKey)) return null;
  if (datasetCache.has(regionKey)) return datasetCache.get(regionKey);
  const url = baseUrl ? new URL(regionKey + '.json', baseUrl) : datasetUrls[regionKey];
  const pending = fetch(url, { cache: 'force-cache' })
    .then(async res => {
      if (!res.ok) throw new Error('Native hit dataset HTTP ' + res.status);
      const text = await res.text();
      const data = JSON.parse(text);
      if (data?.schema !== 'native-world-interaction.v1' || !Array.isArray(data.angles)) {
        throw new Error('Invalid native hit dataset schema');
      }
      const byAngle = new Map();
      for (const entry of data.angles) byAngle.set(entry.a, entry.l);
      return { ...data, byAngle, rawBytes: text.length };
    })
    .catch(err => {
      datasetCache.delete(regionKey);
      throw err;
    });
  datasetCache.set(regionKey, pending);
  return pending;
}

function pointInPoly(px, py, poly) {
  if (!poly || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const hit = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}

function polyPath(ctx, pts, close = true) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

function distToBbox(px, py, bbox) {
  const dx = px < bbox[0] ? bbox[0] - px : px > bbox[2] ? px - bbox[2] : 0;
  const dy = py < bbox[1] ? bbox[1] - py : py > bbox[3] ? py - bbox[3] : 0;
  return Math.hypot(dx, dy);
}

function frameWorldSpan(frame, meta) {
  if (frame?.relativeWidth > 0 && frame?.projectionWidth > 0) {
    const orthoW = frame.projectionWidth * frame.relativeWidth;
    return { orthoW, orthoH: orthoW * (frame.size[1] / frame.size[0]) };
  }
  const orthoH = meta?.camera?.ortho || 179;
  const ratio = frame?.size ? frame.size[0] / frame.size[1] : 720 / 880;
  return { orthoW: orthoH * ratio, orthoH };
}

export function createNativeWorldInteraction({
  regionKey,
  dataset,
  getFocus,
  getHover,
  getIntel,
  getTerritory,
  getFrameState,
  isFront,
}) {
  let lastRenderMs = 0;
  let lastHitMs = 0;
  let hitCount = 0;
  let hoverId = null;

  // Project all landmarks for a given frame & viewport rect with 0.00 px drift
  function projectTargets(frame, view, meta) {
    if (!frame || !view || !dataset) return [];
    const angleData = dataset.byAngle.get(frame.angle) || dataset.angles[0]?.l;
    if (!angleData) return [];
    const { orthoW, orthoH } = frameWorldSpan(frame, meta);
    const sx = view.width / orthoW;
    const sy = view.height / orthoH;
    const targets = [];

    for (const [id, metaLm] of Object.entries(dataset.landmarks)) {
      const pin = frame.pins?.[id];
      const entry = angleData[id];
      if (!pin || !entry) continue;
      const pinX = view.x + pin[0] * view.width;
      const pinY = view.y + pin[1] * view.height;
      const depth = Number.isFinite(pin[2]) ? pin[2] : 500;
      const toScreen = pt => [pinX + pt[0] * sx, pinY + pt[1] * sy];

      const plinth = entry.p ? entry.p.map(toScreen) : [];
      const centroid = entry.c ? toScreen(entry.c) : [pinX, pinY];
      const kind = metaLm.kind || 'architecture';

      if (kind === 'waypoint') {
        const rPx = Math.max(14, metaLm.r * sx);
        targets.push({
          id,
          kind,
          depth,
          pin: [pinX, pinY],
          centroid,
          apex: [centroid[0], centroid[1] - rPx],
          plinth,
          poly: null,
          occZone: null,
          bbox: [centroid[0] - rPx, centroid[1] - rPx, centroid[0] + rPx, centroid[1] + rPx],
          radiusPx: rPx,
          occluded: false,
        });
        continue;
      }

      const poly = entry.h ? entry.h.map(toScreen) : [];
      const occZone = entry.o ? entry.o.map(toScreen) : null;
      const apex = entry.a ? toScreen(entry.a) : [pinX, pinY - 12];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of poly) {
        if (p[0] < minX) minX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] > maxY) maxY = p[1];
      }
      if (!Number.isFinite(minX)) {
        minX = pinX - 18; maxX = pinX + 18; minY = pinY - 18; maxY = pinY + 18;
      }

      targets.push({
        id,
        kind,
        depth,
        pin: [pinX, pinY],
        centroid,
        apex,
        plinth,
        poly,
        occZone,
        bbox: [minX, minY, maxX, maxY],
        occluded: frame.visiblePins?.[id] === false && dataset.region !== 'citadel',
      });
    }
    return targets;
  }

  // Deterministic overlapping-target hit resolution:
  // 1. Exclude occluded foreground rock zones
  // 2. Priority 1: exact architectural polygon hit, sorted by ascending camera depth (foreground wins)
  // 3. Priority 2: 44x44 px mobile touch-floor fallback sorted by visibility -> depth -> nearest centroid
  function hitTest(screenX, screenY) {
    const t0 = performance.now();
    const fs = getFrameState?.();
    if (!fs?.frame || !fs?.viewport) {
      lastHitMs = performance.now() - t0;
      return null;
    }
    const targets = projectTargets(fs.frame, fs.viewport, fs.meta);
    const exactHits = [];
    const floorHits = [];

    for (const t of targets) {
      // Explicit foreground rock occlusion rejection (e.g. Burned Archive ridge 085-175 deg)
      if (t.occZone && pointInPoly(screenX, screenY, t.occZone)) continue;

      if (t.kind === 'waypoint') {
        const d = Math.hypot(screenX - t.centroid[0], screenY - t.centroid[1]);
        if (d <= Math.max(TOUCH_FLOOR_RADIUS, t.radiusPx)) {
          floorHits.push({ target: t, dist: d, exact: d <= t.radiusPx });
        }
        continue;
      }

      if (t.poly && pointInPoly(screenX, screenY, t.poly)) {
        const dist = Math.hypot(screenX - t.centroid[0], screenY - t.centroid[1]);
        exactHits.push({ target: t, dist });
        continue;
      }

      // Accessible 44x44 px touch floor around building silhouette/centroid
      const dBox = distToBbox(screenX, screenY, t.bbox);
      const dCen = Math.hypot(screenX - t.centroid[0], screenY - t.centroid[1]);
      if (dBox <= 14 || dCen <= TOUCH_FLOOR_RADIUS) {
        floorHits.push({ target: t, dist: dCen, exact: false });
      }
    }

    let chosen = null;
    let method = 'none';

    if (exactHits.length) {
      exactHits.sort((a, b) => (a.target.depth - b.target.depth) || (a.dist - b.dist));
      chosen = exactHits[0].target;
      method = exactHits.length > 1 ? 'exact-depth-priority' : 'exact-polygon';
    } else if (floorHits.length) {
      floorHits.sort((a, b) =>
        (Number(a.target.occluded) - Number(b.target.occluded)) ||
        (a.target.depth - b.target.depth) ||
        (a.dist - b.dist)
      );
      chosen = floorHits[0].target;
      method = chosen.kind === 'waypoint' ? 'waypoint' : 'touch-floor-44px';
    }

    lastHitMs = performance.now() - t0;
    if (chosen) hitCount++;
    return chosen ? { id: chosen.id, kind: chosen.kind, depth: chosen.depth, method, centroid: chosen.centroid, apex: chosen.apex } : null;
  }

  // --- LAYER 1: Location Discoverability (restrained grounded plinths & waypoint) ---
  function paintDiscoverabilityLayer(ctx, targets, { light, time, motion, interactive, focusId }) {
    const dayBoost = light < 0.35 ? 1 : 0;
    const pulse = (!interactive && motion) ? 0.5 + 0.5 * Math.sin(time * 1.4) : 0.5;

    for (const t of targets) {
      const isSelected = t.id === focusId;
      if (t.kind === 'waypoint') {
        // Grounded non-architectural route waypoint (world_exploration)
        const [cx, cy] = t.centroid;
        const r = Math.max(10, Math.min(18, t.radiusPx * 0.72));
        ctx.save();
        if (t.plinth.length >= 3) {
          polyPath(ctx, t.plinth, true);
          ctx.strokeStyle = dayBoost ? 'rgba(8,19,29,0.55)' : 'rgba(8,19,29,0.40)';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = isSelected ? '#e8f7ff' : '#9ed4e6';
          ctx.globalAlpha = isSelected ? 0.92 : 0.42 + pulse * 0.14;
          ctx.lineWidth = isSelected ? 1.8 : 1.2;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        // Subtle grounded compass diamond at center
        const d = isSelected ? 6.5 : 5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - d);
        ctx.lineTo(cx + d, cy);
        ctx.lineTo(cx, cy + d);
        ctx.lineTo(cx - d, cy);
        ctx.closePath();
        ctx.fillStyle = isSelected ? '#b9ebff' : 'rgba(158,212,230,0.68)';
        ctx.globalAlpha = isSelected ? 0.95 : 0.65;
        ctx.fill();
        ctx.strokeStyle = '#08131de0';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (t.plinth.length < 3) continue;
      ctx.save();
      polyPath(ctx, t.plinth, true);
      // Dark ground-contact backing for daylight snow legibility
      ctx.strokeStyle = dayBoost ? 'rgba(8,19,29,0.48)' : 'rgba(6,14,22,0.34)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Subtle grounded slate/ice discoverability ring
      ctx.strokeStyle = dayBoost ? '#d4e8f0' : '#a8cfe0';
      ctx.globalAlpha = isSelected ? 0.55 : (0.20 + light * 0.10 + pulse * 0.06);
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.restore();
    }
  }

  // --- LAYER 3 & LAYER 4: Faction Identity + Authoritative Strategic World State ---
  // Strictly scoped to conflict-capable regions (Shattered Front) with authoritative territory data.
  // NEVER fabricates faction ownership or control on non-conflict regions!
  function paintFactionAndStrategicLayers(ctx, targets, territory, { light, time, motion, interactive }) {
    const list = Array.isArray(territory) ? territory : territory?.sectors;
    if (!dataset?.conflictCapable || !isFront?.() || !list?.length) return;
    const byId = new Map(list.map(s => [s.id, s]));
    const neutral = (!Array.isArray(territory) && territory?.neutral) || NEUTRAL_TONE;
    const pulse = (!interactive && motion) ? 0.5 + 0.5 * Math.sin(time * 1.9) : 0.5;

    for (const t of targets) {
      const s = byId.get(t.id);
      if (!s || t.plinth.length < 3) continue;

      ctx.save();
      polyPath(ctx, t.plinth, true);

      // Layer 3: Grounded Faction Identity tint (only when authoritative owner or single-faction influence exists)
      const factionTint = s.state === 'contested' ? null : (s.ownerTint || s.windowTint || null);
      if (factionTint) {
        ctx.fillStyle = factionTint;
        ctx.globalAlpha = s.ownerColor ? (0.14 + light * 0.06) : (0.09 + light * 0.04);
        ctx.fill();
      }

      // Contrast backing stroke for both Day snow and Night terrain
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#08131de8';
      ctx.lineWidth = 3.4;
      ctx.stroke();

      // Layer 4: Authoritative Strategic World State (Neutral / Influence Building / Threshold / Contested / Controlled)
      if (s.state === 'controlled' && s.ownerColor) {
        // Solid controlled faction ring
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = s.ownerColor;
        ctx.lineWidth = 2.1;
        ctx.setLineDash([]);
        ctx.stroke();
      } else if (s.state === 'contested') {
        // Quiet neutral high-contrast dispute perimeter (no rainbow clutter)
        if (s.ownerColor) {
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = s.ownerColor;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([]);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = '#effaff';
        ctx.lineWidth = 1.85;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
      } else if (s.state === 'threshold') {
        // Bold dense dashed ring signaling 2/2 threshold reached
        ctx.globalAlpha = 0.94;
        ctx.strokeStyle = s.windowColor || s.ownerColor || neutral;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 3]);
        ctx.stroke();
      } else if (s.state === 'building') {
        // Measured dashed ring signaling active influence building
        ctx.globalAlpha = 0.80 + pulse * 0.14;
        ctx.strokeStyle = s.windowColor || s.ownerColor || neutral;
        ctx.lineWidth = 1.7;
        ctx.setLineDash([4, 5]);
        ctx.stroke();
      } else {
        // Neutral / Unconfirmed: quiet dotted slate ring
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = neutral;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([1.5, 3.8]);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // --- LAYER 2: Active Player Selection & Hover (1.5-2 px crisp architectural silhouette highlight) ---
  function paintSelectionLayer(ctx, targets, territory, { light, focusId, hoverTargetId }) {
    const activeIds = [];
    if (hoverTargetId && hoverTargetId !== focusId) activeIds.push({ id: hoverTargetId, selected: false });
    if (focusId) activeIds.push({ id: focusId, selected: true });
    if (!activeIds.length) return;

    const tList = Array.isArray(territory) ? territory : territory?.sectors;
    const sectorById = (dataset?.conflictCapable && tList?.length)
      ? new Map(tList.map(s => [s.id, s]))
      : null;

    for (const item of activeIds) {
      const t = targets.find(x => x.id === item.id);
      if (!t || !t.poly || t.poly.length < 3) continue;

      const s = sectorById?.get(t.id);
      const accent = s
        ? (s.state === 'contested' ? '#effaff' : (s.ownerColor || s.windowColor || '#cfe9f5'))
        : '#d6f0fb';

      ctx.save();
      // Clip out occluded foreground rock ridge if present
      if (t.occZone && t.occZone.length >= 3) {
        ctx.beginPath();
        ctx.rect(-20, -20, ctx.canvas.width + 40, ctx.canvas.height + 40);
        ctx.moveTo(t.occZone[0][0], t.occZone[0][1]);
        for (let i = 1; i < t.occZone.length; i++) ctx.lineTo(t.occZone[i][0], t.occZone[i][1]);
        ctx.closePath();
        ctx.clip('evenodd');
      }

      polyPath(ctx, t.poly, true);
      // Restrained architectural luminance lift
      ctx.fillStyle = accent;
      ctx.globalAlpha = item.selected ? (0.09 + light * 0.05) : 0.05;
      ctx.fill();

      // Dark backing contour so silhouette reads cleanly against daylight snow
      ctx.strokeStyle = 'rgba(7,16,24,0.82)';
      ctx.globalAlpha = item.selected ? 0.85 : 0.50;
      ctx.lineWidth = item.selected ? 3.4 : 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Crisp 1.5-2 px silhouette highlight
      ctx.strokeStyle = accent;
      ctx.globalAlpha = item.selected ? 0.96 : 0.62;
      ctx.lineWidth = item.selected ? 1.85 : 1.25;
      ctx.stroke();

      // Subtle grounded plinth accent on selection
      if (item.selected && t.plinth.length >= 3) {
        polyPath(ctx, t.plinth, true);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Main render entry called inside atlas.js Canvas2D pass
  function render(ctx, frame, view, opts) {
    const t0 = performance.now();
    const targets = projectTargets(frame, view, opts.meta);
    const focusId = getFocus?.() || null;
    const hoverTargetId = getHover?.() ?? hoverId;

    paintDiscoverabilityLayer(ctx, targets, { ...opts, focusId });
    paintFactionAndStrategicLayers(ctx, targets, opts.territory, opts);
    paintSelectionLayer(ctx, targets, opts.territory, { ...opts, focusId, hoverTargetId });

    lastRenderMs = performance.now() - t0;
  }

  return {
    regionKey,
    datasetBytes: dataset?.rawBytes || 0,
    conflictCapable: !!dataset?.conflictCapable,
    render,
    hitTest,
    setHover(id) { hoverId = id || null; },
    getTargets() {
      const fs = getFrameState?.();
      if (!fs?.frame || !fs?.viewport) return [];
      return projectTargets(fs.frame, fs.viewport, fs.meta);
    },
    getMetrics() {
      return {
        regionKey,
        datasetBytes: dataset?.rawBytes || 0,
        lastRenderMs: Number(lastRenderMs.toFixed(4)),
        lastHitMs: Number(lastHitMs.toFixed(4)),
        hitCount,
        conflictCapable: !!dataset?.conflictCapable,
      };
    },
  };
}
