// Native World Interaction V1 — Unified Data-Driven Canvas2D Architecture (All 4 Regions)
// Zero runtime 3D, zero terrain rebuilds, lazy-loaded per-region datasets, per-region feature flags.
import {paintFactionPresence} from "./faction-presence.mjs?v=1";

export const NATIVE_WORLD_FLAGS = Object.freeze({
  blackglass_reach: true,
  shattered_front: true,
  iron_march: true,
  citadel: true,
});

const KNOWN_REGIONS = Object.freeze([
  'blackglass_reach',
  'shattered_front',
  'iron_march',
  'citadel',
]);

const TOUCH_FLOOR_RADIUS = 22; // 44x44 px minimum mobile touch target

// Illumination colors belong to existing architectural materials, not to
// faction state or availability. They are reflected light, never map glyphs.
// Different material temperatures reinforce the existing silhouette/function.
const ARCHITECTURAL_LIGHT = Object.freeze({
  alpha_network_hq: [183,215,232,.36], // command glass
  howl_treasury: [224,193,137,.64], // warm vault frontage
  alpha_den: [216,182,130,.66], // welcoming room light
  testnet_wastes_dojo: [211,148,100,.58], // training hall lamps
  abandoned_wallets: [174,185,209,.55], // terminal screens
  vault_forge: [229,148,82,.68], // reflected forge warmth
  chain_gate: [145,203,210,.43], // gate mechanisms
  burned_archive: [182,173,204,.32], // archive glass
  broken_contracts: [210,181,131,.58], // contract hall
  dead_relay_exchange: [148,211,223,.40], // relay hardware
  blood_moon_tower: [210,161,142,.48], // existing tower's warm material; no event state
  phantom_nodes: [154,203,219,.36], // machinery
  moon_lab: [180,183,217,.39], // lab glass
  edge_of_chain: [214,183,139,.64], // entrance lamps
  oracle_void_doorway: [166,207,195,.48], // doorway material
  signal_recovery: [154,205,220,.38],
  defense_line: [206,182,141,.62],
  recon_outpost: [178,194,217,.38],
  supply_approach: [220,184,130,.65],
});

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
  getNames,
  getTerritory,
  getFrameState,
  isFront,
}) {
  let lastRenderMs = 0;
  let lastHitMs = 0;
  let hitCount = 0;
  let hoverId = null, nameCount=0;
  let factionPresence={sectors:0,hardware:0,decals:0};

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

  // Exclude real foreground occluders from a local light. The polygon is used
  // ONLY as an invisible clip, never stroked or filled with a flat shape.
  // Drawing occurs on the original terrain, preserving its texture.
  function clipOutside(ctx, polygon, view) {
    if (!polygon?.length) return;
    ctx.beginPath();
    ctx.rect(-1, -1, view.viewportWidth+2, view.viewportHeight+2);
    ctx.moveTo(polygon[0][0],polygon[0][1]);
    for(let i=1;i<polygon.length;i++)ctx.lineTo(polygon[i][0],polygon[i][1]);
    ctx.closePath();
    ctx.clip('evenodd');
  }

  function paintArchitectureLight(ctx, targets, view, { light, focusId, territory, interactive, presenceLights }) {
    const night=Math.max(0,Math.min(1,light));
    const strength=.70 - .07 * night;
    // One low-cost feathered material lift per visible landmark. Unlike a
    // glowing pin it has no center-dot, edge stroke, plaque, or icon; the
    // underlying roof/face texture and structure remain visible.
    const frontToBack = [...targets].sort((a,b)=>a.depth-b.depth);
    const list = dataset.conflictCapable && isFront?.()
      ? (Array.isArray(territory) ? territory : territory?.sectors) : null;
    const confirmedOwners = new Map((list || []).filter(s=>s.confirmed && s.ownerColor).map(s=>[s.id,s.ownerColor]));
    for(const [index,t] of frontToBack.entries()) {
      const material=ARCHITECTURAL_LIGHT[t.id];
      if(!material||t.occluded||t.poly?.length<3)continue;
      const [left,top,right,bottom]=t.bbox;
      const w=right-left,h=bottom-top;
      if(w<4||h<4||right<0||left>view.viewportWidth||bottom<0||top>view.viewportHeight)continue;
      const [red,green,blue,face]=material;
      // Tall archive and relay silhouettes include adjoining snowy ledges;
      // in daylight keep the response on their lower visible equipment faces.
      // Supply's roof lights are higher than the ground contact. At night
      // the accepted original placement remains exactly the same.
      const dayFace=t.id==='dead_relay_exchange' ? .68 : t.id==='burned_archive' ? .62 : t.id==='supply_approach' ? .48 : t.id==='blood_moon_tower' ? .62 : face;
      const daySpread=dayFace===face ? .43 : .30;
      const cx=t.centroid[0],cy=top+h*(dayFace+(face-dayFace)*night);
      const sx=Math.max(2,w*.47),sy=Math.max(3,h*(daySpread+(.43-daySpread)*night));
      ctx.save();
      polyPath(ctx,t.poly);ctx.clip();
      clipOutside(ctx,t.occZone,view);
      // Overlapping architecture must not be illuminated through the front
      // building. No new hit geometry or selection priority is involved.
      for(let n=0;n<index;n++){
        const other=frontToBack[n];
        if(other.poly?.length&&other.bbox[0]<right&&other.bbox[2]>left&&other.bbox[1]<bottom&&other.bbox[3]>top)
          clipOutside(ctx,other.poly,view);
      }
      ctx.translate(cx,cy);ctx.scale(sx,sy);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      const tone='rgba('+red+','+green+','+blue+',';
      // Broad plateau and gentle feather; the existing structure supplies
      // the shape. No white-hot center or halo outside the architecture.
      g.addColorStop(0,tone+(strength+(focusId===t.id ? .22 : 0))+')');
      g.addColorStop(.40,tone+strength*.92+')');
      g.addColorStop(.75,tone+strength*.26+')');
      g.addColorStop(1,tone+'0)');
      ctx.globalCompositeOperation='soft-light';
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
      // Daylight washes out the existing roof and entrance highlights. A
      // restrained material response amplifies only the original lit texture:
      // overlay preserves black and white endpoints, unlike screen/bloom.
      // The same clip and feather prohibit an exterior halo or marker.
      const daylight=1-night;
      if(daylight>.025){
        const response=ctx.createRadialGradient(0,0,0,0,0,1);
        const materialRGB=[red,green,blue].join(',');
        const alpha=daylight*(t.id==='blood_moon_tower' ? .58 : .68);
        response.addColorStop(0,'rgba('+materialRGB+','+alpha+')');
        response.addColorStop(.4,'rgba('+materialRGB+','+alpha*.90+')');
        response.addColorStop(.75,'rgba('+materialRGB+','+alpha*.26+')');
        response.addColorStop(1,'rgba('+materialRGB+',0)');
        ctx.globalCompositeOperation='overlay';
        if(ctx.globalCompositeOperation==='overlay'){
          ctx.fillStyle=response;ctx.fillRect(-1,-1,2,2);
        }
        ctx.globalCompositeOperation='soft-light';
      }
      // Ownership is never inferred from the current influence window. An
      // existing confirmed owner can tint only a reflected interior light,
      // not the whole territory; counts/control remain explicit in Places.
      const owner=confirmedOwners.get(t.id);
      if(owner&&/^#[0-9a-f]{6}$/i.test(owner)&&!interactive&&!presenceLights){
        const g2=ctx.createRadialGradient(0,0,0,0,0,.80);
        g2.addColorStop(0,owner+'25');g2.addColorStop(.45,owner+'1b');g2.addColorStop(1,owner+'00');
        ctx.fillStyle=g2;ctx.fillRect(-1,-1,2,2);
      }
      ctx.restore();
    }
  }

  // Optional survey captions: only while explicitly requested. Canvas text
  // cannot intercept touches; no pins, backplates, lines or gesture handlers.
  function paintNames(ctx,targets,view,names) {
    if(!names)return 0;
    const placed=[], intel=getIntel?.()?.locations||{};
    ctx.save();ctx.font='600 11px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const short={alpha_network_hq:'Faction HQ',howl_treasury:'Treasury',alpha_den:'Alpha Den',testnet_wastes_dojo:'Dojo',abandoned_wallets:'Recovery',vault_forge:'Forge',chain_gate:'Chain Gate',burned_archive:'Archive',broken_contracts:'Contracts',dead_relay_exchange:'Relay-7',world_exploration:'Exploration',blood_moon_tower:'Blood Moon',phantom_nodes:'Phantom Nodes',moon_lab:'Moon Lab',edge_of_chain:'Chain Edge',oracle_void_doorway:'Oracle',signal_recovery:'Signal Relay',defense_line:'Defense Line',recon_outpost:'Recon Outpost',supply_approach:'Supply Approach'};
    for(const t of [...targets].sort((a,b)=>Number(intel[b.id]?.access==='objective')-Number(intel[a.id]?.access==='objective')||a.depth-b.depth)){
      if(!names[t.id])continue;
      const [l,top,r,bot]=t.bbox;
      // An occluded anchor can still have a real exposed facade. Only name
      // that facade if the already projected polygons leave visible material.
      let anchor=t.centroid;
      if(t.occluded){
        const exposed=p=>pointInPoly(p[0],p[1],t.poly)&&!pointInPoly(p[0],p[1],t.occZone)&&!targets.some(o=>o.depth<t.depth&&pointInPoly(p[0],p[1],o.poly));
        const pts=[t.centroid,...(t.poly||[]).map(p=>[p[0]*.72+t.centroid[0]*.28,p[1]*.72+t.centroid[1]*.28])];
        anchor=pts.find(exposed);
        if(!anchor)continue;
      }
      const x=anchor[0];
      if(x<5||x>view.viewportWidth-5||bot<55||top>view.viewportHeight-115)continue;
      const objective=intel[t.id]?.access==='objective';
      const text=(short[t.id]||names[t.id])+(objective?' · Goal':''),w=ctx.measureText(text).width+8,h=16;
      const choices=t.occluded?[anchor[1],anchor[1]-10,anchor[1]+10]:[top-8,bot+9,anchor[1]];
      const y=choices.find(y=>x-w/2>=4&&x+w/2<=view.viewportWidth-4&&y-h/2>=56&&y+h/2<=view.viewportHeight-117&&!placed.some(q=>Math.abs(q.x-x)<(q.w+w)/2&&Math.abs(q.y-y)<(q.h+h)/2));
      if(y==null)continue;
      ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='#07121b';ctx.strokeText(text,x,y);
      ctx.fillStyle=objective?'#ffe2a5':'#f4f8fc';ctx.fillText(text,x,y);
      placed.push({x,y,w,h});
    }
    ctx.restore();return placed.length;
  }
  // Main render entry called inside atlas.js Canvas2D pass
  function render(ctx, frame, view, opts) {
    const t0 = performance.now();
    const targets = projectTargets(frame, view, opts.meta);
    const focusId = getFocus?.() || null;
    paintArchitectureLight(ctx, targets, view, { ...opts, focusId });
    if(dataset.conflictCapable&&isFront?.()&&opts.presenceLights){
      factionPresence=paintFactionPresence(ctx,targets,frame,view,{...opts,clipLandmark(context,target){
        polyPath(context,target.poly);context.clip();
        clipOutside(context,target.occZone,view);
        const [left,top,right,bottom]=target.bbox;
        for(const other of targets)if(other.depth<target.depth&&other.poly?.length&&other.bbox[0]<right&&other.bbox[2]>left&&other.bbox[1]<bottom&&other.bbox[3]>top)
          clipOutside(context,other.poly,view);
      }});
    }else factionPresence={sectors:0,hardware:0,decals:0};

    nameCount=opts.interactive?0:paintNames(ctx,targets,view,getNames?.());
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
        hitCount, nameCount,
        conflictCapable: !!dataset?.conflictCapable,
        factionPresence:{...factionPresence},
      };
    },
  };
}
