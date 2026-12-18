// Generates and downloads a comprehensive multi-page project PDF dossier
// covering the live simulation state, matrices, trace, requests, guide, samples,
// architecture, test coverage, team members, and deployment links.

import { computeNeed, safetyTrace, requestCheck } from "./banker.js";
import { SAMPLES } from "./samples.js";
import { RESOURCES } from "./theme.js";

const JSPDF_CDN = "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/+esm";

const PROJECT_META = {
  title: "Vault - Banker's Algorithm Simulator",
  subtitle: "Deadlock Avoidance Visual Studio · OS Visual Lab (Group G6)",
  teamName: "Team Bro X Code",
  members: [
    { name: "Khushi", part: "Algorithm + tests" },
    { name: "Krish Prajapat", part: "3D scene" },
    { name: "Kratika Dugaya", part: "UI panels" },
    { name: "Mayur", part: "Deck + README" },
  ],
  links: {
    live: "https://khushichouhan22.github.io/bankers-vault/",
    deck: "https://khushichouhan22.github.io/bankers-vault/deck/",
    repo: "https://github.com/khushichouhan22/bankers-vault",
  },
};

const C = {
  forest: [31, 111, 92],
  ink: [35, 51, 45],
  muted: [85, 102, 95],
  cream: [246, 239, 220],
  paper: [251, 248, 239],
  mint: [231, 242, 232],
  rule: [195, 214, 206],
  ok: [44, 122, 75],
  okBg: [231, 245, 235],
  bad: [184, 57, 42],
  badBg: [252, 236, 234],
  white: [255, 255, 255],
};

function sanitize(text) {
  return String(text ?? "")
    .replaceAll("→", "->")
    .replaceAll("≤", "<=")
    .replaceAll("≠", "!=")
    .replaceAll("−", "-")
    .replaceAll("×", "x")
    .replaceAll("✓", "OK")
    .replaceAll("’", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"');
}

async function fetchImageAsDataUrl(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function getImageAspect(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width && img.height ? img.width / img.height : 16 / 9);
    img.onerror = () => resolve(16 / 9);
    img.src = dataUrl;
  });
}

