// The valuables (one per resource type), their "still needs" ghosts and the dashed slot footprint.
// Lifted from the approved sample kit/locker.html and extended with the 4th resource (pearl) and a scale.
// Every item stands on y = 0 (its local origin is the centre of its footprint on the shelf).

import * as THREE from "three";
import { paint, piece, col, shared } from "./gouache.js";
import { RESOURCES } from "./theme.js";

function goldGeo() {
  const g = new THREE.BoxGeometry(0.34, 0.2, 0.52); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.7); p.setZ(i, p.getZ(i) * 0.82); }
  g.computeVertexNormals(); g.translate(0, 0.1, 0); return g;
}
export const GEO = {
  bar: goldGeo(),
  coin: new THREE.CylinderGeometry(0.16, 0.16, 0.07, 24),
  gem: new THREE.OctahedronGeometry(0.2, 0),
  pearl: new THREE.SphereGeometry(0.17, 24, 16),
};

/** Approximate footprint (x, z) and height of one item at scale 1, for layout. */
export const ITEM_SIZE = { w: 0.36, d: 0.52, h: 0.42 };

const MAT = RESOURCES.map((r) => ({ main: paint(r.color), face: paint(r.face) }));

/**
 * One solid valuable of resource index r (0..3). Returns a Group standing on y=0.
 * group.userData.spin is set for gems (rotate it slowly for sparkle).
 */
export function makeItem(r, scale = 1) {
  const g = new THREE.Group();
  const shape = RESOURCES[r].shape;
  if (shape === "bar") {
    g.add(piece(GEO.bar, MAT[r].main));
  } else if (shape === "coins") {
    for (let i = 0; i < 4; i++) {
      const c = piece(GEO.coin, i % 2 ? MAT[r].face : MAT[r].main, { thin: true });
      c.position.set(Math.sin(i * 2.1) * 0.02, 0.035 + i * 0.072, Math.cos(i * 1.7) * 0.02); g.add(c);
    }
  } else if (shape === "gem") {
    const gem = piece(GEO.gem, MAT[r].main); gem.scale.set(1, 1.3, 1); gem.position.y = 0.27; g.add(gem); g.userData.spin = gem;
  } else {
    const pearl = piece(GEO.pearl, MAT[r].main); pearl.position.y = 0.17; g.add(pearl);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: col("#f3eefb") }));
    shine.position.set(-0.07, 0.26, 0.1); g.add(shine);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Shared translucent "still needs" materials, one per resource. Animate .color / .opacity to flash. */
export const GHOST_MAT = RESOURCES.map((r) => new THREE.MeshBasicMaterial({ color: col(r.color), transparent: true, opacity: 0.36, depthWrite: false }));

/** A translucent hint of a missing item (no outline). Same footprint as makeItem. */
export function makeGhost(r, scale = 1, mat = GHOST_MAT[r]) {
  const g = new THREE.Group();
  const shape = RESOURCES[r].shape;
  if (shape === "bar") g.add(new THREE.Mesh(GEO.bar, mat));
  else if (shape === "coins") for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(GEO.coin, mat); c.position.y = 0.035 + i * 0.072; g.add(c); }
  else if (shape === "gem") { const gm = new THREE.Mesh(GEO.gem, mat); gm.scale.set(1, 1.3, 1); gm.position.y = 0.27; g.add(gm); }
  else { const p = new THREE.Mesh(GEO.pearl, mat); p.position.y = 0.17; g.add(p); }
  g.scale.setScalar(scale);
  return g;
}

const DASH_VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const DASH_FRAG = `varying vec2 vUv; uniform vec3 uColor; uniform float uTime; uniform float uAlpha;
void main(){
  vec2 p = vUv - 0.5; vec2 q = abs(p) - vec2(0.36);
  float d = length(max(q,0.0)) + min(max(q.x,q.y),0.0) - 0.08;
  float band = 1.0 - smoothstep(0.012, 0.04, abs(d));
  float per = atan(p.y, p.x) / 6.2831853;
  float dash = smoothstep(0.35, 0.45, fract(per * 12.0 - uTime * 0.25)) * (1.0 - smoothstep(0.85, 0.95, fract(per * 12.0 - uTime * 0.25)));
  float fill = (1.0 - smoothstep(-0.02, 0.0, d)) * 0.12;
  float a = (band * dash * 0.95 + fill) * uAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor * 0.82, a);
}`;
/**
 * Dashed slot footprint lying flat on a shelf (y = 0.012). Its own material:
 * set dash.material.uniforms.uColor.value / uAlpha.value to recolour or fade it.
 */
export function makeDash(r, w = 0.42, d = 0.56) {
  const m = new THREE.ShaderMaterial({
    vertexShader: DASH_VERT, fragmentShader: DASH_FRAG, transparent: true, depthWrite: false,
    uniforms: { uColor: { value: col(RESOURCES[r].color) }, uTime: shared.uTime, uAlpha: { value: 1 } },
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.y = 0.012; return p;
}
