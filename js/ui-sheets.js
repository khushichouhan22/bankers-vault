import { LIMITS, computeNeed, requestCheck } from "./banker.js";
import { SAMPLES } from "./samples.js";
import { RESOURCES, RESOURCE_ICON, STATUS_COLOR } from "./theme.js";

function sheetHeader(eyebrow, titleHtml, sub = "") {
  return `
    <header class="sd-head">
      <div class="sd-head-text">
        <div class="form-label sd-eyebrow">${eyebrow}</div>
        <h2 class="sd-title">${titleHtml}</h2>
        ${sub ? `<p class="sd-sub">${sub}</p>` : ""}
      </div>
      <button type="button" class="sd-close" data-action="close-sheet" aria-label="Close sheet" title="Close">✕</button>
    </header>
  `;
}

function fmtVec(arr) {
  return arr.join(" · ");
}

function renderErrorBanner(validation) {
  if (validation.ok) return "";
  const count = validation.errors.length;
  return `
    <div class="sd-error-banner" role="alert" id="inputsErrorBanner">
      <div class="sd-error-title">Fix <span class="num">${count}</span> ${count === 1 ? "entry" : "entries"} before checking safe state:</div>
      <ul class="sd-error-list">${validation.errors.map((e) => `<li>${e.message}</li>`).join("")}</ul>
    </div>
  `;
}

