import gsap from "gsap";
import { computeNeed, safetyTrace, requestCheck } from "../js/banker.js";
import { SAMPLES } from "../js/samples.js";
import { RESOURCES, RESOURCE_ICON } from "../js/theme.js";
import { downloadProjectPdf } from "../js/project-pdf.js";

const TEAM = [
  { name: "Khushi", roll: "—", part: "Algorithm + tests" },
  { name: "Krish Prajapat", roll: "—", part: "3D scene" },
  { name: "Kratika Dugaya", roll: "—", part: "UI panels" },
  { name: "Mayur", roll: "—", part: "Deck + README" },
];

const LINKS = {
  live: "https://khushichouhan22.github.io/bankers-vault/",
  repo: "https://github.com/khushichouhan22/bankers-vault",
};

const STAGE_W = 1920;
const STAGE_H = 1080;

const stage = document.getElementById("stage");
const slides = Array.from(document.querySelectorAll(".slide"));
const tabsNav = document.getElementById("deckTabs");
const TOTAL = slides.length;

const params = new URLSearchParams(location.search);
const reducedMotion =
  params.get("still") === "1" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let currentSlide = getInitialSlide();
let activeEntrance = null;
let activeTransition = null;

// ------------------------------------------------------------------ Stage scaling
function fitStage() {
  const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}

window.addEventListener("resize", fitStage);
fitStage();

// ------------------------------------------------------------------ Populate dynamic slides
function buildSlide2() {
  const container = document.getElementById("s2Rows");
  const iconStrip = RESOURCES.map(
    (r) => `<span class="s2-res-chip">${RESOURCE_ICON[r.key]}<span>${r.name}</span></span>`
  ).join("");

  const rows = [
    ["Process", `<span style="white-space:nowrap">Locker (<span class="num">P0 … P(n−1)</span>)</span>`],
    ["Resource type", `<div class="s2-icons-row">${iconStrip}</div>`],
    ["Available", "The vault (free stock ready to lend)"],
    ["Allocation", "What a locker already holds"],
    ["Max", "Its credit limit"],
    [`<span class="num">Need = Max − Allocation</span>`, "What it may still ask for"],
  ];

  container.innerHTML = rows
    .map(
      ([term, meaning]) => `
      <div class="s2-row">
        <div class="s2-term">${term}</div>
        <div class="s2-meaning">${meaning}</div>
      </div>`
    )
    .join("");
}

let s3TraceData = null;
function buildSlide3() {
  const sample = SAMPLES[0];
  s3TraceData = safetyTrace(sample);

  const workPanel = document.getElementById("s3WorkPanel");
  workPanel.innerHTML =
    `<span class="form-label" style="margin-right:4px">WORK</span>` +
    sample.avail
      .map(
        (val, j) => `
        <div class="s3-work-item">
          ${RESOURCE_ICON[RESOURCES[j].key]}
          <span class="s3-work-val num" data-work-idx="${j}">${val}</span>
        </div>`
      )
      .join("");

  const finishBar = document.getElementById("s3FinishBar");
  finishBar.innerHTML =
    `<span class="form-label" style="margin-right:6px">FINISH</span>` +
    Array.from({ length: sample.n }, (_, i) =>
      `<div class="s3-finish-pill num" data-finish-pid="${i}">
        <span class="s3-finish-box"></span>
        <span>P${i}</span>
      </div>`
    ).join("");

  const table = document.getElementById("s3TraceTable");
  const head = `
    <div class="s3-trow s3-trow--head">
      <span>Step</span>
      <span>Process</span>
      <span>Need</span>
      <span>Work</span>
      <span>Check</span>
      <span>Work after</span>
    </div>`;

  const body = s3TraceData.steps
    .map(
      (st) => `
      <div class="s3-trow num" data-step-row="${st.i}">
        <span>${st.i + 1}</span>
        <span><b>P${st.pid}</b> <small style="color:var(--pp-ink-2)">(pass ${st.pass})</small></span>
        <span>${st.needRow.join(" · ")}</span>
        <span>${st.workBefore.join(" · ")}</span>
        <span>
          <span class="s3-badge ${st.fits ? "s3-badge--fits" : "s3-badge--wait"}">
            ${st.fits ? "FITS" : "WAIT"}
          </span>
        </span>
        <span>${st.fits ? st.workAfter.join(" · ") : "—"}</span>
      </div>`
    )
    .join("");

  table.innerHTML = head + body;

  const need = computeNeed(sample.max, sample.alloc);
  const needBox = document.getElementById("s3NeedBox");
  const needCols = sample.avail
    .map((_, j) => `<th><span class="s3-need-th">${RESOURCE_ICON[RESOURCES[j].key]}<span>${RESOURCES[j].letter}</span></span></th>`)
    .join("");
  const needRows = need
    .map(
      (row, i) => `
      <tr>
        <td class="s3-need-pid">P${i}</td>
        ${row.map((v) => `<td>${v}</td>`).join("")}
      </tr>`
    )
    .join("");
  needBox.innerHTML = `
    <div class="s3-need-head">
      <span class="form-label">NEED = MAX − ALLOCATION</span>
      <span class="s3-need-sub">Textbook sample</span>
    </div>
    <table class="s3-need-table num">
      <thead><tr><th>Proc</th>${needCols}</tr></thead>
      <tbody>${needRows}</tbody>
    </table>`;
}

