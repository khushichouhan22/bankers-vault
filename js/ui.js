import { RESOURCES, RESOURCE_ICON, STATUS_COLOR } from "./theme.js";
import {
  renderInputsSheet,
  renderTraceSheet,
  renderRequestSheet,
  renderGuideSheet,
} from "./ui-sheets.js";

const SPEEDS = [0.5, 1, 2, 4];

function shortSummary(shortList) {
  return shortList
    .map((s) => {
      const res = RESOURCES[s.resource];
      const unit = s.short === 1 ? res.one : res.many;
      return `<span class="num">${s.short}</span> ${unit}`;
    })
    .join(", ");
}

function renderFinishChips(n, finish, activePid = -1, stuckSet = null) {
  return Array.from({ length: n }, (_, pid) => {
    const done = finish[pid];
    const stuck = stuckSet?.has(pid);
    const active = !done && pid === activePid;
    const cls = done ? "pchip done" : stuck ? "pchip blocked" : active ? "pchip active" : "pchip";
    return `<span class="${cls} num">P${pid}${done ? " ✓" : ""}</span>`;
  }).join("");
}

function getFocusables(container) {
  const sel =
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll(sel)).filter(
    (el) => !el.hidden && el.getClientRects().length > 0
  );
}

const SHEET_LABELS = {
  inputs: "Inputs",
  trace: "Trace Table",
  request: "Test a Request",
  guide: "Concept Guide",
};