/* ================================================================== INPUTS */
export function renderInputsSheet(container, { draft, validation, activeSampleId, handlers }) {
  const { n, m, alloc, max, avail } = draft;
  const need = computeNeed(max, alloc);
  const resList = RESOURCES.slice(0, m);

  const errMap = new Map();
  for (const err of validation.errors) {
    const key = err.field === "avail" ? `avail:${err.j}` : `${err.field}:${err.i}:${err.j}`;
    if (!errMap.has(key)) errMap.set(key, err.message);
  }

  const resHeaders = resList
    .map(
      (r, j) =>
        `<th class="sd-res-col${j === 0 ? " sd-group-sep" : ""}" scope="col">${RESOURCE_ICON[r.key]}<span class="sd-res-letter">${r.letter}</span></th>`
    )
    .join("");

  const rowsHtml = Array.from({ length: n }, (_, i) => {
    const allocCells = resList
      .map((r, j) => {
        const val = Number.isNaN(alloc[i][j]) ? "" : alloc[i][j];
        const err = errMap.get(`alloc:${i}:${j}`);
        return `<td${j === 0 ? ' class="sd-group-sep"' : ""}>
          <input class="form-box sd-cell-input num${err ? " is-error" : ""}" type="number" min="0" max="${LIMITS.maxValue}" step="1"
            value="${val}" data-matrix="alloc" data-i="${i}" data-j="${j}"
            aria-label="P${i} Allocation ${r.name}" ${err ? 'aria-invalid="true"' : ""}>
        </td>`;
      })
      .join("");

    const maxCells = resList
      .map((r, j) => {
        const val = Number.isNaN(max[i][j]) ? "" : max[i][j];
        const err = errMap.get(`max:${i}:${j}`);
        return `<td${j === 0 ? ' class="sd-group-sep"' : ""}>
          <input class="form-box sd-cell-input num${err ? " is-error" : ""}" type="number" min="0" max="${LIMITS.maxValue}" step="1"
            value="${val}" data-matrix="max" data-i="${i}" data-j="${j}"
            aria-label="P${i} Max ${r.name}" ${err ? 'aria-invalid="true"' : ""}>
        </td>`;
      })
      .join("");

    const needCells = resList
      .map((_, j) => {
        const nd = need[i][j];
        const txt = Number.isFinite(nd) ? nd : "—";
        const bad = !Number.isFinite(nd) || nd < 0;
        return `<td${j === 0 ? ' class="sd-group-sep"' : ""}>
          <span class="sd-need-cell num${bad ? " is-bad" : ""}" data-need-i="${i}" data-need-j="${j}">${txt}</span>
        </td>`;
      })
      .join("");

    return `<tr>
      <th scope="row" class="sd-pid-cell num">P${i}</th>
      ${allocCells}
      ${maxCells}
      ${needCells}
    </tr>`;
  }).join("");

  const availInputs = resList
    .map((r, j) => {
      const val = Number.isNaN(avail[j]) ? "" : avail[j];
      const err = errMap.get(`avail:${j}`);
      return `
        <label class="sd-avail-field">
          <span class="sd-avail-label">${RESOURCE_ICON[r.key]}<span>${r.name} (${r.letter})</span></span>
          <input class="form-box sd-cell-input num${err ? " is-error" : ""}" type="number" min="0" max="${LIMITS.maxAvailable}" step="1"
            value="${val}" data-matrix="avail" data-j="${j}"
            aria-label="Available ${r.name}" ${err ? 'aria-invalid="true"' : ""}>
        </label>
      `;
    })
    .join("");

  const sampleButtons = SAMPLES.map((s) => {
    const active = activeSampleId === s.id;
    const label = s.name.replace(" (safe)", "");
    return `<button type="button" class="sd-btn-rect${active ? " is-active" : ""}" data-sample="${s.id}" aria-pressed="${active}">
      <span class="sd-tick" aria-hidden="true">${active ? "✓" : ""}</span><span>${label}</span>
    </button>`;
  }).join("");

  container.innerHTML = `
    <article class="paper paper-security perf-top sheet-doc sheet-doc--inputs" aria-label="Inputs editor">
      ${sheetHeader(
        'Deposit slip · Form G<span class="num">6</span>',
        "Inputs",
        "Record what each process holds (Allocation), its ceiling (Max), and free vault stock (Available)."
      )}
      <div class="guilloche-band sd-guilloche" aria-hidden="true"></div>

      <div class="paper-scroll sd-body">
        <div class="sd-toolbar">
          <div class="sd-steppers">
            <div class="sd-stepper-group">
              <span class="form-label sd-stepper-lbl">Processes</span>
              <div class="sd-stepper">
                <button type="button" class="sd-step-btn" data-dim="n" data-delta="-1" ${n <= LIMITS.minProcesses ? "disabled" : ""} aria-label="Fewer processes">−</button>
                <span class="sd-step-val num">${n}</span>
                <button type="button" class="sd-step-btn" data-dim="n" data-delta="1" ${n >= LIMITS.maxProcesses ? "disabled" : ""} aria-label="More processes">+</button>
              </div>
            </div>
            <div class="sd-stepper-group">
              <span class="form-label sd-stepper-lbl">Resource types</span>
              <div class="sd-stepper">
                <button type="button" class="sd-step-btn" data-dim="m" data-delta="-1" ${m <= LIMITS.minResources ? "disabled" : ""} aria-label="Fewer resources">−</button>
                <span class="sd-step-val num">${m}</span>
                <button type="button" class="sd-step-btn" data-dim="m" data-delta="1" ${m >= LIMITS.maxResources ? "disabled" : ""} aria-label="More resources">+</button>
              </div>
            </div>
          </div>
          <div class="sd-samples">
            ${sampleButtons}
            <button type="button" class="sd-btn-rect sd-btn-clear" data-action="clear-model">Clear</button>
          </div>
        </div>

        <div class="sd-matrix-scroll">
          <table class="sd-matrix-table">
            <thead>
              <tr class="sd-group-head">
                <th scope="col" class="sd-corner"></th>
                <th colspan="${m}" scope="colgroup" class="sd-group-sep"><span class="form-label">Allocation</span> <span class="sd-group-sub">(holds)</span></th>
                <th colspan="${m}" scope="colgroup" class="sd-group-sep"><span class="form-label">Max</span> <span class="sd-group-sub">(total)</span></th>
                <th colspan="${m}" scope="colgroup" class="sd-group-sep"><span class="form-label">Need = Max − Allocation</span></th>
              </tr>
              <tr class="sd-col-head">
                <th scope="col" class="sd-proc-col"><span class="form-label">Proc</span></th>
                ${resHeaders}
                ${resHeaders}
                ${resHeaders}
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        <div class="sd-avail-bar">
          <div class="sd-avail-meta">
            <div class="form-label">Vault Available</div>
            <div class="sd-avail-sub">Free stock in the bank (<span class="num">0</span>–<span class="num">${LIMITS.maxAvailable}</span>)</div>
          </div>
          <div class="sd-avail-fields">${availInputs}</div>
        </div>

        <div id="inputsValidationArea">${renderErrorBanner(validation)}</div>
      </div>

      <footer class="sd-foot">
        <span class="sd-foot-note" id="inputsFooterStatus">${
          validation.ok
            ? "All entries verified within bank limits."
            : "Correct highlighted boxes to run safety check."
        }</span>
        <button type="button" class="sd-stamp-btn" data-action="check-from-inputs">Check Safe State</button>
      </footer>
    </article>
  `;

  container.querySelector('[data-action="close-sheet"]')?.addEventListener("click", handlers.onClose);

  container.querySelectorAll("[data-dim]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onResize(btn.dataset.dim, Number(btn.dataset.delta));
    });
  });

  container.querySelectorAll("[data-sample]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onLoadSample(btn.dataset.sample));
  });

  container.querySelector('[data-action="clear-model"]')?.addEventListener("click", handlers.onClear);
  container.querySelector('[data-action="check-from-inputs"]')?.addEventListener("click", () => {
    handlers.onCheck?.();
  });

  container.querySelectorAll("input[data-matrix]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const matrix = inp.dataset.matrix;
      const i = inp.dataset.i !== undefined ? Number(inp.dataset.i) : undefined;
      const j = Number(inp.dataset.j);
      const raw = inp.value.trim();
      const val = raw === "" ? NaN : Number(raw);
      const nextValidation = handlers.onCellInput(matrix, i, j, val);
      patchInputsValidationInPlace(container, draft, nextValidation);
    });
  });
}