function resetSlide3Dom() {
  const sample = SAMPLES[0];
  document.querySelectorAll("[data-work-idx]").forEach((el) => {
    const idx = Number(el.dataset.workIdx);
    el.textContent = String(sample.avail[idx]);
  });
  document.querySelectorAll("[data-finish-pid]").forEach((el) => {
    el.classList.remove("is-done");
    el.querySelector(".s3-finish-box").textContent = "";
  });
  document.querySelectorAll("[data-step-row]").forEach((row) => {
    row.classList.remove("is-current");
    gsap.set(row, { opacity: 0.22 });
    const badge = row.querySelector(".s3-badge");
    if (badge) gsap.set(badge, { opacity: 0, scale: 1.5 });
  });
  document.getElementById("s3SeqChips").textContent = "—";
  gsap.set("#s3SafeStamp", { opacity: 0, scale: 1.8 });
}

function finalizeSlide3Dom() {
  const trace = s3TraceData;
  document.querySelectorAll("[data-work-idx]").forEach((el) => {
    const idx = Number(el.dataset.workIdx);
    el.textContent = String(trace.finalWork[idx]);
  });
  document.querySelectorAll("[data-finish-pid]").forEach((el) => {
    el.classList.add("is-done");
    el.querySelector(".s3-finish-box").textContent = "✓";
  });
  document.querySelectorAll("[data-step-row]").forEach((row) => {
    row.classList.remove("is-current");
    gsap.set(row, { opacity: 1 });
    const badge = row.querySelector(".s3-badge");
    if (badge) gsap.set(badge, { opacity: 1, scale: 1 });
  });
  document.getElementById("s3SeqChips").textContent = trace.sequence.map((p) => `P${p}`).join(" → ");
  gsap.set("#s3SafeStamp", { opacity: 0.92, scale: 1 });
}

function formatShortages(stuck) {
  return stuck
    .map((item) => {
      const parts = item.short.map((s) => {
        const res = RESOURCES[s.resource];
        return `${s.short} ${s.short === 1 ? res.one : res.many}`;
      });
      return `<li><b>P${item.pid}</b> short ${parts.join(", ")}</li>`;
    })
    .join("");
}

