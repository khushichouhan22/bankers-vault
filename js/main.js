import { LIMITS, validate, safetyTrace } from "./banker.js";
import { SAMPLES, blankState } from "./samples.js";
import { createFallback2DScene } from "./fallback2d.js";
import { createUI } from "./ui.js";
import { createVerdict } from "./ui-verdict.js";
import { downloadProjectPdf } from "./project-pdf.js";

const FOLLOW_STORAGE_KEY = "bankers-vault.follow";

function readFollowPref(reducedMotion) {
  if (reducedMotion) return false;
  try {
    const raw = localStorage.getItem(FOLLOW_STORAGE_KEY);
    if (raw === "false" || raw === "0") return false;
    if (raw === "true" || raw === "1") return true;
  } catch {}
  return true;
}

function writeFollowPref(on) {
  try {
    localStorage.setItem(FOLLOW_STORAGE_KEY, on ? "true" : "false");
  } catch {}
}

function generateModel(n, m) {
  const procCount = Math.max(LIMITS.minProcesses, Math.min(LIMITS.maxProcesses, n));
  const resCount = Math.max(LIMITS.minResources, Math.min(LIMITS.maxResources, m));
  const alloc = [];
  const max = [];
  for (let i = 0; i < procCount; i++) {
    const aRow = [];
    const mRow = [];
    for (let j = 0; j < resCount; j++) {
      const a = (i * 2 + j) % 4;
      const need = 1 + ((i + j * 2) % 3);
      aRow.push(a);
      mRow.push(Math.min(LIMITS.maxValue, a + need));
    }
    alloc.push(aRow);
    max.push(mRow);
  }
  const avail = Array.from({ length: resCount }, (_, j) => 2 + (j % 3));
  return { n: procCount, m: resCount, alloc, max, avail };
}

function cloneModel(m) {
  return {
    n: m.n,
    m: m.m,
    alloc: m.alloc.map((r) => r.slice()),
    max: m.max.map((r) => r.slice()),
    avail: m.avail.slice(),
  };
}

function resizeModel(src, nextN, nextM) {
  const n = Math.max(LIMITS.minProcesses, Math.min(LIMITS.maxProcesses, nextN));
  const m = Math.max(LIMITS.minResources, Math.min(LIMITS.maxResources, nextM));
  const alloc = Array.from({ length: n }, (_, i) =>
    Array.from({ length: m }, (_, j) => (src.alloc[i]?.[j] ?? 0))
  );
  const max = Array.from({ length: n }, (_, i) =>
    Array.from({ length: m }, (_, j) => (src.max[i]?.[j] ?? 0))
  );
  const avail = Array.from({ length: m }, (_, j) => (src.avail[j] ?? 0));
  return { n, m, alloc, max, avail };
}