function patchInputsValidationInPlace(container, draft, validation) {
  const errMap = new Map();
  for (const err of validation.errors) {
    const key = err.field === "avail" ? `avail:${err.j}` : `${err.field}:${err.i}:${err.j}`;
    if (!errMap.has(key)) errMap.set(key, err.message);
  }

  container.querySelectorAll("input[data-matrix]").forEach((inp) => {
    const f = inp.dataset.matrix;
    const key = f === "avail" ? `avail:${inp.dataset.j}` : `${f}:${inp.dataset.i}:${inp.dataset.j}`;
    const hasErr = errMap.has(key);
    inp.classList.toggle("is-error", hasErr);
    if (hasErr) inp.setAttribute("aria-invalid", "true");
    else inp.removeAttribute("aria-invalid");
  });

  const need = computeNeed(draft.max, draft.alloc);
  for (let i = 0; i < draft.n; i++) {
    for (let j = 0; j < draft.m; j++) {
      const span = container.querySelector(`[data-need-i="${i}"][data-need-j="${j}"]`);
      if (!span) continue;
      const nd = need[i][j];
      const bad = !Number.isFinite(nd) || nd < 0;
      span.textContent = Number.isFinite(nd) ? String(nd) : "—";
      span.classList.toggle("is-bad", bad);
    }
  }

  const area = container.querySelector("#inputsValidationArea");
  if (area) {
    area.innerHTML = renderErrorBanner(validation);
  }

  const footNote = container.querySelector("#inputsFooterStatus");
  if (footNote) {
    footNote.textContent = validation.ok
      ? "All entries verified within bank limits."
      : "Correct highlighted boxes to run safety check.";
  }
}

