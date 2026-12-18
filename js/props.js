// Painted 3D props for Banker's Vault: locker, central hero vault, raised terrace, clerk, plinth and decor.
// Built exclusively with gouache.js, items.js and theme.js to match the approved sample kit/locker.html.

import * as THREE from "three";
import gsap from "gsap";
import { paint, paintCached, piece, rbox, at, blob, glowTexture, col } from "./gouache.js";
import { makeItem, makeGhost, makeDash, GHOST_MAT } from "./items.js";
import { PALETTE, RESOURCES, STATUS_COLOR } from "./theme.js";

const DOOR_OPEN = -1.80;
const VAULT_DOOR_OPEN = -1.80; // ~103° open: shows inner mechanism, wheel, spokes & bolts cleanly
const SLOTS_PER_ROW = 5;
const MAX_SLOTS = 10;

export function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function drawPlaqueCanvas(canvas, text, bgHex = PALETTE.paper, fgHex = PALETTE.ink) {
  const g = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = bgHex;
  g.beginPath();
  g.roundRect(6, 6, w - 12, h - 12, 26);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = PALETTE.outline;
  g.stroke();
  g.fillStyle = fgHex;
  g.font = '700 80px "DM Sans", system-ui, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + 4);
}

function drawOrderBadgeCanvas(canvas, text) {
  const g = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = PALETTE.paper;
  g.beginPath();
  g.roundRect(8, 8, w - 16, h - 16, 28);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = PALETTE.outline;
  g.stroke();
  // Crisp green completion dot on left
  g.fillStyle = PALETTE.ok;
  g.beginPath();
  g.arc(54, h / 2, 16, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = PALETTE.outline;
  g.stroke();
  // Bold DM Sans ordinal text
  g.fillStyle = PALETTE.ink;
  g.font = '700 72px "DM Sans", system-ui, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2 + 20, h / 2 + 3);
}

/**
 * Builds one process locker (P0..P7) with m resource shelves (1..4).
 * Compartment height is fixed near the approved sample so locker height follows m.
 * Each shelf has 10 slots laid out as two rows of 5, with the back row on a raised wooden riser.
 */
export function buildLocker({ pid, m }) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const W = 3.30;
  const D = 1.75;
  const t = 0.16;
  const COMP = 1.08;
  const H = 2 * t + m * COMP; // 1.40 (m=1), 2.48 (m=2), 3.56 (m=3), 4.64 (m=4)

  // Per-locker materials for independent red-flash and lamp glow
  const bodyMat = paint(PALETTE.lockerBody);
  const insetMat = paintCached(PALETTE.lockerInset);
  const capMat = paintCached(PALETTE.lockerCap);
  const walnutMat = paintCached(PALETTE.walnut);
  const shelfMat = paintCached(PALETTE.shelf);
  const brassMat = paintCached(PALETTE.brass);
  const brassDarkMat = paintCached(PALETTE.brassDark);
  const umberMat = paintCached(PALETTE.outline);
  const shirtMat = paintCached(PALETTE.shirt);
  const bulbMat = paint(STATUS_COLOR.idle);
  const ghostColorFor = (r) => {
    const c = col(RESOURCES[r].color);
    if (r === 0) c.lerp(col(PALETTE.outline), 0.16);
    return c;
  };
  const dashColorFor = (r) => {
    const c = col(RESOURCES[r].color);
    const amt = r === 0 ? 0.36 : r === 3 ? 0.24 : 0.20;
    return c.lerp(col(PALETTE.outline), amt);
  };
  const ghostMats = Array.from({ length: m }, (_, r) => {
    const gm = paint(RESOURCES[r].color, { transparent: true });
    gm.uniforms.uColor.value.copy(ghostColorFor(r));
    gm.uniforms.uOpacity.value = 0.58;
    return gm;
  });
  const needPadGeo = rbox(0.46 * 0.88, 0.012, 0.60 * 0.88, 0.03);
  const needPadMat = new THREE.MeshBasicMaterial({
    color: col(PALETTE.walnut),
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });

  // Soft contact shadow underneath locker
  const shadow = blob(4.4, 2.7, 0.78);
  shadow.position.set(0, 0.015, 0.15);
  group.add(shadow);

  // Locker body: 5 walls (open front)
  body.add(at(piece(rbox(W, H, t), bodyMat), 0, H / 2, -D / 2 + t / 2));
  body.add(at(piece(rbox(t, H, D), bodyMat), -W / 2 + t / 2, H / 2, 0));
  body.add(at(piece(rbox(t, H, D), bodyMat), W / 2 - t / 2, H / 2, 0));
  body.add(at(piece(rbox(W, t, D), bodyMat), 0, t / 2, 0));
  body.add(at(piece(rbox(W + 0.16, t + 0.04, D + 0.12, 0.06), bodyMat), 0, H - t / 2, 0));

  // Walnut back panel inside
  body.add(at(piece(rbox(W - 2 * t, H - 2 * t, 0.04, 0.01), walnutMat, { outline: false }), 0, H / 2, -D / 2 + t + 0.02));

  // Feet
  for (const sx of [-1, 1]) {
    body.add(at(piece(rbox(0.32, 0.12, 0.32, 0.05), umberMat, { thin: true }), sx * (W / 2 - 0.25), -0.02, 0.52));
  }

  // Brass top trim & cap
  body.add(at(piece(rbox(W + 0.2, 0.06, D + 0.16, 0.02), brassMat, { thin: true }), 0, H - t - 0.01, 0));
  body.add(at(piece(rbox(W + 0.06, 0.1, D + 0.02, 0.04), capMat), 0, H + 0.04, 0));

  // Shelves: m compartments, top (0) to bottom (m - 1)
  const IW = W - 2 * t;
  const PITCH = IW / SLOTS_PER_ROW;
  const ITEM_SCALE = 0.88;
  const RISER_H = 0.25;
  const RISER_D = 0.68;
  const RISER_Z = -D / 2 + t + RISER_D / 2 + 0.02;
  const SLOT_Z_FRONT = 0.44;
  const SLOT_Z_BACK = -0.34;

  const ROW_Y = [];
  for (let r = 0; r < m; r++) {
    // r=0 is top shelf, r=m-1 is bottom shelf
    const shelfIndexFromBottom = m - 1 - r;
    const baseY = t + shelfIndexFromBottom * COMP + 0.04;
    ROW_Y.push(baseY);
    // Back-row wooden riser step so back row peeks clearly above front row
    body.add(at(piece(rbox(IW - 0.04, RISER_H, RISER_D, 0.02), shelfMat, { thin: true }), 0, baseY + RISER_H / 2, RISER_Z));
  }

  // Bottom shelf liner
  body.add(at(piece(rbox(IW, 0.04, D - t - 0.02, 0.01), shelfMat, { outline: false }), 0, t + 0.02, t / 2));
  // Divider shelves
  for (let j = 1; j < m; j++) {
    const y = t + j * COMP;
    body.add(at(piece(rbox(IW, 0.08, D - t - 0.02, 0.02), shelfMat, { thin: true }), 0, y, t / 2));
    body.add(at(piece(rbox(0.55, 0.065, 0.02, 0.01), brassMat, { outline: false }), 0, y - 0.005, D / 2 + 0.005));
  }

  function slotPos(r, k) {
    const isBack = k >= SLOTS_PER_ROW;
    const colIdx = isBack ? k - SLOTS_PER_ROW : k;
    const x = -IW / 2 + PITCH * (colIdx + 0.5);
    const y = ROW_Y[r] + (isBack ? RISER_H : 0);
    const z = isBack ? SLOT_Z_BACK : SLOT_Z_FRONT;
    return new THREE.Vector3(x, y, z);
  }

  // Door, hinged on left front edge
  const hinge = new THREE.Group();
  hinge.position.set(-W / 2, 0, D / 2);
  body.add(hinge);
  const door = new THREE.Group();
  hinge.add(door);
  const DT = 0.14;

  door.add(at(piece(rbox(W, H, DT, 0.06), bodyMat), W / 2, H / 2, DT / 2));
  door.add(at(piece(rbox(W - 0.5, Math.max(0.75, H - 0.46), 0.05, 0.05), insetMat, { thin: true }), W / 2, H / 2, DT + 0.01));

  // Dial
  const dial = new THREE.Group();
  const dialY = m === 1 ? H * 0.35 : H * 0.39;
  dial.position.set(W / 2, dialY, DT + 0.03);
  door.add(dial);
  {
    const dialScale = m === 1 ? 0.46 : m === 2 ? 0.78 : 0.94;
    dial.scale.setScalar(dialScale);
    const ring = piece(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 32), brassMat);
    ring.rotation.x = Math.PI / 2;
    dial.add(ring);
    const face = piece(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 32), shirtMat, { thin: true });
    face.rotation.x = Math.PI / 2;
    face.position.z = 0.02;
    dial.add(face);
    for (let i = 0; i < 12; i++) {
      const tk = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.02), umberMat);
      const a = (i / 12) * Math.PI * 2;
      tk.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.09);
      tk.rotation.z = a + Math.PI / 2;
      dial.add(tk);
    }
    const knob = piece(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 20), brassDarkMat, { thin: true });
    knob.rotation.x = Math.PI / 2;
    knob.position.z = 0.1;
    dial.add(knob);
    const spoke = piece(rbox(0.06, 0.48, 0.06, 0.02), brassMat, { thin: true });
    spoke.position.z = 0.17;
    dial.add(spoke);
  }

  // Handle
  {
    const handleH = Math.min(0.9, H * 0.46);
    const handleY = H * 0.45;
    const hd = piece(rbox(0.1, handleH, 0.1, 0.045), brassMat);
    hd.position.set(W - 0.34, handleY, DT + 0.17);
    door.add(hd);
    const offY = handleH * 0.4;
    for (const dy of [-offY, offY]) {
      door.add(at(piece(rbox(0.08, 0.08, 0.16, 0.03), brassDarkMat, { thin: true }), W - 0.34, handleY + dy, DT + 0.07));
    }
  }

  // Rivets
  for (const [rx, ry] of [[0.18, 0.18], [W - 0.18, 0.18], [0.18, H - 0.18], [W - 0.18, H - 0.18]]) {
    door.add(at(piece(new THREE.SphereGeometry(0.05, 10, 8), brassMat, { thin: true }), rx, ry, DT + 0.01));
  }

  // Hinges
  const hingeOff = Math.min(0.5, H * 0.24);
  for (const hy of [hingeOff, H - hingeOff]) {
    body.add(at(piece(new THREE.CylinderGeometry(0.06, 0.06, Math.min(0.34, H * 0.22), 14), brassDarkMat, { thin: true }), -W / 2 - 0.01, hy, D / 2 + 0.02));
  }

  // Inner door: walnut panel, brass hooks, red-top ledger card
  door.add(at(piece(rbox(W - 0.5, Math.max(0.75, H - 0.46), 0.04, 0.04), walnutMat, { thin: true }), W / 2, H / 2, -0.02));
  const hookY = H - Math.min(0.55, H * 0.22);
  for (const hx of [0.85, 1.65, 2.45]) {
    door.add(at(piece(new THREE.SphereGeometry(0.06, 10, 8), brassMat, { thin: true }), hx, hookY, -0.07));
  }
  {
    const card = document.createElement("canvas");
    card.width = 256;
    card.height = 320;
    const g = card.getContext("2d");
    g.fillStyle = PALETTE.paper;
    g.fillRect(0, 0, 256, 320);
    g.strokeStyle = "rgba(35,58,51,.35)";
    g.lineWidth = 3;
    for (let y = 96; y < 320; y += 44) {
      g.beginPath();
      g.moveTo(24, y);
      g.lineTo(232, y);
      g.stroke();
    }
    g.fillStyle = PALETTE.ledger;
    g.fillRect(0, 0, 256, 18);
    const ledgerTex = new THREE.CanvasTexture(card);
    const cardW = m === 1 ? 0.62 : 0.92;
    const cardH = m === 1 ? 0.72 : 1.12;
    const mCard = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW, cardH),
      new THREE.MeshBasicMaterial({ map: ledgerTex })
    );
    mCard.position.set(W / 2 + 0.35, H * 0.44, -0.045);
    mCard.rotation.set(0, Math.PI, 0.05);
    door.add(mCard);
  }

  // Big brass order badge plate (mounted on upper center of front door, visible when shut)
  const badgeGroup = new THREE.Group();
  const badgeY = m === 1 ? H * 0.74 : H * 0.77;
  const badgeW = 2.05;
  const badgeH = m === 1 ? 0.54 : 0.78;
  badgeGroup.position.set(W / 2, badgeY, DT + 0.06);
  badgeGroup.visible = false;
  door.add(badgeGroup);
  badgeGroup.add(piece(rbox(badgeW, badgeH, 0.1, 0.14), brassMat, { thin: true }));
  const badgeCanvas = document.createElement("canvas");
  badgeCanvas.width = 340;
  badgeCanvas.height = 128;
  drawOrderBadgeCanvas(badgeCanvas, "1st");
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  const badgePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(badgeW - 0.18, badgeH - 0.12),
    new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true })
  );
  badgePlane.position.z = 0.06;
  badgeGroup.add(badgePlane);

  // Number plaque ("P0".."P7") on top-left (DM Sans)
  const plaqueCanvas = document.createElement("canvas");
  plaqueCanvas.width = 256;
  plaqueCanvas.height = 128;
  drawPlaqueCanvas(plaqueCanvas, `P${pid}`);
  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 80px "DM Sans"').then(() => {
      drawPlaqueCanvas(plaqueCanvas, `P${pid}`);
      plaqueTex.needsUpdate = true;
    }).catch(() => {});
  }
  const board = new THREE.Group();
  board.position.set(-0.65, H + 0.42, D / 2 - 0.14);
  body.add(board);
  board.add(piece(rbox(1.24, 0.64, 0.1, 0.06), brassMat));
  for (const px of [-0.4, 0.4]) {
    board.add(at(piece(rbox(0.07, 0.36, 0.07, 0.02), brassDarkMat, { thin: true }), px, -0.4, -0.02));
  }
  const plaquePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.54),
    new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
  );
  plaquePlane.position.set(0, 0, 0.06);
  board.add(plaquePlane);

  // Status lamp on top-right
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0.92, H + 0.09, -0.1);
  body.add(lampGroup);
  lampGroup.add(at(piece(new THREE.CylinderGeometry(0.22, 0.3, 0.14, 20), brassMat), 0, 0.07, 0));
  const bulb = piece(new THREE.SphereGeometry(0.22, 20, 14), bulbMat);
  bulb.position.y = 0.34;
  lampGroup.add(bulb);
  lampGroup.add(at(piece(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14), brassDarkMat, { thin: true }), 0, 0.58, 0));

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color: col("#ffffff"), transparent: true, depthWrite: false, opacity: 0 })
  );
  glow.scale.set(1.5, 1.5, 1);
  glow.position.y = 0.34;
  lampGroup.add(glow);

  // Anchors for floating HTML tags (on group so shake() doesn't jitter tags) and shelf keep-out
  const anchorTop = new THREE.Object3D();
  anchorTop.position.set(0.15, H + 0.92, 0);
  group.add(anchorTop);

  // Note anchor right below the locker front apron
  const anchorNote = new THREE.Object3D();
  anchorNote.position.set(0, -0.1, D / 2 + 0.5);
  group.add(anchorNote);

  // Side anchors for the close-up comparison card (left and right of locker + open door)
  const anchorCardLeft = new THREE.Object3D();
  anchorCardLeft.position.set(-W / 2 - 1.25, H * 0.54, 0.35);
  group.add(anchorCardLeft);

  const anchorCardRight = new THREE.Object3D();
  anchorCardRight.position.set(W / 2 + 1.45, H * 0.54, 0.35);
  group.add(anchorCardRight);

  // Outer tip of the door for screen-space keep-out
  const doorTip = new THREE.Object3D();
  doorTip.position.set(W, H * 0.5, DT);
  door.add(doorTip);

  // Shelf opening corners for screen-space keep-out check
  const shelfTL = new THREE.Object3D();
  shelfTL.position.set(-W / 2, H - t, D / 2);
  body.add(shelfTL);
  const shelfBR = new THREE.Object3D();
  shelfBR.position.set(W / 2, t, D / 2);
  body.add(shelfBR);

  // Stand clearly in front of the locker (right-front apron), clear of open doors and decor
  const clerkStand = new THREE.Object3D();
  clerkStand.position.set(1.08, 0, D / 2 + 0.85);
  group.add(clerkStand);

  // Shelf contents state
  const rows = Array.from({ length: m }, () => ({
    items: new Array(MAX_SLOTS).fill(null),
    ghosts: new Array(MAX_SLOTS).fill(null),
    dashes: new Array(MAX_SLOTS).fill(null),
    insets: new Array(MAX_SLOTS).fill(null),
  }));

  function clearSlot(r, k) {
    const row = rows[r];
    if (row.items[k]) {
      gsap.killTweensOf(row.items[k].scale);
      body.remove(row.items[k]);
      row.items[k] = null;
    }
    if (row.ghosts[k]) {
      gsap.killTweensOf(row.ghosts[k].scale);
      body.remove(row.ghosts[k]);
      row.ghosts[k] = null;
    }
    if (row.dashes[k]) {
      row.dashes[k].geometry.dispose();
      row.dashes[k].material.dispose();
      body.remove(row.dashes[k]);
      row.dashes[k] = null;
    }
    if (row.insets[k]) {
      body.remove(row.insets[k]);
      row.insets[k] = null;
    }
  }

  function setItemAtSlot(r, k, kind) {
    if (r < 0 || r >= m || k < 0 || k >= MAX_SLOTS) return null;
    clearSlot(r, k);
    const pos = slotPos(r, k);
    if (kind === "item") {
      const it = makeItem(r, ITEM_SCALE);
      it.position.copy(pos);
      body.add(it);
      rows[r].items[k] = it;
      return it;
    }
    if (kind === "ghost") {
      const pad = new THREE.Mesh(needPadGeo, needPadMat);
      pad.position.set(pos.x, pos.y + 0.004, pos.z);
      body.add(pad);
      rows[r].insets[k] = pad;

      const da = makeDash(r, 0.48 * ITEM_SCALE, 0.62 * ITEM_SCALE);
      da.material.uniforms.uColor.value.copy(dashColorFor(r));
      da.position.set(pos.x, pos.y + 0.015, pos.z);
      body.add(da);
      rows[r].dashes[k] = da;

      const gh = makeGhost(r, ITEM_SCALE, ghostMats[r]);
      gh.position.copy(pos);
      gh.userData.baseY = pos.y;
      gh.userData.phase = k * 0.7 + r;
      body.add(gh);
      rows[r].ghosts[k] = gh;
      return gh;
    }
    return null;
  }

  function setCounts(allocRow, needRow) {
    for (let r = 0; r < m; r++) {
      const alloc = Math.min(MAX_SLOTS, Math.max(0, allocRow[r] || 0));
      const need = Math.min(MAX_SLOTS - alloc, Math.max(0, needRow[r] || 0));
      for (let k = 0; k < MAX_SLOTS; k++) {
        if (k < alloc) setItemAtSlot(r, k, "item");
        else if (k < alloc + need) setItemAtSlot(r, k, "ghost");
        else clearSlot(r, k);
      }
    }
  }

  let currentLamp = "idle";
  const LAMP_FX = {
    idle: { emissive: 0.0, glow: 0.0 },
    checking: { emissive: 0.45, glow: 0.85 },
    fits: { emissive: 0.4, glow: 0.75 },
    blocked: { emissive: 0.5, glow: 0.9 },
    done: { emissive: 0.45, glow: 0.88 },
  };

  function setLamp(status, instant = false, duration = 0.3, { kill = true } = {}) {
    const hex = STATUS_COLOR[status] || STATUS_COLOR.idle;
    const fx = LAMP_FX[status] || LAMP_FX.idle;
    const c = col(hex);
    if (kill) {
      gsap.killTweensOf([bulbMat.uniforms.uColor.value, bulbMat.uniforms.uEmissive, glow.material, glow.material.color]);
    }
    if (instant) {
      currentLamp = status;
      bulbMat.uniforms.uColor.value.copy(c);
      bulbMat.uniforms.uEmissive.value = fx.emissive;
      glow.material.color.set(hex);
      glow.material.opacity = fx.glow;
      return null;
    }
    const tl = gsap.timeline();
    tl.call(() => { currentLamp = status; }, null, 0);
    tl.to(bulbMat.uniforms.uColor.value, { r: c.r, g: c.g, b: c.b, duration, immediateRender: false }, 0);
    tl.to(bulbMat.uniforms.uEmissive, { value: fx.emissive, duration, immediateRender: false }, 0);
    tl.to(glow.material.color, { r: c.r, g: c.g, b: c.b, duration, immediateRender: false }, 0);
    tl.to(glow.material, { opacity: fx.glow, duration, immediateRender: false }, 0);
    return tl;
  }

  function setDoor(open, instant = false, duration = 0.55) {
    const targetRot = open ? DOOR_OPEN : 0;
    gsap.killTweensOf(hinge.rotation);
    if (instant) {
      hinge.rotation.y = targetRot;
      return null;
    }
    return gsap.to(hinge.rotation, { y: targetRot, duration, ease: "power3.inOut" });
  }

  function setDial(angle, instant = false, duration = 0.45) {
    gsap.killTweensOf(dial.rotation);
    if (instant) {
      dial.rotation.z = angle;
      return null;
    }
    return gsap.to(dial.rotation, { z: angle, duration, ease: "power2.inOut" });
  }

  let currentOrder = 0;
  function setOrderBadge(order, instant = false, duration = 0.4) {
    currentOrder = order;
    gsap.killTweensOf(badgeGroup.scale);
    if (!order || order <= 0) {
      badgeGroup.visible = false;
      badgeGroup.scale.setScalar(1);
      return null;
    }
    const label = ordinal(order);
    drawOrderBadgeCanvas(badgeCanvas, label);
    if (document.fonts && document.fonts.load) {
      document.fonts.load('700 72px "DM Sans"').then(() => {
        if (currentOrder === order) {
          drawOrderBadgeCanvas(badgeCanvas, label);
          badgeTex.needsUpdate = true;
        }
      }).catch(() => {});
    }
    badgeTex.needsUpdate = true;
    if (instant) {
      badgeGroup.visible = true;
      badgeGroup.scale.setScalar(1);
      return null;
    }
    const tl = gsap.timeline();
    tl.call(() => {
      badgeGroup.visible = true;
      badgeGroup.scale.setScalar(0.2);
    }, null, 0);
    tl.fromTo(
      badgeGroup.scale,
      { x: 0.2, y: 0.2, z: 0.2 },
      { x: 1, y: 1, z: 1, duration, ease: "back.out(2.2)", immediateRender: false },
      0
    );
    return tl;
  }

  function flashShort(shortMask, tintDuration = 0.85, { kill = true } = {}) {
    const applyColors = () => {
      for (let r = 0; r < m; r++) {
        const isShort = !!(shortMask && shortMask[r]);
        if (isShort) {
          ghostMats[r].uniforms.uColor.value.set(PALETTE.alarm);
        } else {
          ghostMats[r].uniforms.uColor.value.copy(ghostColorFor(r));
        }
        for (const da of rows[r].dashes) {
          if (da) {
            if (isShort) da.material.uniforms.uColor.value.set(PALETTE.alarm);
            else da.material.uniforms.uColor.value.copy(dashColorFor(r));
          }
        }
      }
    };
    if (kill) {
      applyColors();
      if (shortMask && shortMask.some(Boolean) && tintDuration > 0) {
        gsap.killTweensOf(bodyMat.uniforms.uTintAmt);
        return gsap.fromTo(bodyMat.uniforms.uTintAmt, { value: 0.45 }, { value: 0, duration: tintDuration, ease: "power2.out" });
      }
      if (!shortMask) bodyMat.uniforms.uTintAmt.value = 0;
      return null;
    }
    const tl = gsap.timeline();
    tl.call(() => {
      applyColors();
      if (!shortMask) bodyMat.uniforms.uTintAmt.value = 0;
    }, null, 0);
    if (shortMask && shortMask.some(Boolean) && tintDuration > 0) {
      tl.fromTo(bodyMat.uniforms.uTintAmt, { value: 0.45 }, { value: 0, duration: tintDuration, ease: "power2.out", immediateRender: false }, 0);
    }
    return tl;
  }

  function shake(stepDuration = 0.05) {
    gsap.killTweensOf(body.position);
    return gsap.fromTo(
      body.position,
      { x: 0 },
      { x: 0.07, duration: stepDuration, yoyo: true, repeat: 7, ease: "sine.inOut", immediateRender: false, onComplete: () => (body.position.x = 0) }
    );
  }

  function pulseShelf(r, dur = 0.16) {
    const tl = gsap.timeline();
    for (const gh of rows[r].ghosts) {
      if (gh) tl.to(gh.scale, { x: ITEM_SCALE * 1.24, y: ITEM_SCALE * 1.24, z: ITEM_SCALE * 1.24, duration: dur, yoyo: true, repeat: 1 }, 0);
    }
    return tl;
  }

  function pulseBulb(dur = 0.16, repeats = 5) {
    gsap.killTweensOf(bulb.scale);
    return gsap.fromTo(
      bulb.scale,
      { x: 1, y: 1, z: 1 },
      { x: 1.18, y: 1.18, z: 1.18, duration: dur, yoyo: true, repeat: repeats, ease: "sine.inOut", immediateRender: false, onComplete: () => bulb.scale.setScalar(1) }
    );
  }

  function getSlotWorldPos(r, k, out = new THREE.Vector3()) {
    body.updateWorldMatrix(true, false);
    out.copy(slotPos(r, k)).applyMatrix4(body.matrixWorld);
    return out;
  }

  function getTopExitWorldPos(r, k, out = new THREE.Vector3()) {
    body.updateWorldMatrix(true, false);
    const sp = slotPos(r, k);
    out.set(sp.x, H + 0.35, sp.z).applyMatrix4(body.matrixWorld);
    return out;
  }

  function getClerkStandPos(out = new THREE.Vector3()) {
    group.updateWorldMatrix(true, false);
    return clerkStand.getWorldPosition(out);
  }

  function update(time, dt, reducedMotion) {
    if (reducedMotion) return;
    for (let r = 0; r < m; r++) {
      for (const gh of rows[r].ghosts) {
        if (gh) gh.position.y = gh.userData.baseY + 0.04 + Math.sin(time * 2 + gh.userData.phase) * 0.032;
      }
      for (const it of rows[r].items) {
        if (it?.userData.spin) it.userData.spin.rotation.y += dt * 0.8;
      }
    }
    if (currentLamp === "idle") {
      bulbMat.uniforms.uEmissive.value = 0.03 + Math.sin(time * 2 + pid * 0.9) * 0.025;
    }
  }

  function resetImmediate() {
    gsap.killTweensOf([hinge.rotation, dial.rotation, body.position, bodyMat.uniforms.uTintAmt, bulb.scale, badgeGroup.scale]);
    body.position.set(0, 0, 0);
    bodyMat.uniforms.uTintAmt.value = 0;
    bulb.scale.setScalar(1);
    flashShort(null, 0);
  }

  return {
    group,
    body,
    pid,
    m,
    H,
    W,
    D,
    ITEM_SCALE,
    anchorTop,
    anchorNote,
    anchorCardLeft,
    anchorCardRight,
    doorTip,
    shelfTL,
    shelfBR,
    setCounts,
    setItemAtSlot,
    setDoor,
    setDial,
    setLamp,
    setOrderBadge,
    flashShort,
    shake,
    pulseShelf,
    pulseBulb,
    getSlotWorldPos,
    getTopExitWorldPos,
    getClerkStandPos,
    update,
    resetImmediate,
    dispose() {
      for (let r = 0; r < m; r++) {
        for (let k = 0; k < MAX_SLOTS; k++) clearSlot(r, k);
        ghostMats[r].dispose();
      }
      needPadGeo.dispose();
      needPadMat.dispose();
      plaqueTex.dispose();
      badgeTex.dispose();
      bodyMat.dispose();
      bulbMat.dispose();
    },
  };
}