function makePdfHelpers(doc) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 16;

  function ensureSpace(needed) {
    if (y + needed <= pageH - 16) return;
    doc.addPage();
    y = 16;
  }

  function sectionHeader(eyebrow, title) {
    ensureSpace(34);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...C.forest);
    doc.text(sanitize(eyebrow).toUpperCase(), margin, y);
    y += 4.5;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...C.ink);
    doc.text(sanitize(title), margin, y);
    y += 2;

    doc.setDrawColor(...C.forest);
    doc.setLineWidth(0.4);
    doc.line(margin, y, pageW - margin, y);
    y += 5;
  }

  function drawParagraph(text, { size = 9.5, color = C.ink, bold = false, indent = 0, gap = 3 } = {}) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(sanitize(text), contentW - indent);
    const lineH = size * 0.44;
    ensureSpace(lines.length * lineH + gap);
    doc.text(lines, margin + indent, y);
    y += lines.length * lineH + gap;
  }

  function drawCallout(title, lines, { bg = C.paper, border = C.forest, titleColor = C.forest } = {}) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const wrapped = lines.flatMap((line) => doc.splitTextToSize(sanitize(line), contentW - 8));
    const boxH = 8 + wrapped.length * 4.2 + 3;
    ensureSpace(boxH + 3);

    doc.setFillColor(...bg);
    doc.setDrawColor(...border);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, y, contentW, boxH, 1.5, 1.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...titleColor);
    doc.text(sanitize(title), margin + 4, y + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...C.ink);
    let cy = y + 10.2;
    for (const ln of wrapped) {
      doc.text(ln, margin + 4, cy);
      cy += 4.2;
    }
    y += boxH + 4;
  }

  function drawTable(headers, rows, colWidths, { rowH = 6.2, fontSize = 8.2 } = {}) {
    const totalW = colWidths.reduce((a, b) => a + b, 0);
    const lineH = fontSize * 0.43;
    const drawHead = () => {
      doc.setFillColor(...C.cream);
      doc.setDrawColor(...C.forest);
      doc.setLineWidth(0.3);
      doc.rect(margin, y, totalW, rowH + 0.8, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(fontSize);
      doc.setTextColor(...C.forest);
      let x = margin;
      headers.forEach((h, idx) => {
        doc.text(sanitize(h), x + 2, y + 4.5);
        x += colWidths[idx];
      });
      y += rowH + 0.8;
    };

    ensureSpace(rowH * 2 + 2);
    drawHead();

    rows.forEach((row, rIdx) => {
      const cellLines = row.map((cell, cIdx) => {
        const text = typeof cell === "object" && cell !== null ? cell.text : cell;
        const bold = typeof cell === "object" && cell !== null ? Boolean(cell.bold) : cIdx === 0;
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(fontSize);
        return doc.splitTextToSize(sanitize(text), colWidths[cIdx] - 4);
      });
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const actualH = Math.max(rowH, maxLines * lineH + 2.6);

      if (y + actualH > pageH - 16) {
        doc.addPage();
        y = 16;
        drawHead();
      }
      doc.setFillColor(...(rIdx % 2 === 0 ? C.white : C.paper));
      doc.setDrawColor(...C.rule);
      doc.setLineWidth(0.2);
      doc.rect(margin, y, totalW, actualH, "FD");

      let x = margin;
      row.forEach((cell, cIdx) => {
        const color = typeof cell === "object" && cell !== null && cell.color ? cell.color : C.ink;
        const bold = typeof cell === "object" && cell !== null ? Boolean(cell.bold) : cIdx === 0;
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(fontSize);
        doc.setTextColor(...color);
        let ty = y + 4.2;
        for (const ln of cellLines[cIdx]) {
          doc.text(ln, x + 2, ty);
          ty += lineH;
        }
        x += colWidths[cIdx];
      });
      y += actualH;
    });
    y += 4;
  }

  return {
    pageW,
    pageH,
    margin,
    contentW,
    getY: () => y,
    setY: (next) => { y = next; },
    ensureSpace,
    sectionHeader,
    drawParagraph,
    drawCallout,
    drawTable,
  };
}

function formatMatrixTableData(model) {
  const need = computeNeed(model.max, model.alloc);
  const letters = RESOURCES.slice(0, model.m).map((r) => r.letter).join(" ");
  const headers = [
    "Proc",
    `Allocation (${letters})`,
    `Max (${letters})`,
    `Need (${letters})`,
  ];
  const rows = Array.from({ length: model.n }, (_, i) => [
    `P${i}`,
    model.alloc[i].join("   "),
    model.max[i].join("   "),
    need[i].join("   "),
  ]);
  const widths = [24, 52, 52, 54];
  return { headers, rows, widths, need };
}