async function init() {
  const params = new URLSearchParams(location.search);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Initial sample from ?sample= (or generated via ?n=&m=)
  const sampleParam = params.get("sample");
  const nParam = params.get("n");
  const mParam = params.get("m");
  const initialSample = SAMPLES.find((s) => s.id === sampleParam) || SAMPLES[0];
  const hasDimParams = nParam !== null || mParam !== null;
  const initialModel = hasDimParams
    ? generateModel(
        nParam !== null ? Number(nParam) : initialSample.n,
        mParam !== null ? Number(mParam) : initialSample.m
      )
    : cloneModel(initialSample);

  const state = {
    model: cloneModel(initialModel),
    draft: cloneModel(initialModel),
    validation: { ok: true, errors: [] },
    trace: null,
    k: 0,
    stepPhase: "verdict",
    playing: false,
    isAnimating: false,
    holdingCard: false,
    speed: 1,
    follow: readFollowPref(reducedMotion),
    activeSheet: null,
    activeSampleId: hasDimParams ? null : initialSample.id,
    sampleName: hasDimParams ? `${initialModel.n}×${initialModel.m} custom` : initialSample.name,
    reqPid: 1,
    reqVec: new Array(initialModel.m).fill(0),
  };

  // Optional ?error=1 for Inputs validation demo
  if (params.get("error") === "1") {
    state.draft.alloc[1][0] = Math.min(LIMITS.maxValue, state.draft.max[1][0] + 2);
    state.validation = validate(state.draft);
  } else {
    state.validation = validate(state.draft);
  }

  // Optional ?req=pid:a,b,c for Request demo
  const reqParam = params.get("req");
  if (reqParam) {
    const [pidStr, vecStr] = reqParam.split(":");
    const pid = Number(pidStr);
    if (Number.isInteger(pid) && pid >= 0 && pid < state.model.n) {
      state.reqPid = pid;
    }
    if (vecStr) {
      const nums = vecStr.split(",").map((v) => Math.max(0, Math.floor(Number(v) || 0)));
      state.reqVec = Array.from({ length: state.model.m }, (_, j) => nums[j] ?? 0);
    }
  }

  state.trace = safetyTrace(state.model);

  // Scene bootstrap: try 3D scene unless ?2d is set, fallback to 2D DOM scene.
  const canvas = document.getElementById("scene");
  const tagLayer = document.getElementById("tags");
  let scene = null;
  let is2D = false;
  const force2D = params.has("2d");

  if (!force2D) {
    try {
      const mod = await import("./scene.js");
      scene = await mod.createVaultScene({ canvas, tagLayer, reducedMotion });
    } catch (err) {
      console.info("Using 2D fallback scene:", err?.message || err);
    }
  }
  if (!scene) {
    is2D = true;
    scene = await createFallback2DScene({ canvas, tagLayer, reducedMotion });
  }

  let runToken = 0;
  let phaseTimer = null;
  let editDebounce = null;
  let verdict = null;

  function clearPhaseTimer() {
    if (phaseTimer !== null) {
      clearTimeout(phaseTimer);
      phaseTimer = null;
    }
  }

  function stopAnimationsAndPlayback({ snap = true } = {}) {
    state.playing = false;
    state.holdingCard = false;
    runToken += 1;
    clearPhaseTimer();
    if (state.isAnimating) {
      if (snap) scene.cancel();
      state.isAnimating = false;
    }
  }

  function pausePlayback() {
    if (!state.playing && !state.isAnimating) return;
    const nextK = state.isAnimating
      ? Math.min(state.trace.steps.length, state.k + 1)
      : state.k;
    stopAnimationsAndPlayback({ snap: true });
    state.k = nextK;
    state.stepPhase = "verdict";
  }

  function hideVerdict() {
    if (verdict?.isOpen()) verdict.hide();
  }

  function showVerdict() {
    if (state.activeSheet) {
      state.activeSheet = null;
      ui.renderDock(null);
      ui.renderSheet(null);
    }
    verdict?.show({
      model: state.model,
      trace: state.trace,
      sampleName: state.sampleName,
      reducedMotion,
    });
  }

  function computeInsets() {
    const mobile = window.innerWidth <= 900;
    const brandRect = ui.elements.brand.getBoundingClientRect();
    const cardRect = ui.elements.runCard.getBoundingClientRect();
    const dockRect = ui.elements.dock.getBoundingClientRect();
    const legendRect = ui.elements.legend.getBoundingClientRect();

    if (mobile) {
      return {
        top: Math.ceil(brandRect.bottom + 8),
        right: 10,
        bottom: Math.ceil(window.innerHeight - cardRect.top + 10),
        left: 10,
      };
    }

    const bottomOcc = Math.max(
      window.innerHeight - dockRect.top,
      window.innerHeight - legendRect.top
    );
    return {
      top: Math.ceil(Math.max(24, brandRect.bottom + 6)),
      right: Math.ceil(window.innerWidth - cardRect.left + 16),
      bottom: Math.ceil(Math.max(76, bottomOcc + 14)),
      left: 20,
    };
  }

  function syncInsets() {
    scene.setInsets(computeInsets());
  }

  function effectiveFollow() {
    return !reducedMotion && state.follow;
  }

  function syncFollow() {
    scene.setFollow?.(effectiveFollow());
  }

  function renderCard() {
    ui.renderRunCard({
      model: state.model,
      trace: state.trace,
      k: state.k,
      isAnimating: state.isAnimating,
      stepPhase: state.stepPhase,
      playing: state.playing,
      holdingCard: state.holdingCard,
      speed: state.speed,
      follow: state.follow,
      is2D,
      sampleName: state.sampleName,
    });
  }

  function renderAll({ keepSheet = false } = {}) {
    renderCard();
    ui.renderLegend(state.model.m);
    ui.renderDock(state.activeSheet);

    if (!keepSheet) {
      renderCurrentSheet();
    }
    requestAnimationFrame(syncInsets);
  }

  function renderCurrentSheet({ focusInto = false } = {}) {
    const sheetHandlers = {
      onClose: () => selectSheet(null),
      onResize: (dim, delta) => {
        hideVerdict();
        stopAnimationsAndPlayback();
        const nextN = dim === "n" ? state.draft.n + delta : state.draft.n;
        const nextM = dim === "m" ? state.draft.m + delta : state.draft.m;
        state.draft = resizeModel(state.draft, nextN, nextM);
        state.activeSampleId = null;
        state.sampleName = "Custom state";
        state.validation = validate(state.draft);
        state.reqPid = Math.min(state.reqPid, state.draft.n - 1);
        state.reqVec = Array.from({ length: state.draft.m }, (_, j) => state.reqVec[j] ?? 0);
        if (state.validation.ok) {
          commitDraftToScene();
        }
        renderAll();
      },
      onLoadSample: (sampleId) => {
        const s = SAMPLES.find((x) => x.id === sampleId);
        if (!s) return;
        hideVerdict();
        stopAnimationsAndPlayback();
        state.draft = cloneModel(s);
        state.activeSampleId = s.id;
        state.sampleName = s.name;
        state.validation = validate(state.draft);
        state.reqPid = Math.min(1, s.n - 1);
        state.reqVec = new Array(s.m).fill(0);
        commitDraftToScene();
        renderAll();
      },
      onClear: () => {
        hideVerdict();
        stopAnimationsAndPlayback();
        state.draft = blankState(state.draft.n, state.draft.m);
        state.activeSampleId = null;
        state.sampleName = "Custom state";
        state.validation = validate(state.draft);
        state.reqVec = new Array(state.draft.m).fill(0);
        commitDraftToScene();
        renderAll();
      },
      onCellInput: (matrix, i, j, val) => {
        hideVerdict();
        if (matrix === "avail") state.draft.avail[j] = val;
        else state.draft[matrix][i][j] = val;
        state.activeSampleId = null;
        state.sampleName = "Custom state";
        state.validation = validate(state.draft);

        if (editDebounce !== null) clearTimeout(editDebounce);
        if (state.validation.ok) {
          editDebounce = setTimeout(() => {
            editDebounce = null;
            stopAnimationsAndPlayback();
            commitDraftToScene();
            renderAll({ keepSheet: true });
          }, 180);
        }
        return state.validation;
      },
      onCheck: () => startCheckSafeState(),
      onJumpStep: (targetK) => {
        if (state.activeSheet) selectSheet(null);
        jumpToSnapshot(targetK);
      },
      onChangePid: (pid) => {
        state.reqPid = pid;
        renderCurrentSheet();
      },
      onChangeVec: (j, val) => {
        state.reqVec[j] = val;
        renderCurrentSheet();
      },
      onApply: (after) => {
        hideVerdict();
        stopAnimationsAndPlayback();
        state.model.alloc = after.alloc.map((r) => r.slice());
        state.model.avail = after.avail.slice();
        state.draft = cloneModel(state.model);
        state.activeSampleId = null;
        state.sampleName = "Custom state";
        state.validation = validate(state.draft);
        state.trace = safetyTrace(state.model);
        state.k = 0;
        state.stepPhase = "verdict";
        state.reqVec = new Array(state.model.m).fill(0);
        scene.setModel(state.model, state.trace);
        renderAll();
      },
    };

    ui.renderSheet(
      state.activeSheet,
      {
        draft: state.draft,
        validation: state.validation,
        activeSampleId: state.activeSampleId,
        trace: state.trace,
        currentK: state.k,
        isAnimating: state.isAnimating,
        model: state.model,
        reqPid: state.reqPid,
        reqVec: state.reqVec,
      },
      sheetHandlers,
      { focusInto }
    );
  }

  function commitDraftToScene() {
    state.model = cloneModel(state.draft);
    state.trace = safetyTrace(state.model);
    state.k = 0;
    state.stepPhase = "verdict";
    scene.setModel(state.model, state.trace);
  }

  function selectSheet(sheet) {
    const prevSheet = state.activeSheet;
    const nextSheet = state.activeSheet === sheet ? null : sheet;

    if (nextSheet) {
      hideVerdict();
      pausePlayback();
      if (state.holdingCard) {
        state.holdingCard = false;
        scene.showSnapshot(state.k);
      }
      state.activeSheet = nextSheet;
      syncFollow();
      renderCard();
      ui.renderDock(state.activeSheet);
      renderCurrentSheet({ focusInto: true });
    } else {
      state.activeSheet = null;
      syncFollow();
      ui.renderDock(null);
      renderCurrentSheet();
      if (prevSheet && !ui.elements.dock.contains(document.activeElement)) {
        ui.elements.dock.querySelector(`[data-sheet="${prevSheet}"]`)?.focus({ preventScroll: true });
      }
    }
    requestAnimationFrame(syncInsets);
  }

  function jumpToSnapshot(targetK) {
    hideVerdict();
    stopAnimationsAndPlayback();
    const clamped = Math.max(0, Math.min(targetK, state.trace.steps.length));
    state.k = clamped;
    state.stepPhase = "verdict";
    scene.showSnapshot(clamped);
    renderAll();
  }

  function getBeatMs() {
    if (reducedMotion) return 80;
    const baseMs = !is2D && effectiveFollow()
      ? 1000 + Math.max(0, state.model.m - 1) * 250
      : !is2D
      ? 980 + Math.max(0, state.model.m - 1) * 160
      : 1300;
    return Math.max(120, Math.round(baseMs / state.speed));
  }

  async function runPlaybackLoop() {
    const myToken = ++runToken;
    while (state.playing && state.k < state.trace.steps.length && myToken === runToken) {
      const k = state.k;
      state.isAnimating = true;
      state.stepPhase = "checking";
      renderCard();

      clearPhaseTimer();
      phaseTimer = setTimeout(() => {
        if (myToken !== runToken) return;
        state.stepPhase = "verdict";
        renderCard();
      }, getBeatMs());

      await scene.playStep(k);
      clearPhaseTimer();
      if (myToken !== runToken) return;

      state.isAnimating = false;
      state.k = k + 1;
      state.stepPhase = "verdict";
      renderCard();
    }

    if (myToken === runToken) {
      state.playing = false;
      state.isAnimating = false;
      renderCard();
      if (state.k === state.trace.steps.length) {
        showVerdict();
      }
    }
  }

  async function stepOnce() {
    if (state.isAnimating) {
      // Skip immediately to the target of the in-flight animation
      const nextK = Math.min(state.trace.steps.length, state.k + 1);
      stopAnimationsAndPlayback({ snap: true });
      state.k = nextK;
      state.stepPhase = "verdict";
      renderAll();
      if (state.k === state.trace.steps.length) {
        showVerdict();
      }
      return;
    }
    if (state.holdingCard && state.k >= state.trace.steps.length) {
      state.holdingCard = false;
      scene.showSnapshot(state.k);
      renderAll();
      showVerdict();
      return;
    }
    if (state.k >= state.trace.steps.length) return;

    hideVerdict();
    if (state.activeSheet) {
      state.activeSheet = null;
    }
    syncFollow();

    const wasHolding = state.holdingCard;
    state.holdingCard = false;

    const myToken = ++runToken;
    const k = state.k;
    state.playing = false;
    state.isAnimating = true;
    state.stepPhase = "checking";
    renderAll();
    syncInsets();

    clearPhaseTimer();
    phaseTimer = setTimeout(() => {
      if (myToken !== runToken) return;
      state.stepPhase = "verdict";
      renderCard();
    }, getBeatMs());

    await scene.playStep(k, { holdCard: true, keepCamera: wasHolding });
    clearPhaseTimer();
    if (myToken !== runToken) return;

    const cardHeld = !is2D && effectiveFollow();
    state.isAnimating = false;
    state.k = k + 1;
    state.stepPhase = "verdict";
    state.holdingCard = cardHeld;
    renderAll();
    if (!cardHeld && state.k === state.trace.steps.length) {
      showVerdict();
    }
  }

  function startCheckSafeState() {
    if (state.playing) return;
    hideVerdict();
    state.holdingCard = false;
    if (state.isAnimating) {
      const nextK = Math.min(state.trace.steps.length, state.k + 1);
      stopAnimationsAndPlayback({ snap: true });
      state.k = nextK;
    }

    state.validation = validate(state.draft);
    if (!state.validation.ok) {
      stopAnimationsAndPlayback();
      state.activeSheet = "inputs";
      renderAll();
      const errEl =
        ui.elements.sheetWrap.querySelector(".is-error") ||
        ui.elements.sheetWrap.querySelector("#inputsErrorBanner");
      (errEl || ui.elements.sheetWrap).focus?.();
      return;
    }

    // Ensure committed model matches draft if valid
    if (editDebounce !== null) {
      clearTimeout(editDebounce);
      editDebounce = null;
      commitDraftToScene();
    }

    if (state.activeSheet) {
      state.activeSheet = null;
    }
    syncFollow();

    if (state.k >= state.trace.steps.length) {
      state.k = 0;
      scene.showSnapshot(0);
    }

    state.playing = true;
    renderAll();
    syncInsets();
    runPlaybackLoop();
  }

  const ui = createUI(document.getElementById("app"), {
    onCheckSafeState: startCheckSafeState,
    onPrev: () => {
      const target = state.isAnimating ? state.k : Math.max(0, state.k - 1);
      jumpToSnapshot(target);
    },
    onPlayPause: () => {
      if (state.playing) {
        pausePlayback();
        renderAll();
      } else {
        startCheckSafeState();
      }
    },
    onNext: () => {
      stepOnce();
    },
    onRestart: () => {
      jumpToSnapshot(0);
    },
    onSpeed: (mult) => {
      state.speed = mult;
      scene.setSpeed(mult);
      renderCard();
    },
    onToggleFollow: () => {
      state.follow = !state.follow;
      if (!state.follow && state.holdingCard) {
        state.holdingCard = false;
      }
      writeFollowPref(state.follow);
      syncFollow();
      renderCard();
    },
    onSelectSheet: (sheet) => {
      selectSheet(sheet);
    },
    onCloseSheet: () => {
      selectSheet(null);
    },
    onDownloadPdf: async (btn) => {
      if (!btn || btn.disabled) return;
      const labelEl = btn.querySelector("span");
      const prevText = labelEl ? labelEl.textContent : "";
      btn.disabled = true;
      if (labelEl) labelEl.textContent = "Generating PDF…";
      try {
        await downloadProjectPdf({ state, scene });
      } catch (err) {
        console.error("Project PDF generation failed:", err);
      } finally {
        btn.disabled = false;
        if (labelEl) labelEl.textContent = prevText || "Project PDF";
      }
    },
  });

  verdict = createVerdict(ui.elements.verdictWrap, {
    onClose: () => {
      verdict.hide();
    },
    onOpenTrace: () => {
      verdict.hide();
      selectSheet("trace");
    },
    onReplay: () => {
      verdict.hide();
      jumpToSnapshot(0);
      startCheckSafeState();
    },
  });

  // Initial model & URL state (?step=K|end, ?sheet=..., ?play=K&t=S)
  scene.setModel(state.model, state.trace);
  scene.setSpeed(state.speed);

  const stepParam = params.get("step");
  if (stepParam === "end") {
    state.k = state.trace.steps.length;
    state.stepPhase = "verdict";
    scene.showSnapshot(state.k);
  } else if (stepParam !== null && stepParam !== "") {
    const num = Number(stepParam);
    if (Number.isInteger(num) && num >= 0) {
      state.k = Math.min(num, state.trace.steps.length);
      state.stepPhase = "verdict";
      scene.showSnapshot(state.k);
    }
  }

  const sheetParam = params.get("sheet");
  if (["inputs", "trace", "request", "guide"].includes(sheetParam)) {
    state.activeSheet = sheetParam;
  }
  syncFollow();

  renderAll({ keepSheet: true });
  if (state.activeSheet) {
    renderCurrentSheet({ focusInto: true });
  } else if (stepParam === "end") {
    showVerdict();
  }
  syncInsets();

  const playParam = params.get("play");
  const tParam = params.get("t");
  const appDebug = { scene, state, paused: false, playDone: false, pauseInfo: null };
  window.__VAULT_APP__ = appDebug;

  if (playParam !== null && state.trace.steps.length > 0) {
    const k = Math.max(0, Math.min(state.trace.steps.length - 1, Number(playParam) || 0));
    const tPause = tParam !== null ? Number(tParam) : null;
    const hasPause = tPause !== null && Number.isFinite(tPause);
    const beatSec = getBeatMs() / 1000;

    state.k = k;
    state.isAnimating = true;
    state.stepPhase = hasPause ? (tPause >= beatSec ? "verdict" : "checking") : "checking";
    renderAll();
    syncInsets();

    const opts = hasPause
      ? {
          pauseAt: tPause,
          onPause: (info) => {
            appDebug.pauseInfo = info;
            appDebug.paused = true;
          },
        }
      : {};

    if (!hasPause) {
      clearPhaseTimer();
      const myToken = ++runToken;
      phaseTimer = setTimeout(() => {
        if (myToken !== runToken) return;
        state.stepPhase = "verdict";
        renderCard();
      }, getBeatMs());
    }

    scene.playStep(k, opts).then(() => {
      appDebug.playDone = true;
      if (!hasPause) {
        clearPhaseTimer();
        state.isAnimating = false;
        state.k = Math.min(state.trace.steps.length, k + 1);
        state.stepPhase = "verdict";
        renderAll();
        if (state.k === state.trace.steps.length) {
          showVerdict();
        }
      }
    });
  }

  window.addEventListener("resize", syncInsets);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.activeSheet) {
      e.preventDefault();
      selectSheet(null);
    }
  });
}

await init();