/**
 * Builds the hero central bank vault: bigger than any locker, with an open brass vault door
 * facing the camera and a wide brass display counter/tray in front holding one pile per resource.
 */
export function buildVault({ m, lockerH = 3.56 }) {
  const group = new THREE.Group();

  const floorMat = paintCached(PALETTE.floor);
  const plinthMat = paintCached(PALETTE.plinth);
  const bodyMat = paintCached(PALETTE.lockerBody);
  const capMat = paintCached(PALETTE.lockerCap);
  const insetMat = paintCached(PALETTE.lockerInset);
  const walnutMat = paintCached(PALETTE.walnut);
  const shelfMat = paintCached(PALETTE.shelf);
  const brassMat = paintCached(PALETTE.brass);
  const brassDarkMat = paintCached(PALETTE.brassDark);
  const umberMat = paintCached(PALETTE.outline);
  const shirtMat = paintCached(PALETTE.shirt);
  const carpetMat = paintCached(PALETTE.carpet);

  // Soft contact shadow
  const shadow = blob(6.2, 5.4, 0.85);
  shadow.position.set(0, 0.015, 0.65);
  group.add(shadow);

  // Grand stepped circular stone base
  group.add(at(piece(new THREE.CylinderGeometry(2.45, 2.58, 0.18, 36), plinthMat), 0, 0.09, 0));
  group.add(at(piece(new THREE.CylinderGeometry(2.22, 2.28, 0.16, 36), floorMat, { thin: true }), 0, 0.24, 0));

  const dishPitch = m === 4 ? 0.84 : 0.98;
  const dishR = m === 4 ? 0.38 : 0.43;
  const trayW = Math.max(1.85, (m - 1) * dishPitch + dishR * 2 + 0.54);
  const trayD = 1.48;
  const trayZ = 2.95;
  const trayH = 0.34;
  const carpetW = Math.max(3.1, trayW + 0.55);

  // Grand stepped circular stone base
  group.add(at(piece(new THREE.CylinderGeometry(2.54, 2.68, 0.18, 36), plinthMat), 0, 0.09, 0));
  group.add(at(piece(new THREE.CylinderGeometry(2.30, 2.36, 0.16, 36), floorMat, { thin: true }), 0, 0.24, 0));

  // Welcome carpet runner extending in front of the vault + brass counter
  group.add(at(piece(rbox(carpetW, 0.04, 2.65, 0.04), carpetMat, { thin: true }), 0, 0.04, 2.75));
  group.add(at(piece(rbox(carpetW, 0.045, 0.08, 0.02), brassMat, { outline: false }), 0, 0.045, 1.48));
  group.add(at(piece(rbox(carpetW, 0.045, 0.08, 0.02), brassMat, { outline: false }), 0, 0.045, 4.02));

  // Chunky hollow-fronted round drum wall (opening facing +Z), scaled to stay taller than lockers
  const R_OUT = 2.12;
  const R_IN = 1.70;
  const WALL_H = Math.max(2.15, lockerH - 0.50);
  const OPEN_HALF_ANGLE = 0.68;

  const drumShape = new THREE.Shape();
  const startA = -Math.PI / 2 + OPEN_HALF_ANGLE;
  const endA = Math.PI * 1.5 - OPEN_HALF_ANGLE;
  drumShape.absarc(0, 0, R_OUT, startA, endA, false);
  drumShape.absarc(0, 0, R_IN, endA, startA, true);
  drumShape.closePath();

  const drumGeo = new THREE.ExtrudeGeometry(drumShape, {
    depth: WALL_H,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 32,
  });
  drumGeo.rotateX(-Math.PI / 2);
  const drum = piece(drumGeo, floorMat);
  drum.position.y = 0.30;
  group.add(drum);

  // Walnut interior floor inside drum + upper brass safe-deposit boxes + stepped inner treasure shelves
  group.add(at(piece(new THREE.CylinderGeometry(R_IN + 0.04, R_IN + 0.04, 0.06, 28), walnutMat, { outline: false }), 0, 0.33, 0));

  // Upper safe-deposit cabinet boxes on the curved back wall (above the stepped treasure shelves)
  const upperBoxStartY = 1.58;
  const boxH = 0.38;
  const boxW = 0.56;
  const boxRows = WALL_H > 2.65 ? 2 : 1;
  const boxCols = 3;
  for (let br = 0; br < boxRows; br++) {
    const by = upperBoxStartY + br * (boxH + 0.06);
    if (by + boxH / 2 > 0.30 + WALL_H - 0.14) continue;
    for (let bc = 0; bc < boxCols; bc++) {
      const bx = (bc - 1) * (boxW + 0.07);
      group.add(at(piece(rbox(boxW, boxH, 0.16, 0.03), brassMat, { thin: true }), bx, by, -R_IN + 0.34));
      group.add(at(piece(new THREE.SphereGeometry(0.032, 8, 6), brassDarkMat, { outline: false }), bx + 0.16, by, -R_IN + 0.43));
    }
  }

  // Stepped 2-tier interior walnut & brass shelves holding resource stacks proportional to Work
  const innerRackW = 2.24;
  const lowerShelfY = 0.46;
  const lowerShelfZ = 0.04;
  const upperShelfY = 0.92;
  const upperShelfZ = -0.66;
  // Side walnut risers supporting the stepped interior shelves
  for (const sx of [-1, 1]) {
    group.add(at(piece(rbox(0.12, 0.62, 1.35, 0.02), walnutMat, { thin: true }), sx * (innerRackW / 2 + 0.04), 0.65, -0.32));
  }
  // Lower shelf deck + brass front lip
  group.add(at(piece(rbox(innerRackW, 0.07, 0.68, 0.02), shelfMat, { thin: true }), 0, lowerShelfY, lowerShelfZ));
  group.add(at(piece(rbox(innerRackW, 0.05, 0.04, 0.01), brassMat, { outline: false }), 0, lowerShelfY, lowerShelfZ + 0.35));
  // Upper shelf deck + brass front lip + back panel
  group.add(at(piece(rbox(innerRackW, 0.07, 0.72, 0.02), shelfMat, { thin: true }), 0, upperShelfY, upperShelfZ));
  group.add(at(piece(rbox(innerRackW, 0.05, 0.04, 0.01), brassMat, { outline: false }), 0, upperShelfY, upperShelfZ + 0.37));
  group.add(at(piece(rbox(innerRackW, 0.50, 0.08, 0.02), walnutMat, { outline: false }), 0, upperShelfY - 0.28, upperShelfZ - 0.32));

  // Interior resource stack groups (1 bay per resource r=0..m-1)
  const innerBaySpan = innerRackW - 0.46;
  const innerBayX = (r) => (m === 1 ? 0 : -innerBaySpan / 2 + (innerBaySpan / (m - 1)) * r);
  const innerPileGroups = Array.from({ length: m }, (_, r) => {
    const g = new THREE.Group();
    g.position.set(innerBayX(r), 0, 0);
    group.add(g);
    return g;
  });

  // Brass doorway arch trim pillars
  for (const sx of [-1, 1]) {
    const px = sx * Math.sin(OPEN_HALF_ANGLE) * ((R_OUT + R_IN) / 2);
    const pz = Math.cos(OPEN_HALF_ANGLE) * ((R_OUT + R_IN) / 2);
    group.add(at(piece(rbox(0.28, WALL_H + 0.08, 0.42, 0.04), brassMat, { thin: true }), px, 0.30 + WALL_H / 2, pz));
  }

  // Grand emerald & brass cornice roof + dome + finial
  const roofY = 0.30 + WALL_H + 0.04;
  group.add(at(piece(new THREE.CylinderGeometry(2.28, 2.32, 0.14, 36), brassMat, { thin: true }), 0, roofY + 0.05, 0));
  group.add(at(piece(new THREE.CylinderGeometry(2.24, 2.26, 0.24, 36), bodyMat), 0, roofY + 0.23, 0));
  group.add(at(piece(new THREE.CylinderGeometry(1.44, 1.72, 0.34, 32), capMat), 0, roofY + 0.52, 0));
  group.add(at(piece(new THREE.CylinderGeometry(0.22, 0.34, 0.2, 22), brassMat, { thin: true }), 0, roofY + 0.77, 0));
  group.add(at(piece(new THREE.SphereGeometry(0.18, 18, 14), brassMat, { thin: true }), 0, roofY + 0.96, 0));

  // Big round brass vault door clearly hinged on the drum's left edge via a heavy crane hinge bracket
  const DOOR_R = 1.02;
  const pillarX = -Math.sin(OPEN_HALF_ANGLE) * ((R_OUT + R_IN) / 2);
  const pillarZ = Math.cos(OPEN_HALF_ANGLE) * ((R_OUT + R_IN) / 2);
  const doorHingeX = -1.78;
  const doorHingeZ = 1.66;
  const doorCenterY = 0.30 + Math.min(DOOR_R + 0.08, WALL_H * 0.48);

  // Stationary brass mounting brackets bolted onto the left doorway pillar reaching out to the hinge pin
  for (const dy of [-0.46, 0.46]) {
    const bracketW = Math.hypot(pillarX - doorHingeX, pillarZ - doorHingeZ);
    const bracketAngle = Math.atan2(pillarZ - doorHingeZ, pillarX - doorHingeX);
    const brk = piece(rbox(bracketW + 0.14, 0.14, 0.16, 0.03), brassDarkMat, { thin: true });
    brk.position.set((pillarX + doorHingeX) / 2, doorCenterY + dy, (pillarZ + doorHingeZ) / 2);
    brk.rotation.y = -bracketAngle;
    group.add(brk);
    group.add(at(piece(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 14), brassMat, { thin: true }), doorHingeX, doorCenterY + dy, doorHingeZ));
  }
  // Vertical hinge pin column connecting upper & lower hinge barrels
  group.add(at(piece(new THREE.CylinderGeometry(0.06, 0.06, 1.18, 14), brassDarkMat, { thin: true }), doorHingeX, doorCenterY, doorHingeZ));

  const vHinge = new THREE.Group();
  vHinge.position.set(doorHingeX, doorCenterY, doorHingeZ);
  vHinge.rotation.y = VAULT_DOOR_OPEN;
  group.add(vHinge);

  const doorOffsetX = DOOR_R + 0.14;
  // Moving crane-hinge arms reaching from the hinge pin across to the door hub
  for (const dy of [-0.46, 0.46]) {
    vHinge.add(at(piece(rbox(doorOffsetX * 0.92, 0.11, 0.11, 0.03), brassMat, { thin: true }), doorOffsetX * 0.46, dy, -0.14));
  }
  vHinge.add(at(piece(rbox(0.14, 1.04, 0.14, 0.03), brassDarkMat, { thin: true }), doorOffsetX * 0.88, 0, -0.14));

  const vDoor = new THREE.Group();
  vDoor.position.set(doorOffsetX, 0, 0.04);
  vHinge.add(vDoor);

  const disk = piece(new THREE.CylinderGeometry(DOOR_R, DOOR_R, 0.22, 36), brassMat);
  disk.rotation.x = Math.PI / 2;
  vDoor.add(disk);

  const innerDisk = piece(new THREE.CylinderGeometry(DOOR_R * 0.78, DOOR_R * 0.78, 0.24, 30), insetMat, { thin: true });
  innerDisk.rotation.x = Math.PI / 2;
  vDoor.add(innerDisk);

  // 8 radial brass locking bolts protruding around the vault door edge
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bolt = piece(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), brassDarkMat, { thin: true });
    bolt.position.set(Math.cos(a) * (DOOR_R + 0.06), Math.sin(a) * (DOOR_R + 0.06), 0);
    bolt.rotation.z = a + Math.PI / 2;
    vDoor.add(bolt);
  }

  // Rim rivets around brass bezel on both faces
  for (const sideZ of [-0.12, 0.12]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      vDoor.add(at(piece(new THREE.SphereGeometry(0.036, 8, 6), brassDarkMat, { outline: false }), Math.cos(a) * (DOOR_R * 0.89), Math.sin(a) * (DOOR_R * 0.89), sideZ));
    }
  }

  // Spoked hand-wheel & combination dial on BOTH faces (so -Z visible face at ~100° open shows full detail!)
  function buildDoorWheel(zPos, dir) {
    const wGroup = new THREE.Group();
    wGroup.position.set(0, 0, zPos);
    const rim = piece(new THREE.TorusGeometry(0.42, 0.042, 10, 28), brassMat, { thin: true });
    wGroup.add(rim);
    for (let i = 0; i < 3; i++) {
      const sp = piece(rbox(0.065, 0.84, 0.06, 0.02), brassMat, { thin: true });
      sp.rotation.z = (i * Math.PI) / 3;
      wGroup.add(sp);
    }
    const dialFace = piece(new THREE.CylinderGeometry(0.24, 0.24, 0.10, 24), shirtMat, { thin: true });
    dialFace.rotation.x = Math.PI / 2;
    dialFace.position.z = dir * 0.02;
    wGroup.add(dialFace);
    const hub = piece(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 18), brassDarkMat, { thin: true });
    hub.rotation.x = Math.PI / 2;
    hub.position.z = dir * 0.06;
    wGroup.add(hub);
    return wGroup;
  }
  vDoor.add(buildDoorWheel(0.16, 1));
  vDoor.add(buildDoorWheel(-0.16, -1));

  // Brass display counter / tray directly in front of the open vault doorway so piles are hero-visible
  group.add(at(piece(rbox(trayW - 0.18, 0.24, trayD - 0.18, 0.05), bodyMat), 0, 0.14, trayZ));
  group.add(at(piece(rbox(trayW + 0.08, 0.12, trayD + 0.08, 0.04), brassMat, { thin: true }), 0, trayH - 0.02, trayZ));
  group.add(at(piece(rbox(trayW - 0.12, 0.05, trayD - 0.12, 0.02), shelfMat, { outline: false }), 0, trayH + 0.04, trayZ));

  // Individual clearly separated brass-rimmed display dishes on the counter (one per resource)
  const pileGroups = Array.from({ length: m }, () => new THREE.Group());
  const zoneSpan = (m - 1) * dishPitch;
  const zoneX = (r) => (m === 1 ? 0 : -zoneSpan / 2 + dishPitch * r);
  const PILE_Y = trayH + 0.065;
  for (let r = 0; r < m; r++) {
    const zx = zoneX(r);
    group.add(at(piece(new THREE.CylinderGeometry(dishR + 0.05, dishR + 0.07, 0.05, 26), brassDarkMat, { thin: true }), zx, PILE_Y, trayZ));
    group.add(at(piece(new THREE.CylinderGeometry(dishR, dishR, 0.055, 26), floorMat, { outline: false }), zx, PILE_Y + 0.008, trayZ));
    pileGroups[r].position.set(zx, PILE_Y + 0.036, trayZ);
    group.add(pileGroups[r]);
  }

  // Front dish item count: proportional to Work, capped at 6 visible per dish
  function displayTrayCount(w) {
    return Math.min(6, Math.max(0, w));
  }

  // Clean, distinct per-count layouts (capped at 6) so items never mash into a blob
  const TRAY_ITEM_SCALE = m === 4 ? 0.94 : 1.06;
  function getTrayLayout(cnt, r) {
    if (cnt <= 0) return [];
    if (r === 0) {
      // Gold bars: classic bullion pyramid (3 base + 2 mid + 1 top)
      const base = [
        [0, 0, 0],
        [-0.20, 0, 0],
        [0.20, 0, 0],
      ];
      if (cnt === 1) return [[0, 0, 0]];
      if (cnt === 2) return [[-0.18, 0, 0], [0.18, 0, 0]];
      if (cnt === 3) return [[-0.24, 0, 0], [0, 0, 0], [0.24, 0, 0]];
      if (cnt === 4) return [[-0.22, 0, 0], [0, 0, 0], [0.22, 0, 0], [0, 0.21, 0]];
      if (cnt === 5) return [[-0.24, 0, 0], [0, 0, 0], [0.24, 0, 0], [-0.12, 0.21, 0], [0.12, 0.21, 0]];
      return [base[1], base[0], base[2], [-0.12, 0.21, 0], [0.12, 0.21, 0], [0, 0.42, 0]];
    }
    // Coins, gems, pearls: spaced cluster on dish + neat 2nd tier for 5-6
    if (cnt === 1) return [[0, 0, 0]];
    if (cnt === 2) return [[-0.17, 0, 0.04], [0.17, 0, -0.04]];
    if (cnt === 3) return [[-0.18, 0, 0.14], [0.18, 0, 0.14], [0, 0, -0.17]];
    if (cnt === 4) return [[-0.17, 0, 0.16], [0.17, 0, 0.16], [-0.17, 0, -0.16], [0.17, 0, -0.16]];
    const topY = r === 1 ? 0.28 : 0.34;
    if (cnt === 5) return [[-0.17, 0, 0.16], [0.17, 0, 0.16], [-0.17, 0, -0.16], [0.17, 0, -0.16], [0, topY, 0]];
    return [[-0.18, 0, 0.16], [0.18, 0, 0.16], [-0.18, 0, -0.16], [0.18, 0, -0.16], [-0.11, topY, 0], [0.11, topY, 0]];
  }

  // Interior shelf stacks (proportional to Work up to 10 per resource: lower tier 0..4, upper tier 5..9)
  const INNER_SCALE = 0.72;
  const INNER_SPOTS = [
    [-0.13, lowerShelfY + 0.036, lowerShelfZ + 0.06],
    [0.13, lowerShelfY + 0.036, lowerShelfZ + 0.06],
    [-0.13, lowerShelfY + 0.036, lowerShelfZ - 0.14],
    [0.13, lowerShelfY + 0.036, lowerShelfZ - 0.14],
    [0, lowerShelfY + 0.22, lowerShelfZ - 0.04],
    [-0.13, upperShelfY + 0.036, upperShelfZ + 0.08],
    [0.13, upperShelfY + 0.036, upperShelfZ + 0.08],
    [-0.13, upperShelfY + 0.036, upperShelfZ - 0.14],
    [0.13, upperShelfY + 0.036, upperShelfZ - 0.14],
    [0, upperShelfY + 0.22, upperShelfZ - 0.03],
  ];

  const currentCounts = new Array(m).fill(0);

  function setWork(workArr) {
    for (let r = 0; r < m; r++) {
      const pg = pileGroups[r];
      while (pg.children.length) pg.remove(pg.children[0]);
      const ig = innerPileGroups[r];
      while (ig.children.length) ig.remove(ig.children[0]);

      const w = Math.max(0, workArr[r] || 0);
      currentCounts[r] = w;

      // Front dish piles (capped at 6)
      const cnt = displayTrayCount(w);
      const layout = getTrayLayout(cnt, r);
      for (let i = 0; i < layout.length; i++) {
        const it = makeItem(r, TRAY_ITEM_SCALE);
        const [ox, oy, oz] = layout[i];
        it.position.set(ox, oy, oz);
        if (r > 0) it.rotation.y = ((i * 1.1 + r * 0.7) % 1.2) - 0.6;
        pg.add(it);
      }

      // Interior vault shelf stacks (up to 10 proportional to Work)
      const innerCnt = Math.min(INNER_SPOTS.length, w);
      for (let i = 0; i < innerCnt; i++) {
        const it = makeItem(r, INNER_SCALE);
        const [ix, iy, iz] = INNER_SPOTS[i];
        it.position.set(ix, iy, iz);
        ig.add(it);
      }
    }
  }

  function bouncePile(r, duration = 0.35) {
    const pg = pileGroups[r];
    if (!pg) return null;
    gsap.killTweensOf(pg.scale);
    return gsap.fromTo(pg.scale, { x: 1.16, y: 0.84, z: 1.16 }, { x: 1, y: 1, z: 1, duration, ease: "elastic.out(1.2, 0.45)" });
  }

  function getPileWorldPos(r, out = new THREE.Vector3()) {
    const pg = pileGroups[Math.min(m - 1, Math.max(0, r))];
    pg.updateWorldMatrix(true, false);
    return pg.getWorldPosition(out).add(new THREE.Vector3(0, 0.28, 0));
  }

  const anchorTop = new THREE.Object3D();
  anchorTop.position.set(0, roofY + 1.2, 0);
  group.add(anchorTop);

  // Vault tag sits cleanly in front of the brass display counter
  const anchorTag = new THREE.Object3D();
  anchorTag.position.set(0, 0.0, trayZ + trayD / 2 + 0.56);
  group.add(anchorTag);

  // Clerk resting spot clearly visible in front-right of the vault tray
  const clerkHome = new THREE.Object3D();
  clerkHome.position.set(Math.min(1.85, trayW / 2 + 0.12), 0, trayZ + trayD / 2 + 0.46);
  group.add(clerkHome);

  function getClerkHomePos(out = new THREE.Vector3()) {
    group.updateWorldMatrix(true, false);
    return clerkHome.getWorldPosition(out);
  }

  function update(time, dt, reducedMotion) {
    if (reducedMotion) return;
    for (let r = 0; r < m; r++) {
      for (const it of pileGroups[r].children) {
        if (it?.userData.spin) it.userData.spin.rotation.y += dt * 0.8;
      }
      for (const it of innerPileGroups[r].children) {
        if (it?.userData.spin) it.userData.spin.rotation.y += dt * 0.8;
      }
    }
  }

  return {
    group,
    roofY,
    trayW,
    trayZ,
    anchorTop,
    anchorTag,
    setWork,
    bouncePile,
    getPileWorldPos,
    getClerkHomePos,
    update,
    dispose() {
      for (let r = 0; r < m; r++) {
        while (pileGroups[r].children.length) pileGroups[r].remove(pileGroups[r].children[0]);
        while (innerPileGroups[r].children.length) innerPileGroups[r].remove(innerPileGroups[r].children[0]);
      }
    },
  };
}