export function createUI(root, handlers) {
  root.innerHTML = `
    <header class="brand">
      <h1>Vault</h1>
      <p><b>Banker's Algorithm</b> · Deadlock Avoidance Simulator <span class="brand-badge">OS Visual Lab · G<span class="num">6</span></span></p>
    </header>

    <aside class="paper paper--cream run-card" id="runCard" aria-label="Safety simulation controls">
      <div class="guilloche-band run-guilloche" aria-hidden="true"></div>
      <div id="runBody" aria-live="polite"></div>
      <div class="controls" id="runControls">
        <button type="button" class="btn primary stamp-btn" id="btnCheck">Check Safe State</button>
        <div class="transport">
          <button type="button" class="btn secondary" id="btnPrev">Previous</button>
          <button type="button" class="btn secondary" id="btnPlayPause">Play</button>
          <button type="button" class="btn secondary" id="btnNext">Next</button>
          <button type="button" class="btn secondary" id="btnRestart">Restart</button>
        </div>
        <div class="speed-row">
          <span class="form-label">Speed</span>
          <div class="speed-group" role="group" aria-label="Playback speed">
            ${SPEEDS.map(
              (s) =>
                `<button type="button" class="speed-btn num" data-speed="${s}" aria-pressed="${s === 1}">${s}×</button>`
            ).join("")}
          </div>
        </div>
        <div class="follow-row" id="followRow">
          <label class="follow-label" for="btnFollow">Zoom in on each step</label>
          <button type="button" class="follow-toggle" id="btnFollow" role="checkbox" aria-checked="true">
            <span class="follow-thumb" aria-hidden="true">✓</span>
          </button>
        </div>
      </div>
    </aside>

    <div class="paper paper--cream legend" id="legend" aria-label="Legend"></div>

    <div class="dock-wrap">
      <nav class="dock" id="dock" aria-label="Simulator views">
        <button type="button" class="dock-tab" data-sheet="simulator" aria-pressed="true">Simulator</button>
        <button type="button" class="dock-tab" data-sheet="inputs" aria-pressed="false">Inputs</button>
        <button type="button" class="dock-tab" data-sheet="trace" aria-pressed="false">Trace</button>
        <button type="button" class="dock-tab" data-sheet="request" aria-pressed="false">Request</button>
        <button type="button" class="dock-tab" data-sheet="guide" aria-pressed="false">Guide</button>
      </nav>
    </div>

    <button type="button" class="paper paper--cream pdf-fab" id="btnProjectPdf" title="Download complete project report as PDF" aria-label="Download full project PDF">
      <svg class="pdf-fab-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12"/>
        <path d="m7 10 5 5 5-5"/>
        <path d="M5 20h14"/>
      </svg>
      <span>Project PDF</span>
    </button>

    <div class="veil" id="sheetVeil" hidden></div>
    <section class="doc-modal" id="sheetWrap" role="dialog" aria-modal="true" aria-label="Dialog" tabindex="-1" hidden></section>
    <div id="verdictWrap"></div>
  `;

  const runCard = root.querySelector("#runCard");
  const runBody = root.querySelector("#runBody");
  const btnCheck = root.querySelector("#btnCheck");
  const btnPrev = root.querySelector("#btnPrev");
  const btnPlayPause = root.querySelector("#btnPlayPause");
  const btnNext = root.querySelector("#btnNext");
  const btnRestart = root.querySelector("#btnRestart");
  const followRow = root.querySelector("#followRow");
  const btnFollow = root.querySelector("#btnFollow");
  const legendEl = root.querySelector("#legend");
  const dockEl = root.querySelector("#dock");
  const btnProjectPdf = root.querySelector("#btnProjectPdf");
  const sheetVeil = root.querySelector("#sheetVeil");
  const sheetWrap = root.querySelector("#sheetWrap");
  const verdictWrap = root.querySelector("#verdictWrap");

  // Wire stable controls
  btnCheck.addEventListener("click", handlers.onCheckSafeState);
  btnPrev.addEventListener("click", handlers.onPrev);
  btnPlayPause.addEventListener("click", handlers.onPlayPause);
  btnNext.addEventListener("click", handlers.onNext);
  btnRestart.addEventListener("click", handlers.onRestart);
  btnFollow.addEventListener("click", handlers.onToggleFollow);
  btnProjectPdf.addEventListener("click", () => handlers.onDownloadPdf?.(btnProjectPdf));

  root.querySelectorAll(".speed-btn[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onSpeed(Number(btn.dataset.speed)));
  });

  dockEl.querySelectorAll("[data-sheet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.sheet;
      handlers.onSelectSheet(target === "simulator" ? null : target);
    });
  });

  sheetVeil.addEventListener("click", () => handlers.onCloseSheet?.());

  // Trap Tab inside the open sheet dialog
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || sheetWrap.hidden) return;
    const focusables = getFocusables(sheetWrap);
    if (!focusables.length) {
      e.preventDefault();
      sheetWrap.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !sheetWrap.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !sheetWrap.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  });

  function renderRunCard({ model, trace, k, isAnimating = false, holdingCard = false, stepPhase = "verdict", playing, speed, follow = true, is2D = false, sampleName }) {
    const nSteps = trace.steps.length;
    const resList = RESOURCES.slice(0, model.m);

    if (!isAnimating && k === 0) {
      // Initial Ready card (settled at snapshot 0)
      const availHtml = resList
        .map(
          (r, j) => `
          <div class="wchip">
            ${RESOURCE_ICON[r.key]}
            <span class="n num">${model.avail[j]}</span>
          </div>`
        )
        .join("");

      runBody.innerHTML = `
        <div class="eyebrow form-label">
          <span>${sampleName || "Custom state"} · <span class="num">${model.n}</span> processes</span>
          <span class="dot-ring"><span class="lamp-dot" style="background:${STATUS_COLOR.idle}"></span></span>
        </div>
        <h2 class="state-title">Ready</h2>
        <p class="explain">
          Each locker holds some valuables and still needs a few more. Press <b>Check Safe State</b> to watch the bank test whether every process can finish.
        </p>
        <div class="work-box form-box">
          <div class="work-label">Vault has<small>Available to lend</small></div>
          <div class="work-vals">${availHtml}</div>
        </div>
        <div class="finish-box">
          <div class="finish-head"><span class="form-label">Finish vector</span><span class="num">0 of ${model.n} done</span></div>
          <div class="finish-chips">${renderFinishChips(model.n, new Array(model.n).fill(false))}</div>
        </div>
      `;
    } else if (isAnimating || k < nSteps || holdingCard) {
      const stepIdx = isAnimating ? k : k - 1;
      const step = trace.steps[stepIdx];
      const checking = isAnimating && stepPhase === "checking";
      const nextStep = !isAnimating && k < nSteps ? trace.steps[k] : null;
      const lamp = checking
        ? STATUS_COLOR.checking
        : step.fits
        ? STATUS_COLOR.done
        : STATUS_COLOR.blocked;

      const titleHtml = checking
        ? `Checking P<span class="num">${step.pid}</span>`
        : step.fits
        ? `P<span class="num">${step.pid}</span> fits`
        : `P<span class="num">${step.pid}</span> has to wait`;

      let explainHtml = "";
      if (checking) {
        explainHtml = `Comparing what P<span class="num">${step.pid}</span> still needs (<span class="num">${step.needRow.join(" · ")}</span>) against what is in the vault.`;
      } else if (step.fits) {
        explainHtml = `Everything P<span class="num">${step.pid}</span> needs is in the vault. It finishes and returns <span class="num">${step.allocRow.join(" · ")}</span> back to the bank.`;
      } else {
        const shortItems = step.perResource
          .filter((r) => !r.ok)
          .map((r) => ({ resource: r.resource, short: r.need - r.work }));
        explainHtml = `The vault is short of <b>${shortSummary(shortItems)}</b>, so P<span class="num">${step.pid}</span> must wait and keeps what it holds.`;
      }

      const chipsHtml = step.perResource
        .map((r) => {
          const res = RESOURCES[r.resource];
          const ico = RESOURCE_ICON[res.key].replace('class="ico"', 'class="ico" style="width:15px;height:15px"');
          if (checking) {
            return `<span class="vd">${ico} <span class="num">${r.need} vs ${r.work}</span></span>`;
          }
          return `<span class="vd ${r.ok ? "ok" : "no"}">${ico} <span class="num">${r.need} ${r.ok ? "≤" : ">"} ${r.work}</span> ${r.ok ? "✓" : "✗"}</span>`;
        })
        .join("");

      const workValsHtml = resList
        .map((r, j) => {
          const wb = step.workBefore[j];
          const wa = step.workAfter[j];
          const grew = wa > wb;
          if (checking) {
            return `<div class="wchip">${RESOURCE_ICON[r.key]}<span class="n num">${wb}</span></div>`;
          }
          return `
            <div class="wchip">
              ${RESOURCE_ICON[r.key]}
              <span class="w-arrow">
                <span class="w-before">${wb}</span>
                <span class="muted">→</span>
                <span class="w-after${grew ? " grew" : ""}">${wa}</span>
              </span>
            </div>
          `;
        })
        .join("");

      const finishShown = checking
        ? (stepIdx === 0 ? new Array(model.n).fill(false) : trace.steps[stepIdx - 1].finish)
        : step.finish;
      const doneCount = finishShown.filter(Boolean).length;
      const activePid = isAnimating ? step.pid : -1;
      const nextHtml = nextStep
        ? `<div class="next-step muted">Next: <span class="num">P${nextStep.pid}</span></div>`
        : "";

      runBody.innerHTML = `
        <div class="eyebrow form-label">
          <span>Step <span class="num">${stepIdx + 1}</span> of <span class="num">${nSteps}</span> · Pass <span class="num">${step.pass}</span></span>
          <span class="dot-ring"><span class="lamp-dot" style="background:${lamp}"></span></span>
        </div>
        <h2 class="state-title">${titleHtml}</h2>
        <p class="explain">${explainHtml}</p>
        <div class="step-chips">${chipsHtml}</div>
        <div class="work-box form-box">
          <div class="work-label">${checking ? "Work" : "Work before → after"}<small>${checking ? "Vault balance now" : "Vault after step"}</small></div>
          <div class="work-vals">${workValsHtml}</div>
        </div>
        <div class="finish-box">
          <div class="finish-head"><span class="form-label">Finish vector</span><span class="num">${doneCount} of ${model.n} done</span></div>
          <div class="finish-chips">${renderFinishChips(model.n, finishShown, activePid)}</div>
        </div>
        ${nextHtml}
      `;
    } else {
      // End result (k === nSteps)
      const finalWorkHtml = resList
        .map(
          (r, j) => `
          <div class="wchip">
            ${RESOURCE_ICON[r.key]}
            <span class="n num">${trace.finalWork[j]}</span>
          </div>`
        )
        .join("");

      if (trace.safe) {
        const seqChips = trace.sequence
          .map((pid) => `<span class="seq-chip num">P${pid}</span>`)
          .join(`<span class="seq-arrow">→</span>`);

        runBody.innerHTML = `
          <div class="eyebrow form-label">
            <span>Finished in <span class="num">${trace.passes}</span> ${trace.passes === 1 ? "pass" : "passes"}</span>
            <span class="dot-ring"><span class="lamp-dot" style="background:${STATUS_COLOR.done}"></span></span>
          </div>
          <h2 class="state-title">Safe state</h2>
          <p class="explain">Every process can borrow what it needs, finish, and return everything to the vault.</p>
          <div class="receipt" aria-label="Safe sequence receipt">
            <div class="receipt-head form-label"><span>Safe Sequence Receipt</span><span class="num">${model.n} / ${model.n} served</span></div>
            <div class="seq-row">${seqChips}</div>
            <div class="work-box form-box" style="margin-bottom:0">
              <div class="work-label">Final Work<small>Everything returned</small></div>
              <div class="work-vals">${finalWorkHtml}</div>
            </div>
          </div>
          <div class="finish-box">
            <div class="finish-head"><span class="form-label">Finish vector</span><span class="num">${model.n} of ${model.n} done</span></div>
            <div class="finish-chips">${renderFinishChips(model.n, trace.finish)}</div>
          </div>
        `;
      } else {
        const stuckSet = new Set(trace.stuck.map((s) => s.pid));
        const stuckHtml = trace.stuck
          .map(
            (s) => `
            <div class="stuck-item">
              <span class="stuck-pid num">P${s.pid}</span>
              <span class="stuck-short">short of ${shortSummary(s.short)}</span>
            </div>`
          )
          .join("");

        const partialSeq = trace.sequence.length
          ? `Finished first: ${trace.sequence.map((p) => `P${p}`).join(" → ")}.`
          : "No process could finish.";

        runBody.innerHTML = `
          <div class="eyebrow form-label">
            <span>Stopped after <span class="num">${trace.passes}</span> ${trace.passes === 1 ? "pass" : "passes"}</span>
            <span class="dot-ring"><span class="lamp-dot" style="background:${STATUS_COLOR.blocked}"></span></span>
          </div>
          <h2 class="state-title">Unsafe state</h2>
          <p class="explain">${partialSeq} Remaining processes cannot be guaranteed to finish.</p>
          <div class="unsafe-box">
            <div class="stuck-list">${stuckHtml}</div>
            <p class="unsafe-note">Unsafe does not mean deadlock yet, it means the bank can no longer guarantee everyone finishes.</p>
          </div>
          <div class="work-box form-box">
            <div class="work-label">Final Work<small>What the vault reached</small></div>
            <div class="work-vals">${finalWorkHtml}</div>
          </div>
          <div class="finish-box">
            <div class="finish-head"><span class="form-label">Finish vector</span><span class="num">${trace.sequence.length} of ${model.n} done</span></div>
            <div class="finish-chips">${renderFinishChips(model.n, trace.finish, -1, stuckSet)}</div>
          </div>
        `;
      }
    }

    // Update controls without recreating buttons
    btnPrev.disabled = !isAnimating && k <= 0;
    btnNext.disabled = !isAnimating && k >= nSteps && !holdingCard;
    btnPlayPause.textContent = playing ? "Pause" : "Play";
    btnPlayPause.disabled = !isAnimating && k >= nSteps && !playing;
    btnRestart.disabled = !isAnimating && k === 0 && !playing;

    root.querySelectorAll(".speed-btn[data-speed]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.speed) === speed));
    });
    followRow.hidden = Boolean(is2D);
    btnFollow.setAttribute("aria-checked", String(Boolean(follow)));
  }

  function renderLegend(m) {
    const resItems = RESOURCES.slice(0, m)
      .map((r) => `<span class="it">${RESOURCE_ICON[r.key]}<span>${r.name.replace(" bars", "")}</span></span>`)
      .join("");

    legendEl.innerHTML = `
      <span class="legend-group">
        ${resItems}
        <span class="sep"></span>
        <span class="it"><span class="sw has"></span>has</span>
        <span class="it"><span class="sw need"></span>still needs</span>
      </span>
      <span class="sep legend-mid-sep"></span>
      <span class="legend-group">
        <span class="it"><span class="ldot" style="background:${STATUS_COLOR.idle}"></span>waiting</span>
        <span class="it"><span class="ldot" style="background:${STATUS_COLOR.checking}"></span>checking</span>
        <span class="it"><span class="ldot" style="background:${STATUS_COLOR.done}"></span>done</span>
        <span class="it"><span class="ldot" style="background:${STATUS_COLOR.blocked}"></span>blocked</span>
      </span>
    `;
  }

  function renderDock(activeSheet) {
    dockEl.querySelectorAll("[data-sheet]").forEach((btn) => {
      const target = btn.dataset.sheet;
      const pressed = activeSheet ? target === activeSheet : target === "simulator";
      btn.setAttribute("aria-pressed", String(pressed));
    });
  }

  function renderSheet(activeSheet, sheetState, sheetHandlers, { focusInto = false } = {}) {
    if (!activeSheet) {
      sheetVeil.hidden = true;
      sheetWrap.hidden = true;
      sheetWrap.innerHTML = "";
      return;
    }
    sheetVeil.hidden = false;
    sheetWrap.hidden = false;
    sheetWrap.setAttribute("aria-label", SHEET_LABELS[activeSheet] || "Dialog");
    if (activeSheet === "inputs") {
      renderInputsSheet(sheetWrap, { ...sheetState, handlers: sheetHandlers });
    } else if (activeSheet === "trace") {
      renderTraceSheet(sheetWrap, { ...sheetState, handlers: sheetHandlers });
    } else if (activeSheet === "request") {
      renderRequestSheet(sheetWrap, { ...sheetState, handlers: sheetHandlers });
    } else if (activeSheet === "guide") {
      renderGuideSheet(sheetWrap, { handlers: sheetHandlers });
    }

    if (focusInto) {
      const focusables = getFocusables(sheetWrap);
      const target = focusables[0] || sheetWrap;
      target.focus({ preventScroll: true });
    }
  }

  return {
    elements: {
      brand: root.querySelector(".brand"),
      runCard,
      legend: legendEl,
      dock: dockEl,
      btnProjectPdf,
      sheetVeil,
      sheetWrap,
      verdictWrap,
    },
    renderRunCard,
    renderLegend,
    renderDock,
    renderSheet,
  };
}