function buildSlide5() {
  const receiptsWrap = document.getElementById("s5Receipts");
  const titles = ["Textbook", "Unsafe sample", "Four resource types"];

  receiptsWrap.innerHTML = SAMPLES.map((sample, idx) => {
    const trace = safetyTrace(sample);
    const seqText = trace.sequence.map((p) => `P${p}`).join(" → ");
    const workText = trace.finalWork.join(" · ");

    const letters = Array.from({ length: sample.m }, (_, j) => RESOURCES[j].letter);
    const thCols = letters.map((l) => `<th>${l}</th>`).join("");
    const matRows = Array.from({ length: sample.n }, (_, i) => `
      <tr>
        <td class="s5-mat-pid">P${i}</td>
        ${sample.alloc[i].map((v) => `<td>${v}</td>`).join("")}
        <td class="s5-mat-sep"></td>
        ${sample.max[i].map((v) => `<td>${v}</td>`).join("")}
      </tr>`).join("");
    const matrixHtml = `
      <div class="s5-mat-box form-box">
        <table class="s5-mat-table num">
          <thead>
            <tr class="s5-mat-group">
              <th></th>
              <th colspan="${sample.m}">Allocation</th>
              <th class="s5-mat-sep"></th>
              <th colspan="${sample.m}">Max</th>
            </tr>
            <tr class="s5-mat-cols">
              <th>Proc</th>
              ${thCols}
              <th class="s5-mat-sep"></th>
              ${thCols}
            </tr>
          </thead>
          <tbody>${matRows}</tbody>
        </table>
        <div class="s5-mat-avail num">
          <span class="form-label">AVAILABLE</span>
          <span>${sample.avail.map((v, j) => `${letters[j]} ${v}`).join(" · ")}</span>
        </div>
      </div>`;

    const availText = sample.avail.join(" · ");
    const metaRow = `
      <div class="s5-rcpt-meta num">
        <span>Start: ${availText}</span>
        <span>${trace.passes} ${trace.passes === 1 ? "pass" : "passes"}</span>
      </div>`;

    const detailHtml = trace.safe
      ? `
        ${matrixHtml}
        ${metaRow}
        <div class="s5-rcpt-block">
          <span class="form-label">SAFE SEQUENCE</span>
          <div class="s5-rcpt-val num">${seqText}</div>
        </div>
        <div class="s5-rcpt-block">
          <span class="form-label">FINAL WORK (VAULT)</span>
          <div class="s5-rcpt-val num">${workText}</div>
        </div>
        <div class="s5-rcpt-note">All <span class="num">${sample.n}</span> lockers finish and repay the vault.</div>`
      : `
        ${matrixHtml}
        ${metaRow}
        <div class="s5-rcpt-block">
          <span class="form-label">SERVED BEFORE STUCK</span>
          <div class="s5-rcpt-val num">${seqText}</div>
        </div>
        <div class="s5-rcpt-block">
          <span class="form-label">STUCK PROCESSES</span>
          <ul class="s5-short-list num">${formatShortages(trace.stuck)}</ul>
        </div>
        <div class="s5-rcpt-note">Unsafe ≠ deadlock: bank cannot guarantee everyone finishes.</div>`;

    return `
      <div class="s5-receipt-shadow">
        <article class="paper paper--cream zigzag-bottom s5-receipt">
          <div class="s5-rcpt-top">
            <div>
              <div class="form-label"><span class="num">${sample.n}</span> PROC · <span class="num">${sample.m}</span> RES</div>
              <h3 class="s5-rcpt-title">${titles[idx]}</h3>
            </div>
            <div class="stamp s5-rcpt-stamp ${trace.safe ? "" : "stamp--red"}" style="--stamp-rot:${trace.safe ? -6 : 5}deg">
              ${trace.safe ? "SAFE" : "UNSAFE"}
            </div>
          </div>
          ${detailHtml}
        </article>
      </div>`;
  }).join("");

  const reqCases = [
    { pid: 1, req: [1, 0, 2] },
    { pid: 4, req: [3, 3, 0] },
    { pid: 0, req: [8, 0, 0] },
  ];

  const reqWrap = document.getElementById("s5Requests");
  reqWrap.innerHTML = reqCases
    .map(({ pid, req }) => {
      const res = requestCheck(SAMPLES[0], pid, req);
      let label = "GRANTED";
      let isOk = true;
      if (!res.granted) {
        isOk = false;
        label = res.reason === "exceeds-need" ? `REFUSED<small>EXCEEDS NEED</small>` : "UNSAFE";
      }
      return `
        <div class="form-box s5-req-card">
          <span class="s5-req-ask num">P${pid} asks (${req.join(",")})</span>
          <span class="stamp s5-req-stamp ${isOk ? "" : "stamp--red"}" style="--stamp-rot:${isOk ? -4 : 4}deg">${label}</span>
        </div>`;
    })
    .join("");
}

