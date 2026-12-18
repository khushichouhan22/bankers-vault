// Main 3D Banker's Vault scene controller.
// Exports createVaultScene({ canvas, tagLayer, reducedMotion }) matching CONTRACT.md section 5.

import * as THREE from "three";
import gsap from "gsap";
import { shared, col, CAMERA_ELEV, CAMERA_AZIM } from "./gouache.js";
import { makeItem } from "./items.js";
import { PALETTE, RESOURCES, RESOURCE_ICON, STATUS_COLOR } from "./theme.js";
import { buildLocker, buildVault, buildTerrace, buildClerk, buildPlinth, buildPlant, buildLampPost } from "./props.js";

const SCENE_STYLE_CSS = `
#tags .tag {
  font-size: 15px;
  font-weight: 600;
  padding: 5px 13px 5px 5px;
  gap: 8px;
  transition: none;
}
#tags .tag .code {
  min-width: 30px;
  height: 26px;
  font-size: 13.5px;
  font-weight: 700;
  padding: 0 8px;
}
#tags .tag .sd {
  width: 9px;
  height: 9px;
}
#tags .tag.vault-tag {
  font-size: 16px;
  padding: 5px 14px 5px 5px;
}
#tags .tag.vault-tag .txt {
  font-weight: 700;
}
#tags .tag.note {
  background: #fff;
  font-size: 14.5px;
  font-weight: 600;
  padding: 6px 13px;
  border: 1.5px dashed var(--alarm);
  box-shadow: var(--shadow);
}
#tags .tag.note.ok {
  border-color: var(--ok);
}

#tags .cmp-card {
  position: absolute;
  left: 0;
  top: 0;
  min-width: 284px;
  max-width: 350px;
  background: var(--paper);
  border-radius: 19px;
  box-shadow: var(--shadow);
  padding: 14px 16px;
  color: var(--ink);
  font-family: var(--body);
  font-size: 15.5px;
  line-height: 1.35;
  font-variant-numeric: lining-nums tabular-nums;
  pointer-events: none;
  border: 1px solid var(--rule);
  will-change: transform, opacity;
}
#tags .cmp-title {
  margin: 0 0 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--rule);
  font-family: var(--display);
  font-variation-settings: "opsz" 144, "SOFT" 100;
  font-weight: 600;
  font-size: 20px;
  line-height: 1.1;
  letter-spacing: -0.015em;
  color: var(--ink);
}
#tags .cmp-title .num {
  font-family: var(--body);
  font-weight: 600;
  font-size: 0.88em;
  letter-spacing: -0.01em;
}
#tags .cmp-rows {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
#tags .cmp-row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px 10px;
  padding: 5px 8px;
  border-radius: 11px;
}
#tags .cmp-row.is-active {
  background: var(--card);
}
#tags .cmp-res {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
}
#tags .cmp-res .ico {
  width: 20px;
  height: 20px;
  flex: none;
}
#tags .cmp-vals {
  color: var(--ink-2);
  font-size: 15px;
  white-space: nowrap;
  text-align: right;
}
#tags .cmp-vals b {
  font-weight: 700;
  color: var(--ink);
}
#tags .cmp-sep {
  opacity: 0.45;
  margin: 0 2px;
}
#tags .cmp-chip {
  min-width: 30px;
  height: 28px;
  padding: 0 9px;
  font-size: 14px;
  font-weight: 700;
}
#tags .cmp-verdict {
  margin-top: 10px;
  padding: 9px 12px;
  border-radius: 12px;
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.3;
  background: var(--card);
  color: var(--ink-2);
}
#tags .cmp-verdict.is-ok {
  background: var(--ok-tint);
  color: var(--ok-text);
}
#tags .cmp-verdict.is-no {
  background: var(--alarm-tint);
  color: var(--alarm-text);
}
#tags .cmp-verdict b {
  font-weight: 700;
}
`;

function ensureSceneStyle() {
  if (document.getElementById("vault-scene-style")) return;
  const style = document.createElement("style");
  style.id = "vault-scene-style";
  style.textContent = SCENE_STYLE_CSS;
  document.head.appendChild(style);
}

const BASE_ROT = Math.PI / 4 - 0.14;
const FRONT_Z = 0.4;
const BACK_Z = -6.2;
const VAULT_Z = 0.4;

const CONF_COLORS = [
  PALETTE.check,
  PALETTE.ledger,
  RESOURCES[2].color,
  PALETTE.primary,
  PALETTE.ok,
  PALETTE.shirt,
];

// Two-tier amphitheater layouts for n = 2..8:
// - At most 4 lockers per row, aligned left-to-right so P0..P(n-1) read naturally.
// - Front row brackets the Hero Vault; back row sits on a raised terrace, staggered by half a pitch,
//   high enough that every shelf clears front roofs and the Vault cupola in screen space.
const LAYOUTS = {
  2: [
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
  ],
  3: [
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: 0, z: BACK_Z, tier: 1 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
  ],
  4: [
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: -2.6, z: BACK_Z, tier: 1 },
    { x: 2.6, z: BACK_Z, tier: 1 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
  ],
  5: [
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: -4.95, z: BACK_Z, tier: 1 },
    { x: 0, z: BACK_Z, tier: 1 },
    { x: 4.95, z: BACK_Z, tier: 1 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
  ],
  6: [
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: -7.65, z: BACK_Z, tier: 1 },
    { x: -2.6, z: BACK_Z, tier: 1 },
    { x: 2.6, z: BACK_Z, tier: 1 },
    { x: 7.65, z: BACK_Z, tier: 1 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
  ],
  7: [
    { x: -10.3, z: FRONT_Z, tier: 0 },
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: -5.0, z: BACK_Z, tier: 1 },
    { x: 0, z: BACK_Z, tier: 1 },
    { x: 5.0, z: BACK_Z, tier: 1 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
    { x: 10.3, z: FRONT_Z, tier: 0 },
  ],
  8: [
    { x: -10.3, z: FRONT_Z, tier: 0 },
    { x: -5.35, z: FRONT_Z, tier: 0 },
    { x: -7.75, z: BACK_Z, tier: 1 },
    { x: -2.6, z: BACK_Z, tier: 1 },
    { x: 2.6, z: BACK_Z, tier: 1 },
    { x: 7.75, z: BACK_Z, tier: 1 },
    { x: 5.35, z: FRONT_Z, tier: 0 },
    { x: 10.3, z: FRONT_Z, tier: 0 },
  ],
};

function formatShortNote(shortList) {
  const parts = shortList.map((s) => {
    const r = RESOURCES[s.resource];
    return `${s.short} ${s.short === 1 ? r.one : r.many}`;
  });
  return `Short: ${parts.join(", ")}`;
}

function shortestAngle(from, to) {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff;
}

function evalCubicBezier(p0, p1, p2, p3, t, out) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const b0 = uu * u;
  const b1 = 3 * uu * t;
  const b2 = 3 * u * tt;
  const b3 = tt * t;
  out.set(
    b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
    b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
    b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z
  );
  return out;
}

