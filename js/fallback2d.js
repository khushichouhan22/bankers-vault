import { RESOURCES, RESOURCE_ICON, STATUS_COLOR } from "./theme.js";

/**
 * 2D DOM implementation of the Section 5 Scene API.
 * Used when WebGL is unavailable or when ?2d is requested.
 */
export async function createFallback2DScene({ canvas, tagLayer, reducedMotion = false }) {
  if (canvas) canvas.style.display = "none";
  if (tagLayer) tagLayer.innerHTML = "";

  const stage = document.createElement("div");
  stage.className = "stage-2d";
  stage.setAttribute("aria-label", "Banker's Vault 2D bank diagram");
  const inner = document.createElement("div");
  inner.className = "stage-2d-inner";
  stage.appendChild(inner);

  // Mount right after #tags so z-index sits between #bg (0) and #app (3).
  if (tagLayer && tagLayer.parentNode) {
    tagLayer.parentNode.insertBefore(stage, tagLayer.nextSibling);
  } else {
    document.body.appendChild(stage);
  }

  let model = null;
  let trace = null;
  let currentK = 0;
  let speed = 1;
  let insets = { top: 88, right: 432, bottom: 88, left: 20 };

  let activeAnim = null;

  function applyInsets() {
    stage.style.padding = `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px`;
  }
  applyInsets();

  function clearActiveAnim() {
    if (!activeAnim) return;
    for (const id of activeAnim.timers) clearTimeout(id);
    activeAnim.timers.length = 0;
  }

  function snapshotState(k) {
    const nSteps = trace.steps.length;
    const clamped = Math.max(0, Math.min(k, nSteps));
    const work = clamped === 0 ? model.avail : trace.steps[clamped - 1].workAfter;
    const finish = clamped === 0 ? new Array(model.n).fill(false) : trace.steps[clamped - 1].finish;
    const seq = clamped === 0 ? [] : trace.steps[clamped - 1].sequenceSoFar;
    return { k: clamped, work, finish, seq, nSteps };
  }

  function formatShortList(shortArr) {
    return shortArr
      .map((s) => {
        const res = RESOURCES[s.resource];
        const unit = s.short === 1 ? res.one : res.many;
        return `${s.short} ${unit}`;
      })
      .join(", ");
  }

  /**
   * Renders the vault and locker cards for snapshot `k`, with optional transient
   * step highlight (`phase`: "checking" | "fits" | "blocked") for `steps[k]`.
   */
  function render(k, transient = null) {
    if (!model || !trace) return;
    const { work, finish, seq, nSteps } = snapshotState(k);
    const atEnd = k === nSteps;
    const activeStep = !atEnd ? trace.steps[k] : null;
    const activePid = activeStep ? activeStep.pid : -1;

    // Vault card
    const vaultClass = atEnd
      ? (trace.safe ? "paper paper--cream vault-2d is-safe" : "paper vault-2d is-unsafe")
      : "paper paper--cream vault-2d";
    const vaultStatus = atEnd
      ? (trace.safe ? "Safe · All returned" : "Unsafe · Bank stuck")
      : (k === 0 && !transient ? "Available" : "Work");

    const vaultItemsHtml = Array.from({ length: model.m }, (_, j) => {
      const res = RESOURCES[j];
      return `
        <div class="vault-2d-item form-box">
          ${RESOURCE_ICON[res.key]}
          <div>
            <div class="vault-2d-num num">${work[j]}</div>
            <div class="vault-2d-name">${res.name}</div>
          </div>
        </div>
      `;
    }).join("");

    // Locker cards
    const stuckMap = new Map();
    if (atEnd && !trace.safe) {
      for (const entry of trace.stuck) stuckMap.set(entry.pid, entry.short);
    }

    const lockersHtml = Array.from({ length: model.n }, (_, pid) => {
      const isDone = finish[pid];
      const orderNum = isDone ? seq.indexOf(pid) + 1 : 0;
      const isCurrent = transient !== null && pid === activePid;
      const stuckShort = stuckMap.get(pid) || null;

      let cardClass = "paper locker-2d";
      let lampColor = STATUS_COLOR.idle;
      let statusWord = "Waiting";
      let shortResources = new Set();
      let noteHtml = "";

      if (isDone) {
        cardClass += " is-done";
        lampColor = STATUS_COLOR.done;
        statusWord = `Done #<span class="num">${orderNum}</span>`;
      } else if (stuckShort) {
        cardClass += " is-blocked";
        lampColor = STATUS_COLOR.blocked;
        statusWord = "Stuck";
        for (const s of stuckShort) shortResources.add(s.resource);
        noteHtml = `<div class="locker-2d-note">Short: ${formatShortList(stuckShort)}</div>`;
      } else if (isCurrent) {
        const phase = transient?.phase || "checking";
        if (phase === "fits") {
          cardClass += " is-fits";
          lampColor = STATUS_COLOR.fits;
          statusWord = "Fits ✓";
        } else if (phase === "blocked") {
          cardClass += " is-blocked";
          lampColor = STATUS_COLOR.blocked;
          statusWord = "Short";
          const bad = activeStep.perResource.filter((r) => !r.ok);
          for (const r of bad) shortResources.add(r.resource);
          const shortArr = bad.map((r) => ({ resource: r.resource, short: r.need - r.work }));
          noteHtml = `<div class="locker-2d-note">Short: ${formatShortList(shortArr)}</div>`;
        } else {
          cardClass += " is-checking";
          lampColor = STATUS_COLOR.checking;
          statusWord = "Checking";
        }
      }

      let bodyHtml = "";
      if (isDone) {
        bodyHtml = `
          <div class="locker-2d-body">
            <div class="locker-2d-dial num">#${orderNum}</div>
            <div class="locker-2d-done-txt">Paid back · Empty</div>
          </div>
        `;
      } else {
        const shelvesHtml = Array.from({ length: model.m }, (_, j) => {
          const res = RESOURCES[j];
          const hasCount = model.alloc[pid][j];
          const needCount = trace.need[pid][j];
          const isShort = shortResources.has(j);
          let slots = "";
          for (let s = 0; s < hasCount; s++) {
            slots += `<span class="slot has" style="--c:${res.color}" title="${res.name}: holds ${hasCount}"></span>`;
          }
          for (let s = 0; s < needCount; s++) {
            slots += `<span class="slot need${isShort ? " short" : ""}" style="--c:${res.color}" title="${res.name}: needs ${needCount}"></span>`;
          }
          if (!slots) {
            slots = `<span class="locker-2d-empty">none</span>`;
          }
          return `
            <div class="locker-2d-shelf">
              ${RESOURCE_ICON[res.key]}
              <div class="locker-2d-slots">${slots}</div>
            </div>
          `;
        }).join("");
        bodyHtml = `<div class="locker-2d-body">${shelvesHtml}</div>${noteHtml}`;
      }

      return `
        <article class="${cardClass}" data-pid="${pid}">
          <div class="locker-2d-cap">
            <span class="locker-2d-plaque num">P${pid}</span>
            <span class="locker-2d-status">
              <span class="locker-2d-lamp" style="background:${lampColor}"></span>
              <span>${statusWord}</span>
            </span>
          </div>
          ${bodyHtml}
        </article>
      `;
    }).join("");

    inner.innerHTML = `
      <section class="${vaultClass}" aria-label="Bank Vault">
        <div class="vault-2d-head">
          <div class="vault-2d-title">Bank Vault</div>
          <span class="vault-2d-pill">${vaultStatus}</span>
        </div>
        <div class="vault-2d-res">${vaultItemsHtml}</div>
      </section>
      <section class="lockers-2d" data-n="${model.n}" aria-label="Process Lockers">
        ${lockersHtml}
      </section>
    `;
  }

  return {
    setModel(newModel, newTrace) {
      this.cancel();
      model = newModel;
      trace = newTrace;
      currentK = 0;
      render(0, null);
    },

    showSnapshot(k) {
      this.cancel();
      if (!trace) return;
      currentK = Math.max(0, Math.min(k, trace.steps.length));
      render(currentK, null);
    },

    playStep(k) {
      this.cancel();
      if (!trace || k < 0 || k >= trace.steps.length) {
        return Promise.resolve();
      }
      currentK = k;
      const step = trace.steps[k];
      const baseMs = reducedMotion ? 180 : 2880;
      const totalMs = Math.max(120, Math.round(baseMs / speed));
      const beatMs = Math.round(totalMs * 0.45);

      return new Promise((resolve) => {
        const anim = {
          targetK: k + 1,
          timers: [],
          resolve,
          done: false,
        };
        activeAnim = anim;

        // Beat 1: highlight locker as Checking
        render(k, { phase: "checking" });

        // Beat 2: reveal Fits or Short
        anim.timers.push(setTimeout(() => {
          if (anim.done) return;
          render(k, { phase: step.fits ? "fits" : "blocked" });
        }, beatMs));

        // Beat 3: settle at snapshot k + 1
        anim.timers.push(setTimeout(() => {
          if (anim.done) return;
          anim.done = true;
          clearActiveAnim();
          activeAnim = null;
          currentK = k + 1;
          render(currentK, null);
          resolve();
        }, totalMs));
      });
    },

    setSpeed(mult) {
      speed = Number(mult) || 1;
    },

    setFollow() {},

    setInsets(nextInsets) {
      insets = {
        top: Math.max(0, Number(nextInsets?.top) || 0),
        right: Math.max(0, Number(nextInsets?.right) || 0),
        bottom: Math.max(0, Number(nextInsets?.bottom) || 0),
        left: Math.max(0, Number(nextInsets?.left) || 0),
      };
      applyInsets();
    },

    cancel() {
      if (!activeAnim) return;
      const anim = activeAnim;
      activeAnim = null;
      if (anim.done) return;
      anim.done = true;
      clearActiveAnim();
      currentK = anim.targetK;
      render(currentK, null);
      anim.resolve();
    },

    dispose() {
      this.cancel();
      stage.remove();
      if (canvas) canvas.style.display = "block";
    },
  };
}
