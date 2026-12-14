/* Adapted from Cinderbanner a3da16da3c180ac66467b0dfd149ec9ac909764c.
 * Copyright (c) 2026 Brett Prejeant, MIT; see docs/third-party/cinderbanner.MIT.txt.
 * Only terrain batching, bounded orthographic framing, light-space fit and
 * the contact-shadow primitive are included. No game/model/input code. */
import * as THREE from "three";
import {PITCH,YAW,HALF_X,HALF_Y} from "./courierProjection";
export class Batch {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.fill = []; this.amb = []; }
  vert(p, n, uv, c, f, m) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]); this.col.push(c[0], c[1], c[2]); this.fill.push(f); this.amb.push(m); }
  // a,b,c,d counter-clockwise seen from outside; cols are [r,g,b] per corner
  quad(a, b, c, d, n, uvs, cols, fill, amb = 0) {
    const P = [a, b, c, a, c, d], U = [uvs[0], uvs[1], uvs[2], uvs[0], uvs[2], uvs[3]], C = [cols[0], cols[1], cols[2], cols[0], cols[2], cols[3]];
    for (let i = 0; i < 6; i++) this.vert(P[i], n, U[i], C[i], fill, amb);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFill', new THREE.Float32BufferAttribute(this.fill, 1));
    g.setAttribute('aAmb', new THREE.Float32BufferAttribute(this.amb, 1));
    return g;
  }
}

export const sunDir = (azDeg, elDeg) => { // unit vector pointing FROM the scene TOWARD the sun
  const az = THREE.MathUtils.degToRad(azDeg), el = THREE.MathUtils.degToRad(elDeg);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
};

// Fit an orthographic shadow camera to the map's bounding box, in the light's own frame. Tight bounds = more
// texels per tile = less bias needed = no acne and no peter-panning on the terrace lips.
export function fitShadowCamera(light, box) {
  const target = new THREE.Vector3(); box.getCenter(target);
  const dir = light.position.clone().sub(light.target.position).normalize();
  const dist = box.getSize(new THREE.Vector3()).length() * 0.75 + 4;
  light.target.position.copy(target); light.position.copy(target).addScaledVector(dir, dist);
  light.target.updateMatrixWorld(); light.updateMatrixWorld();
  const view = new THREE.Matrix4().lookAt(light.position, target, new THREE.Vector3(0, 1, 0)).setPosition(light.position).invert();
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const c = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(view);
    min.min(c); max.max(c);
  }
  const cam = light.shadow.camera, pad = 0.35;
  cam.left = min.x - pad; cam.right = max.x + pad; cam.bottom = min.y - pad; cam.top = max.y + pad;
  cam.near = Math.max(0.1, -max.z - pad); cam.far = -min.z + pad;
  cam.updateProjectionMatrix();
}


let shadowTex=null;
const SHADOW_CORE = 0.46;          // multiply factor at the core. c3 measured on-screen R ~0.36 at 0.035 (target
                                    // 0.40); the 0.045 round made the 2-second test read 'contact shadow missing/
                                    // indistinct' on robed units, so core goes back down and the FLOOR below buys
                                    // the coverage instead
const SHADOW_TINT = 0.96;           // blue lift: c3 measured on-screen (R,G,B)=(0.36,0.43,0.69) with the old 1.31
                                    // authored tint — the grade's cool split-tone ALREADY pushes shade blue ~1.4x,
                                    // so authoring another 1.3x doubled it to 0.69 against the 0.46 target. Near-
                                    // neutral authored + grade's own cool = lands (0.40,~0.44,~0.48).
export function getShadowTex() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const v = Math.round(SHADOW_CORE * 255), vb = Math.min(255, Math.round(SHADOW_CORE * SHADOW_TINT * 255));
  const m = Math.round(255 - (255 - v) * 0.42), mb = Math.round(255 - (255 - vb) * 0.42);
  const grd = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  grd.addColorStop(0, `rgb(${v},${v},${vb})`); grd.addColorStop(0.34, `rgb(${v},${v},${vb})`);
  grd.addColorStop(0.70, `rgb(${m},${m},${mb})`); grd.addColorStop(1, 'rgb(255,255,255)');
  g.fillStyle = 'rgb(255,255,255)'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c); shadowTex.colorSpace = THREE.NoColorSpace;
  shadowTex.generateMipmaps = false; shadowTex.minFilter = THREE.LinearFilter; shadowTex.magFilter = THREE.LinearFilter;
  return shadowTex;
}
export function releaseShadowTexture(){
  shadowTex?.dispose();shadowTex=null;
}
// Orthographic BattleCamera direction/basis and subject band, adapted to
// Alpha Husky's locked 10x7 projection and its independent portrait extent.
export function makeCourierCamera(){
  const pitch=PITCH, yaw=YAW, DIST=40;
  const cp=Math.cos(pitch),sp=Math.sin(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw);
  const view=new THREE.OrthographicCamera(-HALF_X,HALF_X,HALF_Y,-HALF_Y,.1,100);
  const focus=new THREE.Vector3();
  const dir=new THREE.Vector3(sy*cp,sp,cy*cp);
  const up=new THREE.Vector3(-sp*sy,cp,-sp*cy);
  view.position.copy(focus).addScaledVector(dir,DIST);
  view.lookAt(focus);
  view.position.addScaledVector(up,.03*(view.top-view.bottom));
  view.updateProjectionMatrix();
  view.updateMatrixWorld(true);
  return {view,sx:view.right-view.left,sy:view.top-view.bottom};
}