function buildSlide6() {
  const tbody = document.getElementById("s6TeamBody");
  tbody.innerHTML = TEAM.map(
    (m) => `
      <tr>
        <td>${m.name}</td>
        <td class="num">${m.roll}</td>
        <td>${m.part}</td>
      </tr>`
  ).join("");

  const linksRow = document.getElementById("s6LinksRow");
  const renderLinkVal = (url) =>
    url
      ? `<a href="${url}" target="_blank" rel="noopener">${url}</a>`
      : `<span class="s6-link-muted">to be added</span>`;

  linksRow.innerHTML = `
    <div class="form-label">LINKS</div>
    <div class="s6-links-grid">
      <div class="s6-link-item">
        <span class="s6-link-key">Live site</span>
        ${renderLinkVal(LINKS.live)}
      </div>
      <div class="s6-link-item">
        <span class="s6-link-key">Repository</span>
        ${renderLinkVal(LINKS.repo)}
      </div>
    </div>`;
  linksRow.hidden = false;
}

function buildTabs() {
  tabsNav.innerHTML = slides
    .map((el) => {
      const num = el.dataset.slide;
      const label = el.dataset.label;
      return `
        <button type="button" class="deck-tab" data-go-slide="${num}" aria-label="Slide ${num}: ${label}">
          <span class="deck-tab-num num">${num}</span>
          <span>${label}</span>
        </button>`;
    })
    .join("");

  tabsNav.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-go-slide]");
    if (!btn) return;
    goToSlide(Number(btn.dataset.goSlide));
  });
}