function drawCoverAndOverview(h, doc, { model, trace, sampleName, stepIdx, snapshotUrl, aspect }) {
  const { margin, contentW } = h;
  let y = 14;

  // Forest-green title banner
  doc.setFillColor(...C.forest);
  doc.roundedRect(margin, y, contentW, 28, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...C.mint);
  doc.text("OS VISUAL LAB · GROUP G6 · COMPLETE PROJECT DOSSIER", margin + 6, y + 7);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...C.white);
  doc.text(sanitize(PROJECT_META.title), margin + 6, y + 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...C.mint);
  doc.text(sanitize(PROJECT_META.subtitle), margin + 6, y + 23);
  y += 33;
  h.setY(y);

  // Team & Links summary table
  h.sectionHeader("Project Identity", `${PROJECT_META.teamName} & Deployment Links`);
  h.drawTable(
    ["Member", "Contribution", "Project Link", "URL"],
    [
      [PROJECT_META.members[0].name, PROJECT_META.members[0].part, "Live Simulator", PROJECT_META.links.live],
      [PROJECT_META.members[1].name, PROJECT_META.members[1].part, "Pitch Deck", PROJECT_META.links.deck],
      [PROJECT_META.members[2].name, PROJECT_META.members[2].part, "GitHub Repo", PROJECT_META.links.repo],
      [PROJECT_META.members[3].name, PROJECT_META.members[3].part, "Generated", new Date().toLocaleString()],
    ],
    [34, 38, 30, 80],
    { rowH: 6.4, fontSize: 8 }
  );

  // Snapshot card
  if (snapshotUrl) {
    h.sectionHeader("Visual Simulator", `Active View (${sampleName || "Custom"}, Step ${stepIdx} of ${trace.steps.length})`);
    const imgW = contentW;
    const imgH = Math.min(82, imgW / Math.max(1.2, Math.min(2.4, aspect)));
    h.ensureSpace(imgH + 6);
    const cy = h.getY();
    doc.setDrawColor(...C.forest);
    doc.setLineWidth(0.35);
    doc.rect(margin, cy, imgW, imgH);
    try {
      doc.addImage(snapshotUrl, "JPEG", margin + 0.5, cy + 0.5, imgW - 1, imgH - 1);
    } catch {
      // Fallback safely if image decoding fails
    }
    h.setY(cy + imgH + 6);
  }
}

function drawCurrentStateSection(h, { model, trace, sampleName, reqPid, reqVec }) {
  h.sectionHeader("Current State", `Matrices & Available Resources (${sampleName || "Custom"} · ${model.n}x${model.m})`);

  const availDesc = RESOURCES.slice(0, model.m)
    .map((r, j) => `${r.letter} (${r.name}): ${model.avail[j]}`)
    .join("   |   ");
  h.drawParagraph(`Available (Vault): ${availDesc}`, { bold: true, size: 9.5, gap: 4 });

  const { headers, rows, widths } = formatMatrixTableData(model);
  h.drawTable(headers, rows, widths);

  // Verdict callout
  const seqText = trace.sequence.map((p) => `P${p}`).join(" -> ") || "None";
  const workText = trace.finalWork.join(", ");
  if (trace.safe) {
    h.drawCallout(
      "VERDICT: SAFE STATE",
      [
        `Safe Sequence: ${seqText}`,
        `Final Work (Vault): [${workText}] after ${trace.passes} pass${trace.passes === 1 ? "" : "es"}.`,
        `All ${model.n} processes can borrow what they still need, finish, and return held resources.`,
      ],
      { bg: C.okBg, border: C.ok, titleColor: C.ok }
    );
  } else {
    const stuckLines = trace.stuck.map((item) => {
      const shorts = item.short
        .map((s) => `${s.short} ${RESOURCES[s.resource].letter} (${RESOURCES[s.resource].name})`)
        .join(", ");
      return `- P${item.pid} cannot finish; short of: ${shorts}`;
    });
    h.drawCallout(
      "VERDICT: UNSAFE STATE",
      [
        `Served before stopping: ${seqText}`,
        `Final Work reached: [${workText}] (${trace.passes} pass${trace.passes === 1 ? "" : "es"}).`,
        ...stuckLines,
        "Note: Unsafe != Deadlock; the bank cannot guarantee every process finishes if all demand full Max.",
      ],
      { bg: C.badBg, border: C.bad, titleColor: C.bad }
    );
  }

  // Trace table
  h.sectionHeader("Safety Trace", `Step-by-Step Algorithm Execution (${trace.steps.length} checks)`);
  const traceRows = trace.steps.map((st) => [
    String(st.i + 1),
    String(st.pass),
    `P${st.pid}`,
    st.needRow.join(" · "),
    st.workBefore.join(" · "),
    {
      text: st.fits ? "FITS (OK)" : "WAIT",
      color: st.fits ? C.ok : C.bad,
      bold: true,
    },
    st.fits ? st.workAfter.join(" · ") : "-",
  ]);
  h.drawTable(
    ["Step", "Pass", "Proc", "Need", "Work Before", "Check", "Work After"],
    traceRows,
    [13, 14, 16, 33, 35, 28, 43],
    { rowH: 5.8, fontSize: 8 }
  );

  // Live Resource Request check
  const safePid = Math.max(0, Math.min(model.n - 1, Number(reqPid) || 0));
  const safeVec = Array.from({ length: model.m }, (_, j) => Math.max(0, Math.floor(Number(reqVec?.[j]) || 0)));
  const reqRes = requestCheck(model, safePid, safeVec);
  h.sectionHeader("Resource Request", `Live Request Check: P${safePid} asks (${safeVec.join(", ")})`);
  h.drawCallout(
    `REQUEST RESULT: ${reqRes.granted ? "GRANTED (SAFE)" : `DENIED (${reqRes.reason.toUpperCase()})`}`,
    [
      reqRes.message,
      ...reqRes.checks.map((c) => `- ${c.name}: ${c.ok ? "PASS" : "FAIL"} (${c.detail})`),
    ],
    {
      bg: reqRes.granted ? C.okBg : C.badBg,
      border: reqRes.granted ? C.ok : C.bad,
      titleColor: reqRes.granted ? C.ok : C.bad,
    }
  );
}