/**
 * Builds the raised painted stone terrace for the back row (n >= 3),
 * with little painted stairs and a brass rail along the front edge.
 */
export function buildTerrace({ w, d, h, stairXs = [2.65] }) {
  const group = new THREE.Group();
  const plinthMat = paintCached(PALETTE.plinth);
  const floorMat = paintCached(PALETTE.floor);
  const brassMat = paintCached(PALETTE.brass);
  const brassDarkMat = paintCached(PALETTE.brassDark);

  // Terrace body and floor top
  group.add(at(piece(rbox(w + 0.24, h, d + 0.24, 0.16), plinthMat), 0, h / 2, 0));
  group.add(at(piece(rbox(w, 0.07, d, 0.04), floorMat, { thin: true }), 0, h + 0.015, 0));

  // Ruled tile lines on terrace floor
  const lines = new THREE.Group();
  const lineMat = new THREE.MeshBasicMaterial({ color: col(PALETTE.outline), transparent: true, opacity: 0.14 });
  const stepX = 1.5;
  const stepZ = 1.5;
  const nx = Math.floor((w - 0.5) / (2 * stepX));
  const nz = Math.floor((d - 0.5) / (2 * stepZ));
  for (let i = -nx; i <= nx; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.005, d - 0.3), lineMat);
    b.position.set(i * stepX, h + 0.053, 0);
    lines.add(b);
  }
  for (let j = -nz; j <= nz; j++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.005, 0.025), lineMat);
    b.position.set(0, h + 0.053, j * stepZ);
    lines.add(b);
  }
  group.add(lines);

  // Little painted stone stairs with brass side rails
  const stairW = 1.28;
  const stairD = 1.25;
  const stepsCount = Math.max(3, Math.round(h / 0.48));
  const frontZ = d / 2;

  for (const sx of stairXs) {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, frontZ);
    group.add(sg);

    for (let s = 0; s < stepsCount; s++) {
      const frac = (s + 1) / stepsCount;
      const sh = h * frac;
      const sd = stairD * (1 - s / stepsCount);
      const sz = sd / 2;
      sg.add(at(piece(rbox(stairW, sh, sd, 0.03), plinthMat, { thin: true }), 0, sh / 2, sz));
      sg.add(at(piece(rbox(stairW - 0.06, 0.04, sd - 0.04, 0.02), floorMat, { outline: false }), 0, sh + 0.015, sz));
    }

    // Sloped brass handrails flanking the stair
    const railSlopeLen = Math.hypot(stairD, h);
    const railAngle = Math.atan2(h, stairD);
    for (const side of [-1, 1]) {
      const rx = side * (stairW / 2 + 0.04);
      sg.add(at(piece(new THREE.CylinderGeometry(0.035, 0.04, 0.5, 10), brassDarkMat, { thin: true }), rx, 0.25, stairD + 0.02));
      sg.add(at(piece(new THREE.CylinderGeometry(0.035, 0.04, 0.5, 10), brassDarkMat, { thin: true }), rx, h + 0.25, 0.02));
      const bar = piece(new THREE.CylinderGeometry(0.032, 0.032, railSlopeLen, 10), brassMat, { thin: true });
      bar.position.set(rx, h / 2 + 0.48, stairD / 2);
      bar.rotation.x = Math.PI / 2 - railAngle;
      sg.add(bar);
    }
  }

  // Brass railing segments along terrace front edge (with openings for stairs)
  const sortedStairs = stairXs.slice().sort((a, b) => a - b);
  const railZ = frontZ - 0.08;
  const railH = 0.46;
  const leftEdge = -w / 2 + 0.35;
  const rightEdge = w / 2 - 0.35;
  const segments = [];
  let cursor = leftEdge;
  for (const sx of sortedStairs) {
    const gapStart = sx - stairW / 2 - 0.08;
    const gapEnd = sx + stairW / 2 + 0.08;
    if (gapStart - cursor > 0.35) segments.push([cursor, gapStart]);
    cursor = Math.max(cursor, gapEnd);
  }
  if (rightEdge - cursor > 0.35) segments.push([cursor, rightEdge]);

  for (const [x0, x1] of segments) {
    const segLen = x1 - x0;
    const midX = (x0 + x1) / 2;
    const postCount = Math.max(2, Math.round(segLen / 1.9) + 1);
    for (let p = 0; p < postCount; p++) {
      const px = x0 + (segLen * p) / (postCount - 1);
      group.add(at(piece(new THREE.CylinderGeometry(0.038, 0.048, railH, 10), brassDarkMat, { thin: true }), px, h + railH / 2 + 0.02, railZ));
      group.add(at(piece(new THREE.SphereGeometry(0.052, 10, 8), brassMat, { thin: true }), px, h + railH + 0.04, railZ));
    }
    const topBar = piece(new THREE.CylinderGeometry(0.034, 0.034, segLen, 10), brassMat, { thin: true });
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(midX, h + railH + 0.02, railZ);
    group.add(topBar);
  }

  return { group };
}