// ------------------------------------------------------------------ Slide entrance timelines
function createEntranceTimeline(num) {
  const slideEl = slides[num - 1];
  const tl = gsap.timeline({ paused: true });

  if (num === 1) {
    const stamp = slideEl.querySelector(".s1-stamp");
    const card = slideEl.querySelector(".s1-shot-card");
    tl.from(slideEl.querySelectorAll(".s1-badges, .s1-title, .s1-subtitle, .s1-rule, .s1-meta"), {
      y: 22,
      opacity: 0,
      duration: 0.45,
      stagger: 0.08,
      ease: "power2.out",
      clearProps: "transform,opacity",
    })
      .from(card, { y: 30, opacity: 0, duration: 0.5, ease: "power2.out", clearProps: "opacity,y" }, 0.12)
      .fromTo(
        stamp,
        { scale: 1.85, opacity: 0 },
        { scale: 1, opacity: 0.92, duration: 0.36, ease: "power3.out" },
        0.52
      )
      .to(card, { y: 4, duration: 0.1, yoyo: true, repeat: 1, ease: "power1.out" }, 0.65);
  } else if (num === 2) {
    tl.from(slideEl.querySelector(".s2-header"), { y: 18, opacity: 0, duration: 0.4, ease: "power2.out", clearProps: "transform,opacity" })
      .from(slideEl.querySelectorAll(".s2-row"), {
        y: 18,
        opacity: 0,
        duration: 0.35,
        stagger: 0.1,
        ease: "power2.out",
        clearProps: "transform,opacity",
      }, 0.2)
      .from(slideEl.querySelector(".s2-rule-banner"), { y: 16, opacity: 0, duration: 0.4, ease: "power2.out", clearProps: "transform,opacity" }, ">-0.1");
  } else if (num === 3) {
    resetSlide3Dom();
    const steps = s3TraceData.steps;
    const workEls = Array.from(slideEl.querySelectorAll("[data-work-idx]"));
    const workState = SAMPLES[0].avail.slice();

    tl.from(slideEl.querySelectorAll(".s3-passbook, .s3-run-sheet"), {
      y: 22,
      opacity: 0,
      duration: 0.45,
      stagger: 0.08,
      ease: "power2.out",
      clearProps: "transform,opacity",
    });

    let t = 0.6;
    const stepDur = 0.95;

    steps.forEach((st) => {
      const row = slideEl.querySelector(`[data-step-row="${st.i}"]`);
      const badge = row.querySelector(".s3-badge");

      tl.call(() => {
        slideEl.querySelectorAll("[data-step-row]").forEach((r) => r.classList.remove("is-current"));
        row.classList.add("is-current");
      }, null, t);

      tl.to(row, { opacity: 1, duration: 0.22, ease: "power1.out" }, t);
      tl.to(badge, { opacity: 1, scale: 1, duration: 0.26, ease: "power3.out" }, t + 0.16);

      if (st.fits) {
        const fromWork = workState.slice();
        const toWork = st.workAfter.slice();
        workState.splice(0, workState.length, ...toWork);
        const proxy = { p: 0 };

        tl.to(
          proxy,
          {
            p: 1,
            duration: 0.42,
            ease: "power2.out",
            onUpdate: () => {
              workEls.forEach((el, j) => {
                el.textContent = String(Math.round(fromWork[j] + (toWork[j] - fromWork[j]) * proxy.p));
              });
            },
          },
          t + 0.26
        );

        tl.call(() => {
          const pill = slideEl.querySelector(`[data-finish-pid="${st.pid}"]`);
          if (pill) {
            pill.classList.add("is-done");
            pill.querySelector(".s3-finish-box").textContent = "✓";
          }
          document.getElementById("s3SeqChips").textContent = st.sequenceSoFar.map((p) => `P${p}`).join(" → ");
        }, null, t + 0.32);
      }

      t += stepDur;
    });

    tl.call(() => {
      slideEl.querySelectorAll("[data-step-row]").forEach((r) => r.classList.remove("is-current"));
    }, null, t);

    tl.to("#s3SafeStamp", { opacity: 0.92, scale: 1, duration: 0.36, ease: "power3.out" }, t + 0.08);
    tl.eventCallback("onComplete", finalizeSlide3Dom);
  } else if (num === 4) {
    tl.from(slideEl.querySelectorAll(".s4-card"), {
      y: 26,
      opacity: 0,
      duration: 0.45,
      stagger: 0.1,
      ease: "power2.out",
      clearProps: "y,opacity",
    })
      .from(slideEl.querySelectorAll(".s4-checklist li"), {
        x: 16,
        opacity: 0,
        duration: 0.32,
        stagger: 0.07,
        ease: "power2.out",
        clearProps: "transform,opacity",
      }, 0.22)
      .from(slideEl.querySelectorAll(".s4-tick"), {
        scale: 1.6,
        opacity: 0,
        duration: 0.28,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "transform,opacity",
      }, 0.26);
  } else if (num === 5) {
    tl.from(slideEl.querySelectorAll(".s5-receipt-shadow"), {
      y: 36,
      opacity: 0,
      duration: 0.45,
      stagger: 0.12,
      ease: "power2.out",
      clearProps: "transform,opacity",
    })
      .from(slideEl.querySelectorAll(".s5-rcpt-stamp"), {
        scale: 1.8,
        opacity: 0,
        duration: 0.32,
        stagger: 0.14,
        ease: "power3.out",
        clearProps: "scale,opacity",
      }, 0.45)
      .from(slideEl.querySelectorAll(".s5-req-stamp"), {
        scale: 1.8,
        opacity: 0,
        duration: 0.3,
        stagger: 0.18,
        ease: "power3.out",
        clearProps: "scale,opacity",
      }, 0.95);
  } else if (num === 6) {
    tl.from(slideEl.querySelectorAll(".s6-tech-sheet, .s6-team-sheet"), {
      y: 22,
      opacity: 0,
      duration: 0.42,
      stagger: 0.1,
      ease: "power2.out",
      clearProps: "transform,opacity",
    })
      .from(slideEl.querySelectorAll(".s6-stack-item, .s6-team-table tbody tr"), {
        y: 12,
        opacity: 0,
        duration: 0.3,
        stagger: 0.06,
        ease: "power2.out",
        clearProps: "transform,opacity",
      }, 0.24)
      .from(slideEl.querySelector(".s6-q-stamp"), {
        scale: 1.7,
        opacity: 0,
        duration: 0.34,
        ease: "power3.out",
        clearProps: "scale,opacity",
      }, 0.65);
  }

  return tl;
}