/* =================================================================== TRACE */
export function renderTraceSheet(container, { trace, currentK, isAnimating = false, handlers }) {
  const { steps, safe, passes, sequence, stuck } = trace;
  const highlightedStep = isAnimating ? currentK : currentK - 1;

  const rowsHtml = steps
    .map((s) => {
      const isCurr = highlightedStep >= 0 && highlightedStep < steps.length && s.i === highlightedStep;
      const finishBoxes = s.finish
        .map(
          (done, pid) =>
            `<span class="sd-fbox num${done ? " is-done" : ""}" title="P${pid}: ${done ? "Finished" : "Waiting"}"><span class="sd-fchk" aria-hidden="true">${done ? "✓" : ""}</span>P${pid}</span>`
        )
        .join("");

      return `
        <tr class="sd-trace-row${isCurr ? " is-current" : ""}" data-step="${s.i}" tabindex="0" aria-label="Jump to step ${s.i + 1}: process P${s.pid}">
          <td class="num sd-td-center">${s.i + 1}</td>
          <td class="num sd-td-center">${s.pass}</td>
          <td class="num sd-td-pid">P${s.pid}</td>
          <td class="num">${fmtVec(s.needRow)}</td>
          <td class="num">${fmtVec(s.workBefore)}</td>
          <td class="sd-td-stamp"><span class="stamp sd-cell-stamp ${s.fits ? "" : "stamp--red"}" style="--stamp-rot:${s.fits ? "-3deg" : "3deg"}">${s.fits ? "FITS" : "WAIT"}</span></td>
          <td class="num">${fmtVec(s.workAfter)}</td>
          <td><div class="sd-finish-boxes">${finishBoxes}</div></td>
        </tr>
      `;
    })
    .join("");

  const summaryHtml = safe
    ? `Safe sequence: <span class="num">${sequence.map((p) => `P${p}`).join(" → ")}</span> (<span class="num">${passes}</span> ${passes === 1 ? "pass" : "passes"})`
    : stuck.length
    ? `Unsafe: stuck at <span class="num">${stuck.map((s) => `P${s.pid}`).join(", ")}</span>`
    : `Unsafe after <span class="num">${passes}</span> ${passes === 1 ? "pass" : "passes"}`;

  container.innerHTML = `
    <article class="paper paper--cream paper-ruled paper-margin sheet-doc sheet-doc--trace" aria-label="Execution trace">
      ${sheetHeader("Passbook · Safety algorithm", "Trace", summaryHtml)}

      <div class="paper-scroll paper-ruled sd-trace-scroll">
        <table class="sd-trace-table">
          <thead>
            <tr>
              <th scope="col" class="sd-td-center">Step</th>
              <th scope="col" class="sd-td-center">Pass</th>
              <th scope="col">Process</th>
              <th scope="col">Need</th>
              <th scope="col">Work before</th>
              <th scope="col">Need ≤ Work?</th>
              <th scope="col">Work after</th>
              <th scope="col">Finish</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </article>
  `;

  container.querySelector('[data-action="close-sheet"]')?.addEventListener("click", handlers.onClose);
  container.querySelectorAll(".sd-trace-row[data-step]").forEach((row) => {
    const go = () => handlers.onJumpStep(Number(row.dataset.step) + 1);
    row.addEventListener("click", go);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        go();
      }
    });
  });
}

/* ================================================================= REQUEST */
const OUTCOME_STAMP = {
  safe: { cls: "", title: "GRANTED", sub: "Safe to lend" },
  "must-wait": { cls: "stamp--red", title: "MUST WAIT", sub: "Insufficient in vault" },
  unsafe: { cls: "stamp--red", title: "UNSAFE", sub: "No safe sequence" },
  "exceeds-need": { cls: "stamp--red", title: "REFUSED", sub: "Exceeds Need" },
};