/**
 * Builds the bank clerk (navy coat, top hat, red ledger) with walk cycle, hop, and head-shake.
 */
export function buildClerk() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const shadow = blob(0.9, 0.9, 0.72);
  shadow.position.y = 0.012;
  group.add(shadow);

  const coatMat = paintCached(PALETTE.coat);
  const shirtMat = paintCached(PALETTE.shirt);
  const skinMat = paintCached(PALETTE.skin);
  const hatMat = paintCached(PALETTE.hat);
  const ledgerMat = paintCached(PALETTE.ledger);
  const umberMat = paintCached(PALETTE.outline);

  body.add(at(piece(new THREE.CapsuleGeometry(0.2, 0.42, 6, 14), coatMat), 0, 0.52, 0));
  body.add(at(piece(rbox(0.16, 0.3, 0.08, 0.03), shirtMat, { thin: true }), 0, 0.68, 0.18));

  const head = new THREE.Group();
  head.position.y = 1.08;
  body.add(head);
  head.add(piece(new THREE.SphereGeometry(0.19, 18, 12), skinMat));
  head.add(at(piece(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 20), hatMat, { thin: true }), 0, 0.13, 0));
  head.add(at(piece(new THREE.CylinderGeometry(0.16, 0.17, 0.2, 20), hatMat, { thin: true }), 0, 0.24, 0));
  head.add(at(piece(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), ledgerMat, { outline: false }), 0, 0.17, 0));
  for (const ex of [-0.065, 0.065]) {
    head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), umberMat), ex, 0.02, 0.175));
  }

  body.add(at(piece(rbox(0.3, 0.22, 0.05, 0.02), ledgerMat, { thin: true }), 0.12, 0.6, 0.24));

  const feet = [];
  for (const fx of [-0.09, 0.09]) {
    const f = at(piece(new THREE.CapsuleGeometry(0.06, 0.16, 4, 8), umberMat, { thin: true }), fx, 0.12, 0);
    group.add(f);
    feet.push(f);
  }

  let walking = false;
  let walkTime = 0;

  function setWalking(active) {
    walking = active;
    if (!active) {
      feet[0].position.z = 0;
      feet[1].position.z = 0;
      feet[0].position.y = 0.12;
      feet[1].position.y = 0.12;
      body.rotation.z = 0;
      body.position.y = 0;
    }
  }

  function update(time, dt, reducedMotion) {
    if (reducedMotion) return;
    if (walking) {
      walkTime += dt * 12;
      const s = Math.sin(walkTime);
      feet[0].position.z = s * 0.12;
      feet[1].position.z = -s * 0.12;
      feet[0].position.y = 0.12 + Math.max(0, s) * 0.08;
      feet[1].position.y = 0.12 + Math.max(0, -s) * 0.08;
      body.position.y = Math.abs(s) * 0.09;
      body.rotation.z = s * 0.06;
    } else if (!gsap.isTweening(body.position)) {
      body.position.y = Math.abs(Math.sin(time * 2.2)) * 0.015;
    }
  }

  function hop(repeats = 1, dur = 0.18, { kill = true } = {}) {
    if (kill) gsap.killTweensOf(body.position);
    return gsap.fromTo(
      body.position,
      { y: 0 },
      { y: 0.25, duration: dur, yoyo: true, repeat: repeats * 2 - 1, ease: "power2.out", immediateRender: false, onComplete: () => (body.position.y = 0) }
    );
  }

  function headShake(dur = 0.11, { kill = true } = {}) {
    if (kill) gsap.killTweensOf(head.rotation);
    return gsap.fromTo(
      head.rotation,
      { y: 0 },
      { y: 0.45, duration: dur, yoyo: true, repeat: 5, ease: "sine.inOut", immediateRender: false, onComplete: () => (head.rotation.y = 0) }
    );
  }

  function resetImmediate() {
    gsap.killTweensOf([group.position, group.rotation, body.position, body.rotation, head.rotation]);
    setWalking(false);
    head.rotation.y = 0;
  }

  return { group, body, head, setWalking, update, hop, headShake, resetImmediate };
}

