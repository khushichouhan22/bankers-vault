// Gouache-on-paper materials, ink outlines and small scene helpers.
// Lifted verbatim (logic and constants) from the approved sample kit/locker.html.
// Every painted object in the scene must be built with paint() + piece() from here.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PALETTE, STATUS_COLOR } from "./theme.js";

THREE.ColorManagement.enabled = false; // author colours exactly as written (gouache hexes)

/** Sun direction used by every painted material. */
export const LIGHT = new THREE.Vector3(0.15, 0.82, 0.55).normalize();

/**
 * Uniforms shared by every material. The scene must update them:
 *  - shared.uTime.value  = seconds (every frame)
 *  - shared.uDpr.value   = renderer pixel ratio (on resize)
 *  - shared.uWpp.value   = world units per CSS pixel = camera view height / canvas CSS height (on resize/zoom)
 */
export const shared = { uTime: { value: 0 }, uDpr: { value: 1 }, uWpp: { value: 0.01 } };

const VERT = /* glsl */`
varying vec3 vN; varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position,1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */`
uniform vec3 uColor; uniform vec3 uLight; uniform vec3 uTint; uniform float uTintAmt;
uniform float uEmissive; uniform float uDpr; uniform float uOpacity;
varying vec3 vN; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  float d = dot(n, uLight);
  float lit = smoothstep(-0.12, 0.5, d);
  vec3 warm  = uColor * vec3(1.05, 1.015, 0.94);
  vec3 shade = uColor * mix(vec3(1.0), vec3(0.64,0.80,0.84), 0.75) * 0.80;   // cool teal shade
  vec3 c = mix(shade, warm, lit);
  c *= 1.0 + 0.05 * clamp(n.y, 0.0, 1.0);
  // flat-bristle brush texture, pinned to the picture plane
  vec2 fc = gl_FragCoord.xy / uDpr;
  float along = vn(vec2(fc.x*0.045 + fc.y*0.03, fc.y*0.22 - fc.x*0.07));
  float grain = vn(fc*0.9);
  c *= 0.955 + 0.075*along + 0.035*(grain-0.5);
  c = mix(c, uTint, uTintAmt);
  c += uColor * uEmissive;
  gl_FragColor = vec4(c, uOpacity);
}`;
const HULL_VERT = /* glsl */`
uniform float uPx; uniform float uWpp; uniform float uDpr;
void main(){
  vec4 w = modelMatrix * vec4(position,1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  float wob = 0.82 + 0.36 * sin(dot(position, vec3(9.1,7.3,5.7)));
  w.xyz += n * uPx * uWpp * uDpr * wob;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const HULL_FRAG = /* glsl */`uniform vec3 uInk; uniform float uOpacity; void main(){ gl_FragColor = vec4(uInk, uOpacity); }`;

export const col = (hex) => new THREE.Color(hex);

/**
 * A matte gouache material. Per-material uniforms you may animate:
 *  uColor (THREE.Color), uTint (THREE.Color) + uTintAmt (0..1, e.g. red flash), uEmissive (0..1, glow), uOpacity.
 * Materials are cheap but not free: share one per colour where you can (see paintCached).
 */
export function paint(hex, opts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: !!opts.transparent, depthWrite: opts.transparent ? false : true,
    uniforms: {
      uColor: { value: col(hex) }, uLight: { value: LIGHT }, uTint: { value: col(STATUS_COLOR.blocked) },
      uTintAmt: { value: 0 }, uEmissive: { value: 0 }, uDpr: shared.uDpr, uOpacity: { value: 1 },
    },
  });
}
const _paintCache = new Map();
/** Shared (do not animate!) material per hex. Use paint() when you need per-object tint/glow. */
export function paintCached(hex) {
  if (!_paintCache.has(hex)) _paintCache.set(hex, paint(hex));
  return _paintCache.get(hex);
}

const hullMat = (px = 1.5) => new THREE.ShaderMaterial({
  vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide,
  uniforms: { uPx: { value: px }, uWpp: shared.uWpp, uDpr: shared.uDpr, uInk: { value: col(PALETTE.outline) }, uOpacity: { value: 1 } },
});
export const HULL = hullMat(2.3);
export const HULL_THIN = hullMat(1.5);

const _hullCache = new WeakMap();
export function smoothHull(geo) {
  if (_hullCache.has(geo)) return _hullCache.get(geo);
  const g = geo.clone(); g.deleteAttribute("normal"); if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const m = mergeVertices(g, 1e-3); m.computeVertexNormals();
  _hullCache.set(geo, m);
  return m;
}

/** A painted mesh with an ink outline. Returns a Group; the coloured mesh is group.userData.mesh. */
export function piece(geo, mat, { outline = true, thin = false } = {}) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(geo, mat);
  g.add(mesh);
  if (outline) g.add(new THREE.Mesh(smoothHull(geo), thin ? HULL_THIN : HULL));
  g.userData.mesh = mesh;
  return g;
}

export const rbox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
export const at = (obj, x, y, z) => (obj.position.set(x, y, z), obj);

/* Soft teal contact shadow */
function blobTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, "rgba(60,115,105,0.5)"); gr.addColorStop(0.55, "rgba(70,125,115,0.22)"); gr.addColorStop(1, "rgba(70,125,115,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
let _blob = null;
/** A flat soft shadow, lying on the XZ plane. */
export function blob(w, d, op = 1) {
  _blob ||= blobTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: _blob, transparent: true, depthWrite: false, opacity: op }));
  m.rotation.x = -Math.PI / 2; return m;
}

/** Radial white glow texture, for lamp halos (THREE.Sprite with SpriteMaterial({map, color})). */
let _glow = null;
export function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,0.95)"); gr.addColorStop(0.35, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _glow = new THREE.CanvasTexture(c); return _glow;
}

/** Camera used by the approved sample: orthographic, 30 degrees elevation, 45 degrees azimuth. */
export const CAMERA_ELEV = THREE.MathUtils.degToRad(30);
export const CAMERA_AZIM = Math.PI / 4;