export async function createVaultScene({ canvas, tagLayer, reducedMotion = false } = {}) {
  if (!canvas) throw new Error("canvas element is required");
  if (!tagLayer) throw new Error("tagLayer element is required");
  ensureSceneStyle();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (err) {
    throw new Error("WebGL unavailable: " + (err?.message || err));
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    throw new Error("WebGL context unavailable");
  }

  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const threeScene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  const camDir = new THREE.Vector3(
    Math.cos(CAMERA_ELEV) * Math.cos(CAMERA_AZIM),
    Math.sin(CAMERA_ELEV),
    Math.cos(CAMERA_ELEV) * Math.sin(CAMERA_AZIM)
  );
  const camTarget = new THREE.Vector3(0, 1.5, 0);

  const world = new THREE.Group();
  world.rotation.y = BASE_ROT;
  threeScene.add(world);

  const fxLayer = new THREE.Group();
  world.add(fxLayer);

  // State
  let model = null;
  let trace = null;
  let speed = 1;
  let insets = { top: 40, right: 420, bottom: 90, left: 20 };
  let lockers = [];
  let vault = null;
  let clerk = null;
  let plants = [];
  let stageGroup = null;
  let fitPoints = [new THREE.Vector3(-6, -0.5, -5), new THREE.Vector3(6, 5, 5)];

  let lockerTags = [];
  let vaultTag = null;
  let cmpCard = null; // { el, rows, chips, verdict, pid, side }

  let follow = !reducedMotion;
  let focusedPid = -1;
  let overviewCam = { x: 0, y: 1.5, z: 0, viewH: 15 };
  const camState = { x: 0, y: 1.5, z: 0, viewH: 15 };

  let activeStep = null; // { targetSnapshot, timeline, resolve }
  let disposed = false;
  let rafId = 0;
  let clockFrozen = false;
  let simTime = 0;

  function unfreeze() {
    if (clockFrozen) {
      clockFrozen = false;
      gsap.globalTimeline.resume();
    }
  }

  const T = (sec) => (reducedMotion ? sec * 0.25 : sec) / speed;

  function worldToLocalInWorld(worldVec) {
    world.updateWorldMatrix(true, false);
    return world.worldToLocal(worldVec.clone());
  }

  function makeTagElement(codeText, initialStatusText) {
    const el = document.createElement("div");
    el.className = "tag";
    const code = document.createElement("span");
    code.className = "code";
    code.textContent = codeText;
    const dot = document.createElement("span");
    dot.className = "sd";
    dot.style.background = STATUS_COLOR.idle;
    const txt = document.createElement("span");
    txt.className = "txt";
    txt.textContent = initialStatusText;
    el.append(code, dot, txt);
    tagLayer.appendChild(el);
    return { el, dot, txt };
  }

  function makeVaultTagElement() {
    const el = document.createElement("div");
    el.className = "tag vault-tag";
    const code = document.createElement("span");
    code.className = "code";
    code.textContent = "Vault";
    const txt = document.createElement("span");
    txt.className = "txt num";
    txt.textContent = "";
    el.append(code, txt);
    tagLayer.appendChild(el);
    return { el, txt };
  }

  function clearComparisonCard() {
    if (cmpCard) {
      gsap.killTweensOf([cmpCard.el, cmpCard.verdict, ...cmpCard.chips]);
      cmpCard.el.remove();
      cmpCard = null;
    }
  }

  function createComparisonCard(pid, step, side) {
    clearComparisonCard();
    const el = document.createElement("div");
    el.className = "cmp-card";
    el.style.opacity = "0";

    const title = document.createElement("div");
    title.className = "cmp-title";
    title.innerHTML = `<span class="num">P${pid}</span> · Need vs Vault`;
    el.appendChild(title);

    const rowsWrap = document.createElement("div");
    rowsWrap.className = "cmp-rows";
    const rows = [];
    const chips = [];

    for (const pr of step.perResource) {
      const res = RESOURCES[pr.resource];
      const rowEl = document.createElement("div");
      rowEl.className = "cmp-row";

      const resSpan = document.createElement("span");
      resSpan.className = "cmp-res";
      resSpan.innerHTML = `${RESOURCE_ICON[res.key] || ""}<span>${res.name}</span>`;

      const valsSpan = document.createElement("span");
      valsSpan.className = "cmp-vals";
      valsSpan.innerHTML = `needs <b class="num">${pr.need}</b><span class="cmp-sep"> · </span>vault has <b class="num">${pr.work}</b>`;

      const chip = document.createElement("span");
      chip.className = `vd cmp-chip ${pr.ok ? "ok" : "no"}`;
      chip.textContent = pr.ok ? "✓" : "✗";
      chip.style.opacity = "0";

      rowEl.append(resSpan, valsSpan, chip);
      rowsWrap.appendChild(rowEl);
      rows.push(rowEl);
      chips.push(chip);
    }
    el.appendChild(rowsWrap);

    const verdict = document.createElement("div");
    verdict.className = "cmp-verdict";
    verdict.textContent = "Checking shelves…";
    el.appendChild(verdict);

    tagLayer.appendChild(el);
    cmpCard = { el, rows, chips, verdict, pid, side };
    return cmpCard;
  }

  function makeNoteElement() {
    const el = document.createElement("div");
    el.className = "tag note";
    el.style.opacity = "0";
    el.style.transition = "none";
    tagLayer.appendChild(el);
    return el;
  }

  function setLockerTag(pid, status, text) {
    const t = lockerTags[pid];
    if (!t) return;
    t.dot.style.background = STATUS_COLOR[status] || STATUS_COLOR.idle;
    t.txt.textContent = text;
  }

  function setVaultTag(workArr) {
    if (!vaultTag) return;
    vaultTag.txt.textContent = workArr.join(" · ");
  }

  function showLockerNote(pid, text, ok = false, instant = false, { duration = T(0.28), kill = true } = {}) {
    const t = lockerTags[pid];
    if (!t) return null;
    const el = t.noteEl;
    if (kill) gsap.killTweensOf(el);
    if (instant) {
      el.textContent = text;
      el.classList.toggle("ok", !!ok);
      el.style.opacity = "1";
      return null;
    }
    const tl = gsap.timeline();
    tl.call(() => {
      el.textContent = text;
      el.classList.toggle("ok", !!ok);
    }, null, 0);
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration, ease: "power2.out", immediateRender: false }, 0);
    return tl;
  }

  function hideLockerNote(pid, instant = false, { duration = T(0.2), kill = true } = {}) {
    const t = lockerTags[pid];
    if (!t) return null;
    const el = t.noteEl;
    if (kill) gsap.killTweensOf(el);
    if (instant) {
      el.style.opacity = "0";
      return null;
    }
    return gsap.to(el, { opacity: 0, duration, immediateRender: false });
  }

  function clearFxLayer() {
    while (fxLayer.children.length) {
      const ch = fxLayer.children[0];
      fxLayer.remove(ch);
      ch.traverse((o) => {
        if (o.userData?.disposeGeo && o.geometry) o.geometry.dispose();
        if (o.userData?.disposeMat && o.material) o.material.dispose();
      });
    }
  }

  function spawnConfetti(worldOrigin, count = 26) {
    if (reducedMotion || disposed) return;
    const origin = worldToLocalInWorld(worldOrigin);
    for (let i = 0; i < count; i++) {
      const geo = new THREE.PlaneGeometry(0.14, 0.075);
      const mat = new THREE.MeshBasicMaterial({
        color: col(CONF_COLORS[i % CONF_COLORS.length]),
        side: THREE.DoubleSide,
        transparent: true,
      });
      const m = new THREE.Mesh(geo, mat);
      m.userData.disposeGeo = true;
      m.userData.disposeMat = true;
      m.position.copy(origin);
      fxLayer.add(m);

      const a = Math.random() * Math.PI * 2;
      const sp = 0.9 + Math.random() * 1.9;
      const peak = origin.y + 1.0 + Math.random() * 1.25;
      const fall = Math.max(0.15, origin.y - 2.6 - Math.random());
      const dur = 1.45 / Math.max(0.5, speed);
      gsap.timeline({
        onComplete: () => {
          fxLayer.remove(m);
          geo.dispose();
          mat.dispose();
        },
      })
        .to(m.position, { x: origin.x + Math.cos(a) * sp, z: origin.z + Math.sin(a) * sp, duration: dur, ease: "power1.out" }, 0)
        .to(m.position, { y: peak, duration: dur * 0.28, ease: "power2.out" }, 0)
        .to(m.position, { y: fall, duration: dur * 0.72, ease: "power1.in" }, dur * 0.28)
        .to(m.rotation, { x: Math.random() * 12, y: Math.random() * 12, z: Math.random() * 12, duration: dur }, 0)
        .to(mat, { opacity: 0, duration: dur * 0.25 }, dur * 0.75);
    }
  }

  function getFreeMetrics() {
    const w = canvas.clientWidth || window.innerWidth || 1440;
    const h = canvas.clientHeight || window.innerHeight || 900;
    const left = Math.max(0, insets.left || 0);
    const right = Math.max(0, insets.right || 0);
    const top = Math.max(0, insets.top || 0);
    const bottom = Math.max(0, insets.bottom || 0);
    const freeW = Math.max(220, w - left - right);
    const freeH = Math.max(220, h - top - bottom);
    return { w, h, left, right, top, bottom, freeW, freeH };
  }

  function makeRefCam() {
    const refTarget = new THREE.Vector3(0, 1.5, 0);
    const refCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
    refCam.position.copy(camDir).multiplyScalar(80).add(refTarget);
    refCam.lookAt(refTarget);
    refCam.updateMatrixWorld(true);
    return {
      refTarget,
      refCam,
      inv: refCam.matrixWorldInverse,
      camRight: new THREE.Vector3().setFromMatrixColumn(refCam.matrixWorld, 0),
      camUp: new THREE.Vector3().setFromMatrixColumn(refCam.matrixWorld, 1),
    };
  }

  function uvToTarget(ref, u, v, viewH) {
    const t = ref.refTarget.clone()
      .addScaledVector(ref.camRight, u)
      .addScaledVector(ref.camUp, v);
    return { x: t.x, y: t.y, z: t.z, viewH };
  }

  function measureOverviewCam() {
    const { w, h, freeW, freeH } = getFreeMetrics();
    const prevRot = world.rotation.y;
    world.rotation.y = BASE_ROT;
    world.updateMatrixWorld(true);

    const ref = makeRefCam();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const pt = new THREE.Vector3();
    for (const p of fitPoints) {
      pt.copy(p).applyMatrix4(world.matrixWorld).applyMatrix4(ref.inv);
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    world.rotation.y = prevRot;
    world.updateMatrixWorld(true);

    const boxW = Math.max(4, maxX - minX);
    const boxH = Math.max(4, maxY - minY);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const viewH = Math.max(
      ((boxH / 0.91) * h) / freeH,
      ((boxW / 0.91) * h) / freeW
    );
    return uvToTarget(ref, midX, midY, viewH);
  }

  function applyCameraState() {
    const { w, h, left, top, freeW, freeH } = getFreeMetrics();
    const aspect = w / h;
    const viewH = Math.max(1, camState.viewH);

    camTarget.set(camState.x, camState.y, camState.z);
    camera.position.copy(camDir).multiplyScalar(80).add(camTarget);
    camera.lookAt(camTarget);

    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;

    const freeCx = left + freeW / 2;
    const freeCy = top + freeH / 2;
    const shiftX = -(freeCx - w / 2);
    const shiftY = -(freeCy - h / 2);
    camera.setViewOffset(w, h, shiftX, shiftY, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    shared.uWpp.value = viewH / h;
  }

  function fitCamera() {
    const { w, h } = getFreeMetrics();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    shared.uDpr.value = dpr;

    overviewCam = measureOverviewCam();
    if (focusedPid < 0) {
      Object.assign(camState, overviewCam);
    }
    applyCameraState();
  }

  function computeFocusCam(pid) {
    const locker = lockers[pid];
    if (!locker) return { cam: { ...overviewCam }, side: 1, reqMinU: 0, reqMaxU: 0, reqMinV: 0, reqMaxV: 0, uv: { u: 0, v: 0 } };

    const { h, freeW, freeH } = getFreeMetrics();
    const prevRot = world.rotation.y;
    world.rotation.y = BASE_ROT;
    world.updateMatrixWorld(true);

    const ref = makeRefCam();
    const pos = locker.group.position;
    const W = locker.W;
    const D = locker.D;
    const H = locker.H;
    const clerkStand = worldToLocalInWorld(locker.getClerkStandPos());

    const focusPts = [
      new THREE.Vector3(pos.x - W / 2 - 1.05, pos.y, pos.z + D / 2 + 2.2),
      new THREE.Vector3(pos.x - W / 2 - 1.05, pos.y + H, pos.z + D / 2 + 2.2),
      new THREE.Vector3(pos.x - W / 2 - 0.25, pos.y + H + 1.15, pos.z - D / 2),
      new THREE.Vector3(pos.x + W / 2 + 0.25, pos.y + H + 1.15, pos.z + D / 2),
      new THREE.Vector3(pos.x + W / 2 + 0.25, pos.y, pos.z - D / 2),
      new THREE.Vector3(clerkStand.x - 0.4, clerkStand.y, clerkStand.z - 0.4),
      new THREE.Vector3(clerkStand.x + 0.4, clerkStand.y + 1.45, clerkStand.z + 0.4),
    ];

    let lMinU = Infinity, lMaxU = -Infinity, lMinV = Infinity, lMaxV = -Infinity;
    const pt = new THREE.Vector3();
    for (const p of focusPts) {
      pt.copy(p).applyMatrix4(world.matrixWorld).applyMatrix4(ref.inv);
      if (pt.x < lMinU) lMinU = pt.x;
      if (pt.x > lMaxU) lMaxU = pt.x;
      if (pt.y < lMinV) lMinV = pt.y;
      if (pt.y > lMaxV) lMaxV = pt.y;
    }

    const vaultPt = new THREE.Vector3(0, 1.35, VAULT_Z + 1.35).applyMatrix4(world.matrixWorld).applyMatrix4(ref.inv);
    world.rotation.y = prevRot;
    world.updateMatrixWorld(true);

    const lW = lMaxU - lMinU;
    const lH = lMaxV - lMinV;
    const fill = 0.60; // 55-65% of free area

    let viewH = Math.max(
      ((lH / fill) * h) / freeH,
      ((lW / fill) * h) / freeW
    );
    // Ensure enough horizontal width for locker + clerk + comparison card
    const minViewHCard = ((lW + 0.6) * h) / Math.max(220, freeW - 395);
    viewH = Math.max(5.4, viewH, minViewHCard);
    viewH = Math.min(overviewCam.viewH * 0.86, viewH);

    const freeWorldW = viewH * (freeW / h);
    const freeWorldH = viewH * (freeH / h);
    const side = pos.x < -0.5 ? -1 : 1;
    const cardWorldW = 365 * (viewH / h);
    const padWorld = 28 * (viewH / h);

    const reqMinU = side === -1 ? lMinU - cardWorldW - padWorld : lMinU - padWorld * 0.7;
    const reqMaxU = side === 1 ? lMaxU + cardWorldW + padWorld : lMaxU + padWorld * 0.7;
    const reqMinV = lMinV - padWorld * 0.7;
    const reqMaxV = lMaxV + padWorld * 0.85;

    const minTU = reqMaxU - freeWorldW / 2;
    const maxTU = reqMinU + freeWorldW / 2;
    const minTV = reqMaxV - freeWorldH / 2;
    const maxTV = reqMinV + freeWorldH / 2;

    // Bias camera target toward the vault while keeping locker + clerk + card inside free area
    const targetU = minTU <= maxTU ? THREE.MathUtils.clamp(vaultPt.x, minTU, maxTU) : (minTU + maxTU) / 2;
    const targetV = minTV <= maxTV ? THREE.MathUtils.clamp(vaultPt.y, minTV, maxTV) : (minTV + maxTV) / 2;

    return {
      cam: uvToTarget(ref, targetU, targetV, viewH),
      side,
      reqMinU,
      reqMaxU,
      reqMinV,
      reqMaxV,
      uv: { u: targetU, v: targetV },
      freeWorldW,
      freeWorldH,
    };
  }

  function computeFlyCam(arcPts, focusInfo) {
    if (!arcPts || !arcPts.length) return focusInfo.cam;

    const { h, freeW, freeH } = getFreeMetrics();
    const prevRot = world.rotation.y;
    world.rotation.y = BASE_ROT;
    world.updateMatrixWorld(true);

    const ref = makeRefCam();
    let aMinU = focusInfo.reqMinU;
    let aMaxU = focusInfo.reqMaxU;
    let aMinV = focusInfo.reqMinV;
    let aMaxV = focusInfo.reqMaxV;

    const pt = new THREE.Vector3();
    let insideFocus = true;
    const fHalfW = focusInfo.freeWorldW / 2 - 0.35;
    const fHalfH = focusInfo.freeWorldH / 2 - 0.35;

    for (const p of arcPts) {
      pt.copy(p).applyMatrix4(world.matrixWorld).applyMatrix4(ref.inv);
      if (
        pt.x < focusInfo.uv.u - fHalfW ||
        pt.x > focusInfo.uv.u + fHalfW ||
        pt.y < focusInfo.uv.v - fHalfH ||
        pt.y > focusInfo.uv.v + fHalfH
      ) {
        insideFocus = false;
      }
      if (pt.x - 0.45 < aMinU) aMinU = pt.x - 0.45;
      if (pt.x + 0.45 > aMaxU) aMaxU = pt.x + 0.45;
      if (pt.y - 0.55 < aMinV) aMinV = pt.y - 0.55;
      if (pt.y + 0.45 > aMaxV) aMaxV = pt.y + 0.45;
    }

    world.rotation.y = prevRot;
    world.updateMatrixWorld(true);

    if (insideFocus) return focusInfo.cam;

    const boxW = aMaxU - aMinU;
    const boxH = aMaxV - aMinV;
    const flyViewH = Math.min(
      overviewCam.viewH,
      Math.max(
        focusInfo.cam.viewH,
        ((boxH / 0.88) * h) / freeH,
        ((boxW / 0.88) * h) / freeW
      )
    );
    const flyFreeW = flyViewH * (freeW / h);
    const flyFreeH = flyViewH * (freeH / h);

    const midU = (aMinU + aMaxU) / 2;
    const midV = (aMinV + aMaxV) / 2;
    const minTU = focusInfo.reqMaxU - flyFreeW / 2;
    const maxTU = focusInfo.reqMinU + flyFreeW / 2;
    const minTV = focusInfo.reqMaxV - flyFreeH / 2;
    const maxTV = focusInfo.reqMinV + flyFreeH / 2;

    const targetU = minTU <= maxTU ? THREE.MathUtils.clamp(midU, minTU, maxTU) : midU;
    const targetV = minTV <= maxTV ? THREE.MathUtils.clamp(midV, minTV, maxTV) : midV;

    return uvToTarget(ref, targetU, targetV, flyViewH);
  }

  function clearBuiltScene() {
    if (stageGroup) {
      world.remove(stageGroup);
      stageGroup = null;
    }
    for (const l of lockers) l.dispose();
    lockers = [];
    if (vault) {
      vault.dispose();
      vault = null;
    }
    clerk = null;
    plants = [];
    clearComparisonCard();
    focusedPid = -1;
    tagLayer.innerHTML = "";
    lockerTags = [];
    vaultTag = null;
    clearFxLayer();
  }

  function buildForModel(mModel) {
    clearBuiltScene();

    stageGroup = new THREE.Group();
    world.add(stageGroup);

    const { n, m } = mModel;
    const layout = LAYOUTS[n] || LAYOUTS[5];
    const lockerH = 0.32 + m * 1.08;
    const terraceY = Math.max(1.35, lockerH - 1.55);
    const hasBackTier = layout.some((p) => p.tier === 1);

    // Hero central vault
    vault = buildVault({ m, lockerH });
    vault.group.position.set(0, 0, VAULT_Z);
    stageGroup.add(vault.group);
    vaultTag = makeVaultTagElement();

    // Raised stone terrace for the back row (n >= 3)
    let backMinX = Infinity, backMaxX = -Infinity;
    let frontMinX = -2.4, frontMaxX = 2.4;

    if (hasBackTier) {
      for (const p of layout) {
        if (p.tier === 1) {
          backMinX = Math.min(backMinX, p.x);
          backMaxX = Math.max(backMaxX, p.x);
        }
      }
      const terracePadL = 3.85;
      const terracePadR = 2.65;
      const terraceW = Math.max(8.6, (backMaxX - backMinX) + terracePadL + terracePadR);
      const terraceCx = (backMinX - terracePadL + backMaxX + terracePadR) / 2;
      const terraceD = 5.75;
      const terraceCz = -4.875; // spans z = -7.75 to -2.0
      const stairLocalX = 2.85 - terraceCx;

      const terrace = buildTerrace({
        w: terraceW,
        d: terraceD,
        h: terraceY,
        stairXs: [stairLocalX],
      });
      terrace.group.position.set(terraceCx, 0, terraceCz);
      stageGroup.add(terrace.group);
    }

    // Lockers + tight camera fit points
    const pts = [];
    for (let pid = 0; pid < n; pid++) {
      const pos = layout[pid];
      const baseY = pos.tier === 1 ? terraceY + 0.05 : 0;
      const locker = buildLocker({ pid, m });
      locker.group.position.set(pos.x, baseY, pos.z);
      stageGroup.add(locker.group);
      lockers.push(locker);

      const tag = makeTagElement(`P${pid}`, "Waiting");
      const noteEl = makeNoteElement();
      lockerTags.push({ ...tag, noteEl, tier: pos.tier });

      if (pos.tier === 0) {
        frontMinX = Math.min(frontMinX, pos.x - 2.95);
        frontMaxX = Math.max(frontMaxX, pos.x + 1.8);
      }

      // Locker tight corners + tag headroom
      pts.push(
        new THREE.Vector3(pos.x - 1.7, baseY + lockerH + (pos.tier === 1 ? 1.55 : 1.25), pos.z - 0.85),
        new THREE.Vector3(pos.x + 1.7, baseY + lockerH + (pos.tier === 1 ? 1.55 : 1.25), pos.z + 0.85),
        new THREE.Vector3(pos.x - 2.8, baseY, pos.z + 4.1),
        new THREE.Vector3(pos.x + 1.7, baseY, pos.z + 0.9)
      );
    }

    // Plinth sized snugly around vault + lockers + terrace + open doors
    const minX = Math.min(frontMinX, hasBackTier ? backMinX - 4.05 : -3.4) - 0.45;
    const maxX = Math.max(frontMaxX, hasBackTier ? backMaxX + 2.8 : 3.4) + 0.45;
    const minZ = hasBackTier ? -8.15 : -2.15;
    const maxZ = 4.75;
    const pw = maxX - minX;
    const pd = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    const plinth = buildPlinth(pw, pd);
    plinth.group.position.set(cx, 0, cz);
    stageGroup.add(plinth.group);

    // Plinth corners + vault extents in fitPoints
    pts.push(
      new THREE.Vector3(minX - 0.15, -0.62, minZ - 0.15),
      new THREE.Vector3(maxX + 0.15, -0.62, minZ - 0.15),
      new THREE.Vector3(minX - 0.15, -0.62, maxZ + 0.15),
      new THREE.Vector3(maxX + 0.15, -0.62, maxZ + 0.15),
      new THREE.Vector3(minX - 0.15, 0.04, maxZ + 0.15),
      new THREE.Vector3(maxX + 0.15, 0.04, minZ - 0.15),
      new THREE.Vector3(0, vault.roofY + 1.15, VAULT_Z),
      new THREE.Vector3(0, -0.35, VAULT_Z + 4.35)
    );
    fitPoints = pts;

    // Plants framing the plinth clear of open doors and clerk sightlines
    const plantSpots = [
      [minX + 0.72, maxZ - 0.68, 0.95, 0],
      [maxX - 0.65, hasBackTier ? -0.95 : -0.35, 0.88, 1.7],
    ];
    for (const [px, pz, sc, ph] of plantSpots) {
      const pl = buildPlant(sc, ph);
      pl.group.position.set(px, 0.03, pz);
      stageGroup.add(pl.group);
      plants.push(pl);
    }

    // Lamp posts on back corners (standing on terrace when present, clear of open doors)
    const lampY = hasBackTier ? terraceY + 0.05 : 0.03;
    const lampZ = hasBackTier ? -7.25 : minZ + 0.8;
    const lampLeftX = hasBackTier ? backMinX - 3.45 : minX + 0.78;
    const lampRightX = hasBackTier ? backMaxX + 2.25 : maxX - 0.78;
    for (const [lx, lz] of [[lampLeftX, lampZ], [lampRightX, lampZ]]) {
      const lp = buildLampPost();
      lp.group.position.set(lx, lampY, lz);
      stageGroup.add(lp.group);
    }

    // Clerk
    clerk = buildClerk();
    const home = vault.getClerkHomePos();
    const localHome = worldToLocalInWorld(home);
    clerk.group.position.set(localHome.x, localHome.y + 0.03, localHome.z);
    stageGroup.add(clerk.group);

    fitCamera();
  }

  function resetCameraToOverview() {
    focusedPid = -1;
    gsap.killTweensOf(camState);
    Object.assign(camState, overviewCam);
    applyCameraState();
    clearComparisonCard();
    for (const t of lockerTags) {
      if (t) {
        gsap.killTweensOf(t.el);
        t.el.style.opacity = "1";
      }
    }
  }

  function showSnapshot(k, { keepCamera = false } = {}) {
    if (!model || !trace) return;
    unfreeze();
    if (activeStep) cancel();
    if (keepCamera) {
      focusedPid = -1;
      clearComparisonCard();
      for (const t of lockerTags) {
        if (t) {
          gsap.killTweensOf(t.el);
          t.el.style.opacity = "1";
        }
      }
    } else {
      resetCameraToOverview();
    }

    const totalSteps = trace.steps.length;
    const snap = Math.max(0, Math.min(totalSteps, k | 0));
    const isEnd = snap === totalSteps;

    const work = snap === 0 ? model.avail : trace.steps[snap - 1].workAfter;
    const finish = snap === 0 ? new Array(model.n).fill(false) : trace.steps[snap - 1].finish;
    const seq = snap === 0 ? [] : trace.steps[snap - 1].sequenceSoFar;

    clearFxLayer();
    vault.setWork(work);
    setVaultTag(work);

    const zeroArr = new Array(model.m).fill(0);

    for (let pid = 0; pid < model.n; pid++) {
      const locker = lockers[pid];
      locker.resetImmediate();
      hideLockerNote(pid, true);

      if (finish[pid]) {
        const order = seq.indexOf(pid) + 1;
        locker.setCounts(zeroArr, zeroArr);
        locker.setDoor(false, true);
        locker.setDial(Math.PI * 1.5, true);
        locker.setLamp("done", true);
        locker.setOrderBadge(order, true);
        setLockerTag(pid, "done", `Done #${order}`);
      } else {
        locker.setCounts(model.alloc[pid], trace.need[pid]);
        locker.setDoor(true, true);
        locker.setDial(0, true);
        locker.setOrderBadge(0, true);

        if (isEnd && !trace.safe) {
          const stuckInfo = trace.stuck.find((s) => s.pid === pid);
          const shortMask = new Array(model.m).fill(false);
          if (stuckInfo) {
            for (const s of stuckInfo.short) shortMask[s.resource] = true;
            showLockerNote(pid, formatShortNote(stuckInfo.short), false, true);
          }
          locker.setLamp("blocked", true);
          locker.flashShort(shortMask, 0);
          setLockerTag(pid, "blocked", "Stuck");
        } else {
          locker.setLamp("idle", true);
          setLockerTag(pid, "idle", "Waiting");
        }
      }
    }

    // Clerk position for snapshot k (follows locker tier height)
    clerk.resetImmediate();
    let clerkPos;
    if (snap === 0 || (isEnd && trace.safe)) {
      clerkPos = worldToLocalInWorld(vault.getClerkHomePos());
      clerk.group.rotation.y = -0.35;
    } else {
      const lastPid = trace.steps[snap - 1].pid;
      clerkPos = worldToLocalInWorld(lockers[lastPid].getClerkStandPos());
      const lockerLocal = lockers[lastPid].group.position;
      clerk.group.rotation.y = Math.atan2(lockerLocal.x - clerkPos.x, lockerLocal.z - clerkPos.z);
    }
    clerk.group.position.set(clerkPos.x, clerkPos.y + 0.03, clerkPos.z);
  }

  function playStep(k, opts = {}) {
    if (!model || !trace) return Promise.resolve();
    unfreeze();
    if (k < 0 || k >= trace.steps.length) {
      showSnapshot(trace.steps.length);
      return Promise.resolve();
    }
    if (activeStep) cancel();

    const holdCard = Boolean(opts.holdCard);
    showSnapshot(k, { keepCamera: Boolean(opts.keepCamera) });

    const step = trace.steps[k];
    const pid = step.pid;
    const locker = lockers[pid];
    const isLastStep = k === trace.steps.length - 1;
    const isBackLocker = lockerTags[pid]?.tier === 1;

    return new Promise((resolve) => {
      const tl = gsap.timeline({
        onComplete: () => {
          if (activeStep && activeStep.timeline === tl) {
            activeStep = null;
          }
          resolve();
        },
      });
      tl.timeScale(speed);

      activeStep = { targetSnapshot: k + 1, timeline: tl, resolve };

      const durScale = reducedMotion ? 0.25 : 1;
      const d = (s) => s * durScale;
      const useFollow = follow && !reducedMotion;

      // Focus camera & comparison card setup
      let focusInfo = null;
      let flyCam = null;
      let card = null;
      if (useFollow) {
        focusedPid = pid;
        focusInfo = computeFocusCam(pid);
        card = createComparisonCard(pid, step, focusInfo.side);

        // Glide from overview to close-up as clerk walks
        tl.to(camState, {
          x: focusInfo.cam.x,
          y: focusInfo.cam.y,
          z: focusInfo.cam.z,
          viewH: focusInfo.cam.viewH,
          duration: d(0.80),
          ease: "power2.inOut",
        }, 0);

        // Fade other lockers' tags to 25%
        for (let other = 0; other < lockerTags.length; other++) {
          if (other === pid || !lockerTags[other]) continue;
          tl.to(lockerTags[other].el, { opacity: 0.25, duration: d(0.32), ease: "power1.out" }, d(0.14));
        }
      }

      // 1. Walk clerk to locker pid (following tier height smoothly)
      const startPos = clerk.group.position.clone();
      const targetPos = worldToLocalInWorld(locker.getClerkStandPos());
      targetPos.y += 0.03;
      const walkDist = startPos.distanceTo(targetPos);
      const walkDur = walkDist > 0.2 ? d(Math.min(0.70, 0.35 + walkDist * 0.042)) : d(0.18);

      const walkState = { t: 0 };
      const moveAngle = Math.atan2(targetPos.x - startPos.x, targetPos.z - startPos.z);
      const faceLockerAngle = Math.atan2(
        locker.group.position.x - targetPos.x,
        locker.group.position.z - targetPos.z
      );

      if (walkDist > 0.2) {
        tl.call(() => {
          clerk.setWalking(true);
          clerk.group.rotation.y = moveAngle;
        }, null, 0);
        tl.to(walkState, {
          t: 1,
          duration: walkDur,
          ease: "power1.inOut",
          onUpdate: () => {
            clerk.group.position.lerpVectors(startPos, targetPos, walkState.t);
          },
          onComplete: () => {
            clerk.setWalking(false);
          },
        }, 0);
        tl.to(clerk.group.rotation, { y: shortestAngle(moveAngle, faceLockerAngle), duration: d(0.18), ease: "power2.out" }, walkDur);
      } else {
        tl.to(clerk.group.rotation, { y: shortestAngle(clerk.group.rotation.y, faceLockerAngle), duration: d(0.16), ease: "power2.out" }, 0);
      }

      // 2. Checking phase
      const checkStart = Math.max(walkDur, useFollow ? d(0.70) : walkDur);
      tl.call(() => {
        setLockerTag(pid, "checking", "Checking");
      }, null, checkStart);
      tl.add(locker.setLamp("checking", false, d(0.25), { kill: false }), checkStart);
      tl.add(locker.pulseBulb(d(0.14), 5), checkStart);

      if (card) {
        tl.to(card.el, { opacity: 1, duration: d(0.20), ease: "power2.out" }, checkStart - d(0.08));
      }

      const rowSpacing = useFollow ? 0.25 : 0.16;
      const firstRowOff = useFollow ? 0.14 : 0.12;
      for (let r = 0; r < model.m; r++) {
        const rowT = checkStart + d(firstRowOff + r * rowSpacing);
        tl.add(locker.pulseShelf(r, d(0.13)), rowT);
        if (card) {
          const rowEl = card.rows[r];
          const chipEl = card.chips[r];
          tl.call(() => {
            for (let j = 0; j < card.rows.length; j++) {
              card.rows[j].classList.toggle("is-active", j === r);
            }
          }, null, rowT);
          tl.fromTo(
            chipEl,
            { opacity: 0, scale: 0.65 },
            { opacity: 1, scale: 1, duration: d(0.18), ease: "back.out(1.8)", immediateRender: false },
            rowT
          );
        }
      }

      const decisionTime = checkStart + d(firstRowOff + Math.max(0, model.m - 1) * rowSpacing + (useFollow ? 0.16 : 0.22));
      if (card) {
        tl.call(() => {
          for (const rowEl of card.rows) rowEl.classList.remove("is-active");
          if (step.fits) {
            card.verdict.className = "cmp-verdict is-ok";
            card.verdict.textContent = "Fits: lending now";
          } else {
            const shortList = step.perResource
              .filter((r) => !r.ok)
              .map((r) => {
                const res = RESOURCES[r.resource];
                const diff = r.need - r.work;
                return `<b class="num">${diff}</b> ${diff === 1 ? res.one : res.many}`;
              });
            card.verdict.className = "cmp-verdict is-no";
            card.verdict.innerHTML = `Has to wait: short ${shortList.join(", ")}`;
          }
        }, null, decisionTime);
        tl.fromTo(
          card.verdict,
          { opacity: 0.4, y: 4 },
          { opacity: 1, y: 0, duration: d(0.20), ease: "power2.out", immediateRender: false },
          decisionTime
        );
      }

      const addZoomOutToOverview = (atTime, fadeDur = 0.62) => {
        if (!useFollow) return;
        if (card) {
          tl.to(card.el, { opacity: 0, duration: d(0.26), ease: "power2.in", immediateRender: false }, atTime);
        }
        for (let other = 0; other < lockerTags.length; other++) {
          if (other === pid || !lockerTags[other]) continue;
          tl.to(lockerTags[other].el, { opacity: 1, duration: d(0.36), ease: "power1.out", immediateRender: false }, atTime);
        }
        tl.to(camState, {
          x: overviewCam.x,
          y: overviewCam.y,
          z: overviewCam.z,
          viewH: overviewCam.viewH,
          duration: d(fadeDur),
          ease: "power2.inOut",
          immediateRender: false,
          onComplete: () => {
            focusedPid = -1;
            clearComparisonCard();
          },
        }, atTime);
      };

      if (step.fits) {
        const order = step.sequenceSoFar.indexOf(pid) + 1;
        const liveWork = step.workBefore.slice();

        tl.call(() => {
          setLockerTag(pid, "fits", "Fits");
        }, null, decisionTime);
        tl.add(locker.setLamp("fits", false, d(0.22), { kill: false }), decisionTime);
        tl.add(clerk.hop(1, d(0.16), { kill: false }), decisionTime);

        const grantList = [];
        for (let r = 0; r < model.m; r++) {
          for (let slotIdx = step.allocRow[r]; slotIdx < step.allocRow[r] + step.needRow[r]; slotIdx++) {
            grantList.push({ r, slotIdx });
          }
        }

        const grantStart = decisionTime + d(0.16);
        const flyDur = d(0.46);
        const stagger = grantList.length > 1 ? d(Math.min(0.10, 0.58 / grantList.length)) : 0;
        const lockerFrontZ = locker.group.position.z + locker.D / 2 + 1.05;

        const arcPoints = [];
        grantList.forEach(({ r, slotIdx }, idx) => {
          const t0 = grantStart + idx * stagger;
          const it = makeItem(r, locker.ITEM_SCALE);
          it.visible = false;
          fxLayer.add(it);

          const flyFrom = worldToLocalInWorld(vault.getPileWorldPos(r));
          const flyTo = worldToLocalInWorld(locker.getSlotWorldPos(r, slotIdx));
          const sideNudge = isBackLocker ? Math.sign(flyTo.x - flyFrom.x) * 0.45 : 0;
          const c1 = new THREE.Vector3(
            flyFrom.x + sideNudge,
            isBackLocker ? Math.max(flyFrom.y + 2.8, vault.roofY + 3.25) : flyFrom.y + 2.1,
            flyFrom.z + 0.65
          );
          const c2 = new THREE.Vector3(
            flyTo.x,
            isBackLocker ? Math.max(flyTo.y + 0.6, vault.roofY + 1.85) : flyTo.y + 0.45,
            lockerFrontZ
          );
          arcPoints.push(flyFrom, c1, c2, flyTo);
          const o = { t: 0 };

          tl.call(() => {
            if (liveWork[r] > 0) {
              liveWork[r] -= 1;
              vault.setWork(liveWork);
              setVaultTag(liveWork);
            }
          }, null, t0);

          tl.to(o, {
            t: 1,
            duration: flyDur,
            ease: "power2.inOut",
            onUpdate: () => {
              it.visible = true;
              evalCubicBezier(flyFrom, c1, c2, flyTo, o.t, it.position);
              it.rotation.z = (1 - o.t) * 1.8;
              it.scale.setScalar(locker.ITEM_SCALE * (0.68 + 0.32 * Math.min(1, o.t / 0.75)));
            },
            onComplete: () => {
              fxLayer.remove(it);
              const landed = locker.setItemAtSlot(r, slotIdx, "item");
              if (landed && !reducedMotion) {
                gsap.timeline()
                  .to(landed.scale, { x: 1.18, y: 0.72, z: 1.18, duration: d(0.07) })
                  .to(landed.scale, { x: 1, y: 1, z: 1, duration: d(0.28), ease: "elastic.out(1.2, 0.45)" });
              }
            },
          }, t0);
        });

        const grantEnd = grantStart + (grantList.length ? (grantList.length - 1) * stagger + flyDur : 0);
        const closeStart = grantEnd + d(0.10);

        if (useFollow && arcPoints.length) {
          flyCam = computeFlyCam(arcPoints, focusInfo);
          const zoomChanged = Math.abs(flyCam.viewH - focusInfo.cam.viewH) > 0.25 ||
            Math.hypot(flyCam.x - focusInfo.cam.x, flyCam.z - focusInfo.cam.z) > 0.25;
          if (zoomChanged) {
            tl.to(camState, {
              x: flyCam.x,
              y: flyCam.y,
              z: flyCam.z,
              viewH: flyCam.viewH,
              duration: d(0.32),
              ease: "power2.inOut",
              immediateRender: false,
            }, decisionTime + d(0.06));
            tl.to(camState, {
              x: focusInfo.cam.x,
              y: focusInfo.cam.y,
              z: focusInfo.cam.z,
              viewH: focusInfo.cam.viewH,
              duration: d(0.34),
              ease: "power2.inOut",
              immediateRender: false,
            }, Math.max(grantEnd - d(0.06), decisionTime + d(0.40)));
          }
        }

        tl.add(locker.setDoor(false, false, d(0.34)), closeStart);
        tl.add(locker.setDial(Math.PI * 1.5, false, d(0.28)), closeStart + d(0.16));
        const doneAt = closeStart + d(0.24);
        tl.add(locker.setLamp("done", false, d(0.22), { kill: false }), doneAt);
        tl.add(locker.setOrderBadge(order, false, d(0.32)), doneAt);
        tl.call(() => {
          setLockerTag(pid, "done", `Done #${order}`);
          const lampWorld = new THREE.Vector3();
          locker.anchorTop.getWorldPosition(lampWorld);
          lampWorld.y -= 0.4;
          spawnConfetti(lampWorld, 24);
        }, null, doneAt);

        const returnList = [];
        for (let r = 0; r < model.m; r++) {
          const total = step.allocRow[r] + step.needRow[r];
          for (let slotIdx = 0; slotIdx < total; slotIdx++) {
            returnList.push({ r, slotIdx });
          }
        }

        const returnStart = closeStart + d(0.28);
        const retFlyDur = d(0.52);
        const retStagger = returnList.length > 1 ? d(Math.min(0.06, 0.55 / returnList.length)) : 0;

        returnList.forEach(({ r, slotIdx }, idx) => {
          const t0 = returnStart + idx * retStagger;
          const it = makeItem(r, locker.ITEM_SCALE);
          it.visible = false;
          fxLayer.add(it);

          const flyFrom = worldToLocalInWorld(locker.getTopExitWorldPos(r, slotIdx));
          const flyTo = worldToLocalInWorld(vault.getPileWorldPos(r));
          const peakBase = Math.max(flyFrom.y + 1.4, vault.roofY + 2.15);
          const c1 = new THREE.Vector3(flyFrom.x, peakBase, flyFrom.z + 0.85);
          const c2 = new THREE.Vector3(flyTo.x, Math.max(flyTo.y + 2.6, vault.roofY + 1.65), flyTo.z + 0.25);
          const o = { t: 0 };

          tl.call(() => {
            locker.setItemAtSlot(r, slotIdx, "empty");
          }, null, t0);

          tl.to(o, {
            t: 1,
            duration: retFlyDur,
            ease: "power2.inOut",
            onUpdate: () => {
              it.visible = true;
              evalCubicBezier(flyFrom, c1, c2, flyTo, o.t, it.position);
              it.rotation.z = -o.t * 2.0;
              it.scale.setScalar(locker.ITEM_SCALE * (1 - o.t * 0.2));
            },
            onComplete: () => {
              fxLayer.remove(it);
              liveWork[r] += 1;
              vault.setWork(liveWork);
              vault.bouncePile(r, T(0.35));
              setVaultTag(liveWork);
            },
          }, t0);
        });

        const returnEnd = returnStart + (returnList.length ? (returnList.length - 1) * retStagger + retFlyDur : 0);

        tl.call(() => {
          vault.setWork(step.workAfter);
          setVaultTag(step.workAfter);
        }, null, returnEnd + d(0.02));

        if (!holdCard) {
          addZoomOutToOverview(returnEnd + d(0.02), 0.62);
        }

        if (isLastStep && trace.safe) {
          const homePos = worldToLocalInWorld(vault.getClerkHomePos());
          homePos.y += 0.03;
          const backDist = targetPos.distanceTo(homePos);
          const backDur = backDist > 0.2 ? d(Math.min(0.65, 0.3 + backDist * 0.04)) : d(0.15);
          const backAngle = Math.atan2(homePos.x - targetPos.x, homePos.z - targetPos.z);
          const backState = { t: 0 };

          if (backDist > 0.2) {
            tl.call(() => {
              clerk.setWalking(true);
              clerk.group.rotation.y = backAngle;
            }, null, returnEnd + d(0.04));
            tl.to(backState, {
              t: 1,
              duration: backDur,
              ease: "power1.inOut",
              onUpdate: () => {
                clerk.group.position.lerpVectors(targetPos, homePos, backState.t);
              },
              onComplete: () => {
                clerk.setWalking(false);
              },
            }, returnEnd + d(0.04));
            tl.to(clerk.group.rotation, { y: shortestAngle(backAngle, -0.35), duration: d(0.18), ease: "power2.out" }, returnEnd + d(0.04) + backDur);
          } else {
            tl.to(clerk.group.rotation, { y: shortestAngle(clerk.group.rotation.y, -0.35), duration: d(0.15) }, returnEnd + d(0.04));
          }

          const celebrateAt = returnEnd + d(0.08) + backDur;
          for (let p = 0; p < model.n; p++) {
            tl.add(lockers[p].setLamp("done", false, d(0.25), { kill: false }), celebrateAt);
          }
          tl.add(clerk.hop(3, d(0.18), { kill: false }), celebrateAt);
          tl.call(() => {
            const vaultTop = new THREE.Vector3();
            vault.anchorTop.getWorldPosition(vaultTop);
            spawnConfetti(vaultTop, 36);
          }, null, celebrateAt);
          tl.to({}, { duration: d(1.15) }, celebrateAt);
        } else if (!holdCard) {
          tl.to({}, { duration: useFollow ? d(0.68) : d(0.38) }, returnEnd + d(0.02));
        }
      } else {
        const shortList = step.perResource
          .filter((r) => !r.ok)
          .map((r) => ({ resource: r.resource, short: r.need - r.work }));
        const shortMask = step.perResource.map((r) => !r.ok);

        tl.call(() => {
          setLockerTag(pid, "blocked", "Short");
        }, null, decisionTime);
        tl.add(locker.setLamp("blocked", false, d(0.2), { kill: false }), decisionTime);
        tl.add(locker.flashShort(shortMask, d(0.8), { kill: false }), decisionTime);
        tl.add(locker.shake(d(0.05)), decisionTime);
        tl.add(clerk.headShake(d(0.1), { kill: false }), decisionTime);
        tl.add(showLockerNote(pid, formatShortNote(shortList), false, false, { duration: d(0.25), kill: false }), decisionTime);

        const holdEnd = decisionTime + d(holdCard ? 0.55 : 1.05);
        if (!holdCard) {
          addZoomOutToOverview(holdEnd, 0.62);
        }

        if (holdCard) {
          tl.to({}, { duration: d(0.08) }, holdEnd);
        } else if (!isLastStep) {
          tl.call(() => {
            setLockerTag(pid, "idle", "Waiting");
          }, null, holdEnd);
          tl.add(locker.flashShort(null, 0, { kill: false }), holdEnd);
          tl.add(locker.setLamp("idle", false, d(0.22), { kill: false }), holdEnd);
          tl.add(hideLockerNote(pid, false, { duration: d(0.2), kill: false }), holdEnd);
          tl.to({}, { duration: useFollow ? d(0.66) : d(0.28) }, holdEnd);
        } else {
          for (const s of trace.stuck) {
            const sMask = new Array(model.m).fill(false);
            for (const item of s.short) sMask[item.resource] = true;
            tl.add(lockers[s.pid].setLamp("blocked", false, d(0.22), { kill: false }), holdEnd);
            tl.add(lockers[s.pid].flashShort(sMask, d(0.5), { kill: false }), holdEnd);
            if (s.pid !== pid) {
              tl.add(showLockerNote(s.pid, formatShortNote(s.short), false, false, { duration: d(0.25), kill: false }), holdEnd);
            }
            tl.call(() => {
              setLockerTag(s.pid, "blocked", "Stuck");
              if (s.pid === pid) showLockerNote(s.pid, formatShortNote(s.short), false, true);
            }, null, holdEnd);
          }
          tl.call(() => {
            setVaultTag(trace.finalWork);
          }, null, holdEnd);
          tl.to({}, { duration: useFollow ? d(0.70) : d(0.55) }, holdEnd);
        }
      }

      if (typeof opts.pauseAt === "number" && Number.isFinite(opts.pauseAt)) {
        const pauseTime = Math.max(0, Math.min(opts.pauseAt, tl.duration()));
        tl.pause(0, true);
        const stepDt = 0.02;
        for (let t = stepDt; t < pauseTime; t += stepDt) {
          tl.time(t, false);
        }
        tl.time(pauseTime, false);
        clockFrozen = true;
        gsap.globalTimeline.pause();
        simTime = pauseTime;
        applyCameraState();
        world.updateMatrixWorld(true);
        updateTags();
        renderer.render(threeScene, camera);
        if (typeof opts.onPause === "function") {
          const w = canvas.clientWidth || window.innerWidth;
          const h = canvas.clientHeight || window.innerHeight;
          const pv = new THREE.Vector3();
          const fxItems = fxLayer.children.map((ch) => {
            ch.getWorldPosition(pv).project(camera);
            return {
              visible: ch.visible,
              pos: { x: +ch.position.x.toFixed(2), y: +ch.position.y.toFixed(2), z: +ch.position.z.toFixed(2) },
              px: { x: Math.round((pv.x * 0.5 + 0.5) * w), y: Math.round((-pv.y * 0.5 + 0.5) * h) },
              scale: +ch.scale.x.toFixed(2),
            };
          });
          opts.onPause({ pauseTime, fxItems });
        }
      }
    });
  }

  function cancel() {
    unfreeze();
    if (!activeStep) {
      resetCameraToOverview();
      return;
    }
    const { targetSnapshot, timeline, resolve } = activeStep;
    activeStep = null;
    timeline.kill();
    clearFxLayer();
    showSnapshot(targetSnapshot);
    resolve();
  }

  function setFollow(on) {
    follow = reducedMotion ? false : Boolean(on);
    if (!follow) {
      resetCameraToOverview();
    }
  }

  function setModel(newModel, newTrace) {
    if (activeStep) cancel();
    model = newModel;
    trace = newTrace;
    buildForModel(model);
    showSnapshot(0);
  }

  function setSpeed(mult) {
    speed = Math.max(0.25, Number(mult) || 1);
    if (activeStep?.timeline) {
      activeStep.timeline.timeScale(speed);
    }
  }

  function setInsets(nextInsets = {}) {
    insets = { ...insets, ...nextInsets };
    fitCamera();
  }

  let drag = null;
  let spin = 0;
  let extra = 0;

  function onPointerDown(e) {
    drag = { x: e.clientX };
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  }
  function onPointerMove(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    spin = dx * 0.0055;
    extra += spin;
  }
  function onPointerUp() {
    drag = null;
  }
  function onResize() {
    fitCamera();
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("resize", onResize);

  // Tag projection with shelf keep-out and screen-space de-overlap pass
  const tmpV = new THREE.Vector3();
  const projectedTags = [];
  const shelfRects = [];

  function projectAnchor(obj3, dx = 0, dy = 0) {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    obj3.getWorldPosition(tmpV);
    tmpV.project(camera);
    return {
      x: (tmpV.x * 0.5 + 0.5) * w + dx,
      y: (-tmpV.y * 0.5 + 0.5) * h + dy,
    };
  }

  function updateTags() {
    const w = canvas.clientWidth || window.innerWidth;
    const minCenterX = (insets.left || 0) + 8;
    const maxCenterX = w - (insets.right || 0) - 8;

    projectedTags.length = 0;
    shelfRects.length = 0;

    for (let pid = 0; pid < lockers.length; pid++) {
      const l = lockers[pid];
      const tl = projectAnchor(l.shelfTL);
      const br = projectAnchor(l.shelfBR);
      shelfRects.push({
        pid,
        left: Math.min(tl.x, br.x) - 6,
        right: Math.max(tl.x, br.x) + 6,
        top: Math.min(tl.y, br.y) - 6,
        bottom: Math.max(tl.y, br.y) + 6,
      });
    }

    if (vault && vaultTag) {
      const p = projectAnchor(vault.anchorTag, 0, 22);
      projectedTags.push({
        el: vaultTag.el,
        x: p.x,
        y: p.y,
        w: vaultTag.el.offsetWidth || 120,
        h: vaultTag.el.offsetHeight || 32,
        isNote: false,
        pid: -1,
      });
    }

    for (let pid = 0; pid < lockers.length; pid++) {
      const locker = lockers[pid];
      const t = lockerTags[pid];
      if (!t) continue;

      const pTop = projectAnchor(locker.anchorTop);
      projectedTags.push({
        el: t.el,
        x: pTop.x,
        y: pTop.y,
        w: t.el.offsetWidth || 110,
        h: t.el.offsetHeight || 32,
        isNote: false,
        pid,
      });

      if (parseFloat(t.noteEl.style.opacity || "0") > 0.02) {
        const nw = t.noteEl.offsetWidth || 140;
        const nh = t.noteEl.offsetHeight || 32;
        // Back-row notes start right above their own tag to stay clear of front lockers' shelves;
        // front-row notes start right under their own locker on the open floor apron.
        const isBack = t.tier === 1;
        const pNote = isBack
          ? projectAnchor(locker.anchorTop, 0, -(nh + 8))
          : projectAnchor(locker.anchorNote, 0, nh + 10);
        const clampedX = Math.min(Math.max(pNote.x, minCenterX + nw / 2), Math.max(minCenterX + nw / 2, maxCenterX - nw / 2));
        projectedTags.push({
          el: t.noteEl,
          x: clampedX,
          y: pNote.y,
          w: nw,
          h: nh,
          isNote: true,
          pid,
        });
      }
    }

    // Keep notes clear of any other locker's shelf opening
    for (const item of projectedTags) {
      if (!item.isNote) continue;
      for (const sr of shelfRects) {
        if (sr.pid === item.pid) continue;
        const itemLeft = item.x - item.w / 2;
        const itemRight = item.x + item.w / 2;
        const itemTop = item.y - item.h;
        const itemBot = item.y;
        if (itemRight > sr.left && itemLeft < sr.right && itemBot > sr.top && itemTop < sr.bottom) {
          const pushUp = itemBot - sr.top + 6;
          const pushDown = sr.bottom - itemTop + 6;
          item.y += pushUp <= pushDown ? -pushUp : pushDown;
        }
      }
    }

    // Sort bottom-to-top (largest Y first) and nudge any overlapping pills vertically
    projectedTags.sort((a, b) => b.y - a.y);
    for (let i = 0; i < projectedTags.length; i++) {
      const a = projectedTags[i];
      for (let j = 0; j < i; j++) {
        const b = projectedTags[j];
        const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 + 8;
        const minGapY = b.h + 6;
        const gapY = b.y - a.y;
        if (overlapX && gapY >= -a.h && gapY < minGapY) {
          a.y = b.y - minGapY;
        }
      }
      a.el.style.transform = `translate(-50%, -100%) translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px)`;
    }

    // Position the comparison card beside the focused locker, never covering shelves or clerk
    if (cmpCard && parseFloat(cmpCard.el.style.opacity || "0") > 0.01) {
      const h = canvas.clientHeight || window.innerHeight || 900;
      const locker = lockers[cmpCard.pid];
      const sr = shelfRects[cmpCard.pid];
      if (locker && sr && clerk) {
        const cardW = cmpCard.el.offsetWidth || 310;
        const cardH = cmpCard.el.offsetHeight || 220;
        const doorTipPt = projectAnchor(locker.doorTip);
        const clerkFoot = projectAnchor(clerk.group);
        const clerkHead = projectAnchor(clerk.head);
        const clerkLeft = Math.min(clerkFoot.x, clerkHead.x) - 24;
        const clerkRight = Math.max(clerkFoot.x, clerkHead.x) + 24;

        const lockerLeft = Math.min(sr.left, doorTipPt.x - 10, clerkLeft);
        const lockerRight = Math.max(sr.right, clerkRight);
        const anchorPt = projectAnchor(
          cmpCard.side === -1 ? locker.anchorCardLeft : locker.anchorCardRight
        );

        let cardX = cmpCard.side === -1
          ? Math.min(anchorPt.x - cardW, lockerLeft - 18 - cardW)
          : Math.max(anchorPt.x, lockerRight + 18);

        const minX = (insets.left || 0) + 12;
        const maxX = Math.max(minX, w - (insets.right || 0) - 12 - cardW);
        cardX = Math.min(Math.max(cardX, minX), maxX);

        const minY = (insets.top || 0) + 12;
        const maxY = Math.max(minY, h - (insets.bottom || 0) - 12 - cardH);
        const cardY = Math.min(Math.max(anchorPt.y - cardH * 0.5, minY), maxY);

        cmpCard.el.style.transform = `translate(${cardX.toFixed(1)}px, ${cardY.toFixed(1)}px)`;
      }
    }
  }

  const clock = new THREE.Clock();
  function frame() {
    if (disposed) return;
    const rawDt = Math.min(clock.getDelta(), 0.05);
    const dt = clockFrozen ? 0 : rawDt;
    if (!clockFrozen) simTime += dt;
    const time = simTime;
    shared.uTime.value = time;

    if (!clockFrozen) {
      if (!drag) {
        spin *= 0.9;
        extra += spin;
        extra += (0 - extra) * 0.025;
      }
      extra = THREE.MathUtils.clamp(extra, -0.5, 0.5);
      world.rotation.y = BASE_ROT + extra + (reducedMotion ? 0 : Math.sin(time * 0.35) * 0.025);

      for (const l of lockers) l.update(time, dt, reducedMotion);
      if (vault) vault.update(time, dt, reducedMotion);
      if (clerk) clerk.update(time, dt, reducedMotion);
      for (const pl of plants) pl.update(time, reducedMotion);
    }

    applyCameraState();
    world.updateMatrixWorld(true);
    updateTags();
    renderer.render(threeScene, camera);
    rafId = requestAnimationFrame(frame);
  }

  fitCamera();
  rafId = requestAnimationFrame(frame);

  function dispose() {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (activeStep) cancel();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("resize", onResize);
    clearBuiltScene();
    renderer.dispose();
  }

  function captureImage() {
    if (disposed) return null;
    try {
      applyCameraState();
      world.updateMatrixWorld(true);
      renderer.render(threeScene, camera);
      const out = document.createElement("canvas");
      out.width = canvas.width || 1280;
      out.height = canvas.height || 720;
      const ctx = out.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#d8efe3";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, 0, 0, out.width, out.height);
      return out.toDataURL("image/jpeg", 0.9);
    } catch {
      return null;
    }
  }

  return {
    setModel,
    showSnapshot,
    playStep,
    setSpeed,
    setInsets,
    setFollow,
    cancel,
    captureImage,
    dispose,
  };
}