export function renderRequestSheet(container, { model, reqPid, reqVec, handlers }) {
  const { n, m, avail, max, alloc } = model;
  const need = computeNeed(max, alloc);
  const resList = RESOURCES.slice(0, m);
  const result = requestCheck(model, reqPid, reqVec);

  const pidButtons = Array.from({ length: n }, (_, i) => {
    const active = reqPid === i;
    return `<button type="button" class="sd-pid-box num${active ? " is-active" : ""}" data-req-pid="${i}" aria-pressed="${active}">
      <span class="sd-pbox-chk" aria-hidden="true">${active ? "✓" : ""}</span><span>P${i}</span>
    </button>`;
  }).join("");

  const inputsHtml = resList
    .map((r, j) => {
      return `
        <div class="sd-req-res">
          <div class="sd-req-res-head">
            ${RESOURCE_ICON[r.key]}
            <span>${r.name} (${r.letter})</span>
          </div>
          <div class="sd-req-res-meta">
            P<span class="num">${reqPid}</span> needs <b class="num">${need[reqPid][j]}</b> · vault has <b class="num">${avail[j]}</b>
          </div>
          <div class="sd-stepper">
            <button type="button" class="sd-step-btn" data-req-step="${j}" data-delta="-1" ${reqVec[j] <= 0 ? "disabled" : ""} aria-label="Decrease ${r.name} request">−</button>
            <input class="form-box sd-req-input num" type="number" min="0" max="${LIMITS.maxValue}" step="1" value="${reqVec[j]}" data-req-input="${j}" aria-label="Request ${r.name} for P${reqPid}">
            <button type="button" class="sd-step-btn" data-req-step="${j}" data-delta="1" ${reqVec[j] >= LIMITS.maxValue ? "disabled" : ""} aria-label="Increase ${r.name} request">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  const expectedChecks = [
    { label: "Request ≤ Need", raw: result.checks[0] },
    { label: "Request ≤ Available", raw: result.checks[1] },
    { label: "State still safe", raw: result.checks[2] },
  ];

  const checksHtml = expectedChecks
    .map(({ label, raw }) => {
      if (!raw) {
        return `
          <div class="sd-check-row is-skipped">
            <span class="sd-check-mark" aria-hidden="true">—</span>
            <span class="sd-check-name">${label}</span>
            <span class="sd-check-detail">Not checked (stopped earlier)</span>
          </div>
        `;
      }
      return `
        <div class="sd-check-row ${raw.ok ? "is-ok" : "is-no"}">
          <span class="sd-check-mark" aria-hidden="true">${raw.ok ? "✓" : "✗"}</span>
          <span class="sd-check-name">${label}</span>
          <span class="sd-check-detail num">${raw.detail}</span>
        </div>
      `;
    })
    .join("");

  const stampInfo = OUTCOME_STAMP[result.reason] || OUTCOME_STAMP.unsafe;

  container.innerHTML = `
    <article class="paper perf-top sheet-doc sheet-doc--request" aria-label="Resource request tester">
      ${sheetHeader(
        "Withdrawal slip · Resource-request algorithm",
        "Test a Request",
        "Select a process and ask the vault for extra resources. The bank verifies whether lending stays safe."
      )}
      <div class="guilloche-band sd-guilloche" aria-hidden="true"></div>

      <div class="paper-scroll sd-body">
        <div class="sd-req-section">
          <div class="form-label sd-section-lbl">Requesting process</div>
          <div class="sd-pid-grid">${pidButtons}</div>
        </div>

        <div class="sd-req-section">
          <div class="form-label sd-section-lbl">Requested amounts</div>
          <div class="sd-req-grid">${inputsHtml}</div>
        </div>

        <div class="sd-req-section">
          <div class="form-label sd-section-lbl">Banker's checklist</div>
          <div class="sd-checklist">${checksHtml}</div>
        </div>

        <div class="sd-req-outcome ${result.granted ? "is-ok" : "is-no"}">
          <div class="sd-req-outcome-text">
            <div class="form-label">Teller verdict</div>
            <p class="sd-req-msg">${result.message}</p>
          </div>
          <div class="sd-req-stamp-wrap">
            <span class="stamp sd-verdict-stamp ${stampInfo.cls}" style="--stamp-rot:-4deg">${stampInfo.title}<small>${stampInfo.sub}</small></span>
          </div>
        </div>
      </div>

      <footer class="sd-foot">
        <span class="sd-foot-note">${
          result.granted
            ? `Apply lends (${fmtVec(reqVec)}) to P${reqPid} and updates the vault.`
            : "Only granted requests can be applied to the bank."
        }</span>
        <button type="button" class="sd-btn-apply" data-action="apply-request" ${result.granted ? "" : "disabled"}>Apply</button>
      </footer>
    </article>
  `;

  container.querySelector('[data-action="close-sheet"]')?.addEventListener("click", handlers.onClose);

  container.querySelectorAll("[data-req-pid]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onChangePid(Number(btn.dataset.reqPid)));
  });

  container.querySelectorAll("[data-req-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const j = Number(btn.dataset.reqStep);
      const delta = Number(btn.dataset.delta);
      handlers.onChangeVec(j, Math.max(0, Math.min(LIMITS.maxValue, reqVec[j] + delta)));
    });
  });

  container.querySelectorAll("[data-req-input]").forEach((inp) => {
    inp.addEventListener("change", () => {
      const j = Number(inp.dataset.reqInput);
      const val = Math.max(0, Math.min(LIMITS.maxValue, Math.floor(Number(inp.value) || 0)));
      handlers.onChangeVec(j, val);
    });
  });

  container.querySelector('[data-action="apply-request"]')?.addEventListener("click", () => {
    if (result.granted && result.after) handlers.onApply(result.after);
  });
}

/* =================================================================== GUIDE */
export function renderGuideSheet(container, { handlers }) {
  container.innerHTML = `
    <article class="paper sheet-doc sheet-doc--guide" aria-label="Banker's Algorithm guide">
      ${sheetHeader(
        "Bank leaflet · Concept guide",
        "How Banker's Algorithm Works",
        "A calm visual tour of every piece in the bank."
      )}

      <div class="paper-scroll sd-body">
        <div class="sd-guide-cols">
          <section class="sd-guide-item">
            <h3>Vault &amp; Lockers</h3>
            <p>The central <b>Vault</b> holds the bank's free resources (<b>Available</b> / <b>Work</b>). Each <b>locker</b> is a process: solid items inside are what it already holds (<b>Allocation</b>), and hatched ghosts are what it still needs (<b>Need = Max − Allocation</b>).</p>
          </section>

          <section class="sd-guide-item">
            <h3>Safe vs. Unsafe</h3>
            <p>A state is <b>safe</b> if there is at least one order (a <b>safe sequence</b>) where every locker can borrow what it still needs from the vault, finish its work, and pay everything back.</p>
          </section>

          <section class="sd-guide-item">
            <h3>Work &amp; Finish</h3>
            <p><b>Work</b> starts equal to <b>Available</b>. Whenever a process fits (<b>Need ≤ Work</b>), <b>Finish[i]</b> turns green and <b>Work</b> grows by everything that locker held (<b>Work + Allocation</b>).</p>
          </section>

          <section class="sd-guide-item">
            <h3>Why Unsafe ≠ Deadlock</h3>
            <p>An <b>unsafe</b> state is not a deadlock yet. It simply means the bank can no longer <em>guarantee</em> everyone finishes if every process happens to request its remaining Max.</p>
          </section>

          <section class="sd-guide-item sd-guide-full">
            <h3>Reading the Lockers &amp; Lamps</h3>
            <p>Each locker's top lamp shows its status during the safety scan, and shelves match the 2D/3D slots.</p>
            <div class="sd-guide-swatches">
              <span class="sd-swatch-it"><span class="slot has sd-sq" style="--c:var(--res-a)"></span> holds (Allocation)</span>
              <span class="sd-swatch-it"><span class="slot need sd-sq" style="--c:var(--res-a)"></span> still needs (Need)</span>
              <span class="sd-swatch-it"><span class="sd-ldot" style="background:${STATUS_COLOR.idle}"></span> Waiting</span>
              <span class="sd-swatch-it"><span class="sd-ldot" style="background:${STATUS_COLOR.checking}"></span> Checking</span>
              <span class="sd-swatch-it"><span class="sd-ldot" style="background:${STATUS_COLOR.done}"></span> Done</span>
              <span class="sd-swatch-it"><span class="sd-ldot" style="background:${STATUS_COLOR.blocked}"></span> Blocked</span>
            </div>
          </section>
        </div>
      </div>
    </article>
  `;

  container.querySelector('[data-action="close-sheet"]')?.addEventListener("click", handlers.onClose);
}
