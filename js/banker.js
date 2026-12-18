// Banker's Algorithm: pure functions, no DOM, no imports (runs in the browser and in Node).
//
// Scan convention (documented in README): repeated full passes P0 -> P(n-1). In each pass every
// unfinished process is checked once, in index order; a process that fits is finished immediately
// and Work grows before the next process is checked. Passes repeat until every process has
// finished (safe) or a whole pass finishes nobody (unsafe).
// On the Silberschatz textbook data this gives the safe sequence P1, P3, P4, P0, P2.

export const LIMITS = Object.freeze({
  minProcesses: 2, maxProcesses: 8,
  minResources: 1, maxResources: 4,
  maxValue: 10,      // largest Allocation / Max entry
  maxAvailable: 20,  // largest Available entry
});

const range = (k) => Array.from({ length: k }, (_, i) => i);
const isWhole = (v) => Number.isInteger(v);

/** Need[i][j] = Max[i][j] - Allocation[i][j]. */
export function computeNeed(max, alloc) {
  return max.map((row, i) => row.map((m, j) => m - alloc[i][j]));
}

/**
 * Checks sizes, whole numbers, ranges and Allocation <= Max.
 * input = { n, m, alloc: number[n][m], max: number[n][m], avail: number[m] }
 * Returns { ok, errors: [{ field: "n"|"m"|"alloc"|"max"|"avail", i?, j?, message }] }
 * (i = process index, j = resource index; avail errors have only j.)
 */