/**
 * Builds the large floating plinth slab with ruled floor tiles.
 */
export function buildPlinth(w, d) {
  const group = new THREE.Group();
  const plinthMat = paintCached(PALETTE.plinth);
  const floorMat = paintCached(PALETTE.floor);

  group.add(at(piece(rbox(w + 0.3, 0.62, d + 0.3, 0.24), plinthMat), 0, -0.32, 0));
  group.add(at(piece(rbox(w, 0.06, d, 0.04), floorMat, { thin: true }), 0, 0.0, 0));

  // Ruled floor tile lines
  const lines = new THREE.Group();
  const lineMat = new THREE.MeshBasicMaterial({ color: col(PALETTE.outline), transparent: true, opacity: 0.14 });
  const stepX = 1.5;
  const stepZ = 1.5;
  const nx = Math.floor((w - 0.6) / (2 * stepX));
  const nz = Math.floor((d - 0.6) / (2 * stepZ));
  for (let i = -nx; i <= nx; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.005, d - 0.3), lineMat);
    b.position.set(i * stepX, 0.034, 0);
    lines.add(b);
  }
  for (let j = -nz; j <= nz; j++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.005, 0.025), lineMat);
    b.position.set(0, 0.034, j * stepZ);
    lines.add(b);
  }
  group.add(lines);

  const dropShadow = blob(w * 1.18, d * 1.22, 0.42);
  dropShadow.position.set(0.3, -1.65, 0.3);
  group.add(dropShadow);

  return { group };
}