function drawSamplesAndCasesSection(h) {
  h.sectionHeader("Verified Cases", "Built-in Sample Scenarios & Textbook Request Checks");

  const sampleRows = SAMPLES.map((s) => {
    const tr = safetyTrace(s);
    const seq = tr.sequence.map((p) => `P${p}`).join("->");
    return [
      s.name,
      `${s.n}x${s.m}`,
      `[${s.avail.join(", ")}]`,
      { text: tr.safe ? "SAFE" : "UNSAFE", color: tr.safe ? C.ok : C.bad, bold: true },
      tr.safe ? `${seq} (Work [${tr.finalWork.join(",")}])` : `Served ${seq}; stuck ${tr.stuck.map((x) => "P" + x.pid).join(",")}`,
    ];
  });
  h.drawTable(
    ["Sample", "Size", "Available", "Result", "Sequence / Outcome"],
    sampleRows,
    [42, 14, 24, 20, 82],
    { rowH: 6.4, fontSize: 8 }
  );

  const tb = SAMPLES[0];
  const reqCases = [
    { label: "P1 asks (1, 0, 2)", model: tb, pid: 1, vec: [1, 0, 2] },
    { label: "P4 asks (3, 3, 0)", model: tb, pid: 4, vec: [3, 3, 0] },
    { label: "P0 asks (0, 2, 0)", model: tb, pid: 0, vec: [0, 2, 0] },
    { label: "P0 asks (8, 0, 0)", model: tb, pid: 0, vec: [8, 0, 0] },
    { label: "P1 asks (1, 0, 0) w/ Avail [0,0,0]", model: { ...tb, avail: [0, 0, 0] }, pid: 1, vec: [1, 0, 0] },
  ];
  const reqRows = reqCases.map((rc) => {
    const res = requestCheck(rc.model, rc.pid, rc.vec);
    return [
      rc.label,
      { text: res.granted ? "GRANTED" : "DENIED", color: res.granted ? C.ok : C.bad, bold: true },
      res.reason,
      res.granted ? res.trace.sequence.map((p) => `P${p}`).join(" -> ") : res.message,
    ];
  });
  h.drawTable(
    ["Textbook Request Case", "Outcome", "Reason", "Detail"],
    reqRows,
    [54, 22, 26, 80],
    { rowH: 6.4, fontSize: 7.8 }
  );
}

