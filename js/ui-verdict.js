// Centred result receipt with a SAFE / UNSAFE rubber stamp. Owner: Worker V.
// API (see CONTRACT.md section 10):
//   const verdict = createVerdict(root, { onClose, onOpenTrace, onReplay });
//   verdict.show({ model, trace, sampleName, reducedMotion })   // renders veil + receipt inside root
//   verdict.hide();  verdict.isOpen() -> boolean

import { RESOURCES, RESOURCE_ICON } from "./theme.js";

const EXPLAIN_SAFE =
  "Every process can borrow what it still needs, finish and return everything, so no deadlock can happen.";
const EXPLAIN_UNSAFE =
  "No remaining process's Need fits in the vault, so they could all wait forever: a possible deadlock. The banker should not enter this state.";

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ordinal(pos) {
  const mod100 = pos % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${pos}th`;
  const mod10 = pos % 10;
  if (mod10 === 1) return `${pos}st`;
  if (mod10 === 2) return `${pos}nd`;
  if (mod10 === 3) return `${pos}rd`;
  return `${pos}th`;
}

function unitName(resIdx, amount) {
  const res = RESOURCES[resIdx];
  if (!res) return "units";
  return amount === 1 ? res.one : res.many;
}

function prefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function renderSequence(sequence) {
  if (!sequence || sequence.length === 0) {
    return `<p class="verdict-empty">Nobody could be served</p>`;
  }
  const items = sequence
    .map(
      (pid, idx) =>
        `<li class="verdict-seq-item"><span class="verdict-seq-chip"><span class="verdict-ord num">${ordinal(idx + 1)}</span><b class="verdict-proc num">P${pid}</b></span></li>`
    )
    .join("");
  return `<ol class="verdict-seq num">${items}</ol>`;
}

function renderWorkRows(finalWork, m) {
  const rows = [];
  for (let j = 0; j < m; j++) {
    const res = RESOURCES[j];
    const amt = finalWork[j] ?? 0;
    const icon = RESOURCE_ICON[res.key] || "";
    rows.push(
      `<li class="verdict-work-row">` +
        `${icon}` +
        `<span class="verdict-res-name"><span class="verdict-res-letter">${res.letter}</span> · ${escapeHtml(unitName(j, amt))}</span>` +
        `<span class="verdict-dots" aria-hidden="true"></span>` +
        `<span class="verdict-res-amt num">${amt}</span>` +
      `</li>`
    );
  }
  return `<ul class="verdict-work">${rows.join("")}</ul>`;
}

function renderStuckRows(stuck) {
  if (!stuck || stuck.length === 0) return "";
  const items = stuck
    .map((entry) => {
      const parts = entry.short.map(
        (s) => `<span class="num">${s.short}</span> ${escapeHtml(unitName(s.resource, s.short))}`
      );
      const detail = parts.length ? parts.join(", ") : "resources";
      return `<li class="verdict-stuck-row"><span class="verdict-stuck-pid num">P${entry.pid}</span> is short ${detail}</li>`;
    })
    .join("");
  return (
    `<section class="verdict-section">` +
      `<div class="form-label">Stuck processes</div>` +
      `<ul class="verdict-stuck">${items}</ul>` +
    `</section>`
  );
}

/**
 * Creates the centred teller's receipt modal controller bound to `root`.
 */
export function createVerdict(root, handlers = {}) {
  let open = false;
  let prevFocus = null;
  let veilEl = null;
  let modalEl = null;
  let listening = false;

  const requestClose = () => {
    if (typeof handlers.onClose === "function") {
      handlers.onClose();
    } else {
      hide();
    }
  };

  const onKeyDown = (e) => {
    if (!open || !modalEl) return;
    if (e.key === "Escape") {
      e.preventDefault();
      requestClose();
      return;
    }
    if (e.key === "Tab") {
      const focusables = Array.from(modalEl.querySelectorAll("button:not(:disabled), [tabindex]:not([tabindex='-1'])"));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  function detachListeners() {
    if (listening) {
      document.removeEventListener("keydown", onKeyDown);
      listening = false;
    }
  }

  function clearDom() {
    if (veilEl) {
      veilEl.remove();
      veilEl = null;
    }
    if (modalEl) {
      modalEl.remove();
      modalEl = null;
    }
  }

  function show({ model, trace, sampleName, reducedMotion = false } = {}) {
    if (!root || !model || !trace) return;

    if (!open) {
      prevFocus = document.activeElement;
    }
    detachListeners();
    clearDom();

    const reduced = Boolean(reducedMotion) || prefersReducedMotion();
    const safe = Boolean(trace.safe);
    const label = sampleName ? String(sampleName) : "Custom state";
    const titleId = "verdict-receipt-title";

    veilEl = document.createElement("div");
    veilEl.className = `veil verdict-veil${reduced ? " is-reduced" : ""}`;
    veilEl.setAttribute("aria-hidden", "true");
    veilEl.addEventListener("click", () => requestClose());

    modalEl = document.createElement("div");
    modalEl.className = `doc-modal verdict-modal${reduced ? " is-reduced" : ""}`;
    modalEl.style.setProperty("--doc-w", "460px");

    const stampClass = [
      "stamp",
      safe ? "" : "stamp--red",
      "verdict-stamp",
      reduced ? "" : "stamp-in",
    ]
      .filter(Boolean)
      .join(" ");

    const stampRot = safe ? "-8deg" : "6deg";
    const stampText = safe
      ? `SAFE<small>STATE VERIFIED</small>`
      : `UNSAFE<small>DEADLOCK RISK</small>`;

    const receiptClass = `paper paper--cream zigzag-bottom verdict-receipt${reduced ? "" : " thump"}`;

    modalEl.innerHTML = `
      <div class="verdict-wrap">
        <article class="${receiptClass}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
          <header class="verdict-head">
            <h2 id="${titleId}" class="verdict-title">Vault · Banker's Algorithm</h2>
            <p class="verdict-sub">Safety check receipt · ${escapeHtml(label)}</p>
            <div class="verdict-meta">
              <div class="verdict-meta-item">
                <span class="form-label">Passes</span>
                <span class="verdict-meta-val num">${trace.passes}</span>
              </div>
              <div class="verdict-meta-item">
                <span class="form-label">Processes</span>
                <span class="verdict-meta-val num">${model.n}</span>
              </div>
              <div class="verdict-meta-item">
                <span class="form-label">Resources</span>
                <span class="verdict-meta-val num">${model.m}</span>
              </div>
            </div>
          </header>

          <div class="verdict-body paper-scroll">
            <section class="verdict-section verdict-section--first verdict-seq-block">
              <div class="form-label">${safe ? "Safe sequence" : "Served before getting stuck"}</div>
              ${renderSequence(trace.sequence)}
              <div class="${stampClass}" style="--stamp-rot:${stampRot}" aria-label="${safe ? "Safe: state verified" : "Unsafe: deadlock risk"}">${stampText}</div>
            </section>

            <section class="verdict-section">
              <div class="form-label">${safe ? "Final Work (vault)" : "Work left in the vault"}</div>
              ${renderWorkRows(trace.finalWork, model.m)}
            </section>

            ${safe ? "" : renderStuckRows(trace.stuck)}

            <section class="verdict-section">
              <p class="verdict-explain">${safe ? EXPLAIN_SAFE : EXPLAIN_UNSAFE}</p>
            </section>
          </div>

          <footer class="verdict-actions">
            <button type="button" class="verdict-btn verdict-btn--primary" data-verdict-action="close">Back to the vault</button>
            <button type="button" class="verdict-btn" data-verdict-action="trace">See the trace</button>
            <button type="button" class="verdict-btn" data-verdict-action="replay">Replay</button>
          </footer>
        </article>
      </div>
    `;

    const primaryBtn = modalEl.querySelector('[data-verdict-action="close"]');
    const traceBtn = modalEl.querySelector('[data-verdict-action="trace"]');
    const replayBtn = modalEl.querySelector('[data-verdict-action="replay"]');

    primaryBtn?.addEventListener("click", () => requestClose());
    traceBtn?.addEventListener("click", () => handlers.onOpenTrace?.());
    replayBtn?.addEventListener("click", () => handlers.onReplay?.());

    root.appendChild(veilEl);
    root.appendChild(modalEl);

    open = true;
    document.addEventListener("keydown", onKeyDown);
    listening = true;

    primaryBtn?.focus({ preventScroll: true });
  }

  function hide() {
    if (!open) return;
    detachListeners();
    clearDom();
    open = false;
    const toRestore = prevFocus;
    prevFocus = null;
    if (toRestore && typeof toRestore.focus === "function" && toRestore.isConnected) {
      toRestore.focus({ preventScroll: true });
    }
  }

  function isOpen() {
    return open;
  }

  return { show, hide, isOpen };
}