/**
 * Builds a painted potted plant with swaying foliage.
 */
export function buildPlant(scale = 1, phase = 0) {
  const group = new THREE.Group();
  const potMat = paintCached(PALETTE.pot);
  const rimMat = paintCached(PALETTE.lockerBody);
  const leaf1 = paintCached(PALETTE.leaf);
  const leaf2 = paintCached(PALETTE.leaf2);

  const shadow = blob(1.05, 1.05, 0.65);
  shadow.position.y = 0.015;
  group.add(shadow);

  group.add(at(piece(new THREE.CylinderGeometry(0.32, 0.24, 0.5, 16), potMat), 0, 0.25, 0));
  group.add(at(piece(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 16), rimMat, { thin: true }), 0, 0.5, 0));

  const foliage = new THREE.Group();
  foliage.position.y = 0.5;
  group.add(foliage);
  for (const [x, y, z, r, m] of [
    [0, 0.55, 0, 0.42, leaf1],
    [0.22, 0.85, 0.08, 0.3, leaf2],
    [-0.2, 0.95, -0.05, 0.28, leaf1],
    [0.02, 1.15, 0.05, 0.24, leaf2],
  ]) {
    foliage.add(at(piece(new THREE.IcosahedronGeometry(r, 1), m), x, y, z));
  }

  group.scale.setScalar(scale);

  return {
    group,
    update(time, reducedMotion) {
      if (reducedMotion) return;
      foliage.rotation.z = Math.sin(time * 1.3 + phase) * 0.04;
      foliage.rotation.x = Math.sin(time * 0.9 + 1 + phase) * 0.03;
    },
  };
}