export function validate(input) {
  const errors = [];
  const { n, m, alloc, max, avail } = input;
  if (!isWhole(n) || n < LIMITS.minProcesses || n > LIMITS.maxProcesses)
    errors.push({ field: "n", message: `Number of processes must be a whole number from ${LIMITS.minProcesses} to ${LIMITS.maxProcesses}.` });
  if (!isWhole(m) || m < LIMITS.minResources || m > LIMITS.maxResources)
    errors.push({ field: "m", message: `Number of resource types must be a whole number from ${LIMITS.minResources} to ${LIMITS.maxResources}.` });
  if (errors.length) return { ok: false, errors };

  const shapeOk = (mat) => Array.isArray(mat) && mat.length === n && mat.every((r) => Array.isArray(r) && r.length === m);
  if (!shapeOk(alloc)) errors.push({ field: "alloc", message: `Allocation must have ${n} rows of ${m} values.` });
  if (!shapeOk(max)) errors.push({ field: "max", message: `Max must have ${n} rows of ${m} values.` });
  if (!Array.isArray(avail) || avail.length !== m) errors.push({ field: "avail", message: `Available must have ${m} values.` });
  if (errors.length) return { ok: false, errors };

  const cell = (field, i, j, v, hi) => {
    if (!isWhole(v)) { errors.push({ field, i, j, message: "Enter a whole number." }); return false; }
    if (v < 0) { errors.push({ field, i, j, message: "Cannot be negative." }); return false; }
    if (v > hi) { errors.push({ field, i, j, message: `Keep it at ${hi} or less.` }); return false; }
    return true;
  };
  for (const i of range(n)) for (const j of range(m)) {
    const a = cell("alloc", i, j, alloc[i][j], LIMITS.maxValue);
    const x = cell("max", i, j, max[i][j], LIMITS.maxValue);
    if (a && x && alloc[i][j] > max[i][j])
      errors.push({ field: "alloc", i, j, message: `P${i} already holds ${alloc[i][j]} but its Max is only ${max[i][j]}. Allocation cannot be more than Max.` });
  }
  for (const j of range(m)) {
    if (!isWhole(avail[j])) errors.push({ field: "avail", j, message: "Enter a whole number." });
    else if (avail[j] < 0) errors.push({ field: "avail", j, message: "Cannot be negative." });
    else if (avail[j] > LIMITS.maxAvailable) errors.push({ field: "avail", j, message: `Keep it at ${LIMITS.maxAvailable} or less.` });
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Runs the safety algorithm and records every check as a step.
 * input = { n, m, alloc, max, avail } (call validate first).
 *
 * Returns {
 *   n, m, need: number[n][m],
 *   steps: Step[],
 *   safe: boolean,
 *   sequence: number[],     // process ids in the order they finished
 *   finalWork: number[m],
 *   finish: boolean[n],     // final Finish vector
 *   stuck: [{ pid, short: [{ resource, need, work, short }] }],  // only unfinished processes, only resources they are short of
 *   passes: number,
 * }
 * Step = {
 *   i,                      // step number, 0-based
 *   pass,                   // 1-based pass number
 *   pid,                    // process checked
 *   needRow: number[m], allocRow: number[m],
 *   workBefore: number[m],
 *   perResource: [{ resource, need, work, ok }],  // need <= work per resource
 *   fits: boolean,          // every resource ok
 *   workAfter: number[m],   // workBefore + allocRow if fits, else workBefore
 *   finish: boolean[n],     // Finish vector after this step
 *   sequenceSoFar: number[],
 * }
 */
export function safetyTrace(input) {
  const { n, m, alloc, max, avail } = input;
  const need = computeNeed(max, alloc);
  let work = avail.slice();
  const finish = new Array(n).fill(false);
  const sequence = [];
  const steps = [];
  let pass = 0;

  for (;;) {
    pass += 1;
    let progressed = false;
    for (let pid = 0; pid < n; pid++) {
      if (finish[pid]) continue;
      const workBefore = work.slice();
      const perResource = need[pid].map((nd, j) => ({ resource: j, need: nd, work: work[j], ok: nd <= work[j] }));
      const fits = perResource.every((r) => r.ok);
      if (fits) {
        work = work.map((w, j) => w + alloc[pid][j]);
        finish[pid] = true;
        sequence.push(pid);
        progressed = true;
      }
      steps.push({
        i: steps.length, pass, pid,
        needRow: need[pid].slice(), allocRow: alloc[pid].slice(),
        workBefore, perResource, fits,
        workAfter: work.slice(), finish: finish.slice(), sequenceSoFar: sequence.slice(),
      });
    }
    if (finish.every(Boolean) || !progressed) break;
  }

  const stuck = [];
  for (let pid = 0; pid < n; pid++) {
    if (finish[pid]) continue;
    const short = need[pid]
      .map((nd, j) => ({ resource: j, need: nd, work: work[j], short: Math.max(0, nd - work[j]) }))
      .filter((s) => s.short > 0);
    stuck.push({ pid, short });
  }

  return { n, m, need, steps, safe: finish.every(Boolean), sequence, finalWork: work, finish: finish.slice(), stuck, passes: pass };
}

/**
 * Resource-request algorithm: can process pid be given `request` right now?
 * Returns {
 *   granted: boolean,
 *   reason: "exceeds-need" | "must-wait" | "unsafe" | "safe",
 *   message: string,                 // plain-English explanation
 *   checks: [{ name, ok, detail }],  // Request <= Need, Request <= Available, then the safety check
 *   after: { alloc, avail, need } | null,  // the pretend state (null if a first check failed)
 *   trace: safetyTrace result | null,      // safety run on the pretend state
 * }
 */
export function requestCheck(input, pid, request) {
  const { n, m, alloc, max, avail } = input;
  const need = computeNeed(max, alloc);
  const leq = (a, b) => a.every((v, j) => v <= b[j]);
  const fmt = (v) => v.join(", ");
  const checks = [];

  const c1 = leq(request, need[pid]);
  checks.push({ name: "Request <= Need", ok: c1, detail: `(${fmt(request)}) vs Need (${fmt(need[pid])})` });
  if (!c1) return { granted: false, reason: "exceeds-need", message: `P${pid} is asking for more than it declared it would ever need. That is an error, so the request is refused.`, checks, after: null, trace: null };

  const c2 = leq(request, avail);
  checks.push({ name: "Request <= Available", ok: c2, detail: `(${fmt(request)}) vs Available (${fmt(avail)})` });
  if (!c2) return { granted: false, reason: "must-wait", message: `The vault does not have that much right now, so P${pid} has to wait.`, checks, after: null, trace: null };

  const newAlloc = alloc.map((row, i) => (i === pid ? row.map((v, j) => v + request[j]) : row.slice()));
  const newAvail = avail.map((v, j) => v - request[j]);
  const trace = safetyTrace({ n, m, alloc: newAlloc, max, avail: newAvail });
  checks.push({ name: "Still safe after lending?", ok: trace.safe, detail: trace.safe ? `Safe sequence: ${trace.sequence.map((p) => "P" + p).join(", ")}` : "No safe sequence exists" });
  const after = { alloc: newAlloc, avail: newAvail, need: computeNeed(max, newAlloc) };
  return trace.safe
    ? { granted: true, reason: "safe", message: `Lending it keeps the system safe, so P${pid} gets it.`, checks, after, trace }
    : { granted: false, reason: "unsafe", message: `Lending it would leave no safe order, so P${pid} must wait even though the vault has enough.`, checks, after, trace };
}