function drawGuideAndArchitectureSection(h) {
  h.sectionHeader("Concept Guide", "Bank Analogy & Algorithm Rules");
  h.drawCallout(
    "The Bank Analogy",
    [
      "- Vault = Available / Work (free valuables currently on hand in the bank).",
      "- Locker (P0..P(n-1)) = Process holding allocated resources and waiting to complete.",
      "- Solid items = Allocation (resources the process currently holds).",
      "- Dashed ghost items = Need = Max - Allocation (what it may still borrow).",
      "- Banker's Rule: Lend only if everyone can still finish in at least one safe sequence.",
    ],
    { bg: C.paper, border: C.forest }
  );
  h.drawCallout(
    "Safety & Resource-Request Algorithms",
    [
      "1. Initialize Work = Available and Finish[i] = false for all processes.",
      "2. Scan P0 -> P(n-1) in order for an unfinished process with Need[i] <= Work.",
      "3. Pretend to lend and reclaim: Work = Work + Allocation[i], Finish[i] = true.",
      "4. Repeat passes until all Finish[i] = true (SAFE) or a full pass finishes nobody (UNSAFE).",
      "Resource Request(Pi, Req): Verify Req <= Need[i], then Req <= Available, then run Safety Check on pretend state.",
    ],
    { bg: C.cream, border: C.forest }
  );

  h.sectionHeader("Architecture & Tests", "Implementation Overview & Verification");
  h.drawTable(
    ["Component / Layer", "Technology / File", "Responsibility"],
    [
      ["Algorithm Engine", "js/banker.js", "Pure computeNeed, validate, safetyTrace, requestCheck (zero DOM/deps)"],
      ["3D Bank & Shaders", "Three.js 0.170 + js/scene.js, gouache.js", "Painted gouache 3D vault, lockers, clerk animation, 2D fallback"],
      ["Motion & Panels", "GSAP 3.12 + js/ui.js, ui-sheets.js", "Teller slip controls, Inputs/Trace/Request/Guide sheets, SAFE receipt"],
      ["Pitch Deck", "deck/index.html, deck.js, deck.css", "6-slide interactive presentation with live banker.js traces"],
      ["Unit Test Suite", "tests/banker.test.mjs", "21 / 21 automated tests pass (matrix math, validation, traces, requests)"],
      ["Static Hosting", "GitHub Pages (main / root)", "Zero build step; relative ES modules served via scripts/serve.mjs or Pages"],
    ],
    [38, 56, 88],
    { rowH: 6.4, fontSize: 7.8 }
  );
}

/**
 * Generates and downloads a complete multi-page PDF of the Banker's Vault project.
 * @param {object} opts
 * @param {object} [opts.state] Current simulator state (falls back to SAMPLES[0])
 * @param {object} [opts.scene] Scene controller supporting captureImage()
 */
export async function downloadProjectPdf({ state, scene } = {}) {
  const { jsPDF } = await import(JSPDF_CDN);
  const model = state?.model || SAMPLES[0];
  const trace = state?.trace || safetyTrace(model);
  const sampleName = state?.sampleName || SAMPLES[0].name;
  const stepIdx = state?.k ?? trace.steps.length;
  const reqPid = state?.reqPid ?? 1;
  const reqVec = state?.reqVec ?? [1, 0, 2];

  const snapshotUrl =
    scene?.captureImage?.() ||
    (await fetchImageAsDataUrl(new URL("../deck/img/step3.jpg", import.meta.url).href));
  const aspect = snapshotUrl ? await getImageAspect(snapshotUrl) : 16 / 9;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const h = makePdfHelpers(doc);

  drawCoverAndOverview(h, doc, { model, trace, sampleName, stepIdx, snapshotUrl, aspect });
  drawCurrentStateSection(h, { model, trace, sampleName, reqPid, reqVec });
  drawSamplesAndCasesSection(h);
  drawGuideAndArchitectureSection(h);

  // Add footer page numbers to all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.rule);
    doc.setLineWidth(0.2);
    doc.line(h.margin, h.pageH - 11, h.pageW - h.margin, h.pageH - 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...C.muted);
    doc.text(
      "Vault · Banker's Algorithm Simulator · Team Bro X Code (Khushi, Krish Prajapat, Kratika Dugaya, Mayur)",
      h.margin,
      h.pageH - 6.5
    );
    doc.text(`Page ${p} of ${totalPages}`, h.pageW - h.margin, h.pageH - 6.5, { align: "right" });
  }

  doc.save("bankers-vault-project.pdf");
}