/**
 * Builds a small painted bank lamp post.
 */
export function buildLampPost() {
  const group = new THREE.Group();
  const umberMat = paintCached(PALETTE.outline);
  const brassMat = paintCached(PALETTE.brass);
  const lampMat = paintCached(PALETTE.paper);

  const shadow = blob(0.65, 0.65, 0.6);
  shadow.position.y = 0.015;
  group.add(shadow);

  group.add(at(piece(new THREE.CylinderGeometry(0.14, 0.2, 0.22, 14), umberMat, { thin: true }), 0, 0.11, 0));
  group.add(at(piece(new THREE.CylinderGeometry(0.055, 0.075, 1.65, 12), umberMat, { thin: true }), 0, 1.0, 0));
  group.add(at(piece(new THREE.CylinderGeometry(0.16, 0.1, 0.12, 14), brassMat, { thin: true }), 0, 1.85, 0));
  group.add(at(piece(new THREE.SphereGeometry(0.22, 16, 12), lampMat), 0, 2.08, 0));
  group.add(at(piece(new THREE.ConeGeometry(0.2, 0.14, 14), brassMat, { thin: true }), 0, 2.3, 0));

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color: col(PALETTE.paper), transparent: true, depthWrite: false, opacity: 0.45 })
  );
  glow.scale.set(1.2, 1.2, 1);
  glow.position.y = 2.08;
  group.add(glow);

  return { group };
}