// ------------------------------------------------------------------ Navigation & transitions
function getInitialSlide() {
  const q = Number(params.get("slide"));
  if (Number.isInteger(q) && q >= 1 && q <= TOTAL) return q;
  const h = Number(location.hash.replace(/^#/, ""));
  if (Number.isInteger(h) && h >= 1 && h <= TOTAL) return h;
  return 1;
}

function updateChrome(num) {
  tabsNav.querySelectorAll(".deck-tab").forEach((btn) => {
    const active = Number(btn.dataset.goSlide) === num;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-current", active ? "step" : "false");
  });
  stage.dataset.slide = String(num);

  const targetHash = `#${num}`;
  if (location.hash !== targetHash) {
    history.replaceState(null, "", location.pathname + location.search + targetHash);
  }
}

function clearSlideAnimations() {
  if (activeEntrance) {
    activeEntrance.kill();
    activeEntrance = null;
  }
  if (activeTransition) {
    activeTransition.kill();
    activeTransition = null;
  }
}

function showSlideImmediate(num) {
  clearSlideAnimations();
  slides.forEach((el, idx) => {
    const isTarget = idx + 1 === num;
    gsap.set(el, { clearProps: "all" });
    el.classList.toggle("is-active", isTarget);
  });
  currentSlide = num;
  updateChrome(num);

  const tl = createEntranceTimeline(num);
  activeEntrance = tl;
  if (reducedMotion) {
    tl.progress(1);
    if (num === 3) finalizeSlide3Dom();
  } else {
    tl.play(0);
  }
}

function goToSlide(targetNum) {
  const nextNum = Math.max(1, Math.min(TOTAL, targetNum));
  if (nextNum === currentSlide) return;

  const prevEl = slides[currentSlide - 1];
  const nextEl = slides[nextNum - 1];
  currentSlide = nextNum;
  updateChrome(nextNum);

  if (reducedMotion) {
    showSlideImmediate(nextNum);
    return;
  }

  clearSlideAnimations();
  slides.forEach((el) => {
    if (el !== prevEl && el !== nextEl) {
      gsap.set(el, { clearProps: "all" });
      el.classList.remove("is-active");
    }
  });

  prevEl.classList.add("is-active");
  nextEl.classList.add("is-active");

  const tl = gsap.timeline({
    onComplete: () => {
      prevEl.classList.remove("is-active");
      gsap.set(prevEl, { clearProps: "transform,opacity" });
      gsap.set(nextEl, { clearProps: "transform,opacity" });
    },
  });

  // Torn-off pad transition: current sheet slides up and away; next settles from below
  tl.to(
    prevEl,
    { y: -1150, rotation: -1.8, opacity: 0, duration: 0.42, ease: "power2.in" },
    0
  ).fromTo(
    nextEl,
    { y: 110, rotation: 1.4, opacity: 0 },
    { y: 0, rotation: 0, opacity: 1, duration: 0.5, ease: "power3.out" },
    0.1
  );

  activeTransition = tl;
  const entrance = createEntranceTimeline(nextNum);
  activeEntrance = entrance;
  entrance.play(0);
}

// ------------------------------------------------------------------ Input bindings
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
    e.preventDefault();
    goToSlide(currentSlide + 1);
  } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
    e.preventDefault();
    goToSlide(currentSlide - 1);
  } else if (e.key === "Home") {
    e.preventDefault();
    goToSlide(1);
  } else if (e.key === "End") {
    e.preventDefault();
    goToSlide(TOTAL);
  } else if (e.key === "f" || e.key === "F") {
    e.preventDefault();
    toggleFullscreen();
  }
});

document.addEventListener("click", (e) => {
  if (e.target.closest("button, a, #deckTabs")) return;
  const ratio = e.clientX / window.innerWidth;
  if (ratio >= 0.85) goToSlide(currentSlide + 1);
  else if (ratio <= 0.15) goToSlide(currentSlide - 1);
});

window.addEventListener("hashchange", () => {
  const h = Number(location.hash.replace(/^#/, ""));
  if (Number.isInteger(h) && h >= 1 && h <= TOTAL && h !== currentSlide) {
    goToSlide(h);
  }
});

// ------------------------------------------------------------------ Init
buildSlide2();
buildSlide3();
buildSlide5();
buildSlide6();
buildTabs();
showSlideImmediate(currentSlide);

const deckPdfBtn = document.getElementById("btnDeckProjectPdf");
if (deckPdfBtn) {
  deckPdfBtn.addEventListener("click", async () => {
    if (deckPdfBtn.disabled) return;
    const label = deckPdfBtn.querySelector("span");
    const prev = label ? label.textContent : "";
    deckPdfBtn.disabled = true;
    if (label) label.textContent = "Generating PDF…";
    try {
      await downloadProjectPdf();
    } catch (err) {
      console.error("Project PDF generation failed:", err);
    } finally {
      deckPdfBtn.disabled = false;
      if (label) label.textContent = prev || "Project PDF";
    }
  });
}
