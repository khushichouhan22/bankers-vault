// Dependency-free unit tests for js/banker.js and js/samples.js.
// Run from project root: node tests/banker.test.mjs
//
// Scan convention tested: repeated full passes P0 -> P(n-1). Each unfinished process is checked
// in index order; if Need <= Work it finishes immediately and Work grows before the next check.

import assert from "node:assert/strict";
import { LIMITS, computeNeed, validate, safetyTrace, requestCheck } from "../js/banker.js";
import { SAMPLES, blankState } from "../js/samples.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err?.stack || err);
  }
}

const byId = (id) => SAMPLES.find((s) => s.id === id);

// --- 1. computeNeed on textbook data ---
// Max   = [[7,5,3], [3,2,2], [9,0,2], [2,2,2], [4,3,3]]
// Alloc = [[0,1,0], [2,0,0], [3,0,2], [2,1,1], [0,0,2]]
// Need  = [[7,4,3], [1,2,2], [6,0,0], [0,1,1], [4,3,1]]
test("computeNeed on textbook data", () => {
  const tb = byId("textbook");
  assert.deepEqual(computeNeed(tb.max, tb.alloc), [
    [7, 4, 3],
    [1, 2, 2],
    [6, 0, 0],
    [0, 1, 1],
    [4, 3, 1],
  ]);
});

// --- 2. Every SAMPLES entry against its expected object ---
// Hand checks:
// - textbook:
//   Pass 1 (Work 3,3,2): P0(7,4,3) no; P1(1,2,2) yes -> Work 5,3,2; P2(6,0,0) no;
//     P3(0,1,1) yes -> Work 7,4,3; P4(4,3,1) yes -> Work 7,4,5.
//   Pass 2 (Work 7,4,5): P0(7,4,3) yes -> Work 7,5,5; P2(6,0,0) yes -> Work 10,5,7.
//   safe=true, sequence=[1,3,4,0,2], finalWork=[10,5,7].
// - unsafe:
//   Pass 1 (Work 0,1,1): P0 no; P1 no; P2 no; P3(0,1,1) yes -> Work 2,2,2; P4 no.
//   Pass 2 (Work 2,2,2): P0 no; P1(1,2,2) yes -> Work 4,2,2; P2 no; P4 no.
//   Pass 3 (Work 4,2,2): P0 no; P2 no; P4 no -> stop.
//   safe=false, sequence=[3,1], finalWork=[4,2,2], stuck=[0,2,4].
// - four:
//   Need: P0(0,0,0,0), P1(0,7,5,0), P2(1,0,0,2), P3(0,0,2,0), P4(0,6,4,2).
//   Pass 1 (Work 1,5,2,0): P0 yes -> Work 1,5,3,2; P1 no; P2 yes -> Work 2,8,8,6;
//     P3 yes -> Work 2,14,11,8; P4 yes -> Work 2,14,12,12.
//   Pass 2 (Work 2,14,12,12): P1 yes -> Work 3,14,12,12.
//   safe=true, sequence=[0,2,3,4,1], finalWork=[3,14,12,12].
for (const sample of SAMPLES) {
  test(`SAMPLES[${sample.id}] matches expected`, () => {
    const val = validate(sample);
    assert.equal(val.ok, true, `Sample ${sample.id} should be valid`);
    const trace = safetyTrace(sample);
    assert.equal(trace.safe, sample.expected.safe);
    assert.deepEqual(trace.sequence, sample.expected.sequence);
    assert.deepEqual(trace.finalWork, sample.expected.finalWork);
    if (!sample.expected.safe) {
      assert.deepEqual(
        trace.stuck.map((s) => s.pid),
        sample.expected.stuck
      );
    } else {
      assert.deepEqual(trace.stuck, []);
    }
  });
}

// --- 3. Textbook trace in detail ---
// Pass 1 (Work [3,3,2]):
//   step 0: P0 fits=false, workAfter=[3,3,2]
//   step 1: P1 fits=true,  workAfter=[5,3,2]
//   step 2: P2 fits=false, workAfter=[5,3,2]
//   step 3: P3 fits=true,  workAfter=[7,4,3]
//   step 4: P4 fits=true,  workAfter=[7,4,5]
// Pass 2 (Work [7,4,5]):
//   step 5: P0 fits=true,  workAfter=[7,5,5]
//   step 6: P2 fits=true,  workAfter=[10,5,7]
// Total passes = 2.
test("textbook trace: step order, Work after P1 and each finish, passes", () => {
  const trace = safetyTrace(byId("textbook"));
  assert.equal(trace.passes, 2);
  assert.deepEqual(
    trace.steps.map((s) => ({ pid: s.pid, fits: s.fits })),
    [
      { pid: 0, fits: false },
      { pid: 1, fits: true },
      { pid: 2, fits: false },
      { pid: 3, fits: true },
      { pid: 4, fits: true },
      { pid: 0, fits: true },
      { pid: 2, fits: true },
    ]
  );
  // Work immediately after P1 finishes (step index 1)
  assert.deepEqual(trace.steps[1].workAfter, [5, 3, 2]);
  // Work after each finishing step
  const finishWorks = trace.steps.filter((s) => s.fits).map((s) => s.workAfter);
  assert.deepEqual(finishWorks, [
    [5, 3, 2],   // after P1
    [7, 4, 3],   // after P3
    [7, 4, 5],   // after P4
    [7, 5, 5],   // after P0
    [10, 5, 7],  // after P2
  ]);
});

// --- 4. Unsafe sample stuck shortfalls ---
// finalWork = [4, 2, 2]
// P0 Need [7,4,3] -> short A: 7-4=3, B: 4-2=2, C: 3-2=1
// P2 Need [6,0,0] -> short A: 6-4=2 (B=0<=2, C=0<=2)
// P4 Need [4,3,1] -> short B: 3-2=1 (A=4<=4, C=1<=2)
test("unsafe sample stuck shortfalls match exact values", () => {
  const trace = safetyTrace(byId("unsafe"));
  assert.equal(trace.passes, 3);
  assert.deepEqual(trace.stuck, [
    {
      pid: 0,
      short: [
        { resource: 0, need: 7, work: 4, short: 3 },
        { resource: 1, need: 4, work: 2, short: 2 },
        { resource: 2, need: 3, work: 2, short: 1 },
      ],
    },
    {
      pid: 2,
      short: [{ resource: 0, need: 6, work: 4, short: 2 }],
    },
    {
      pid: 4,
      short: [{ resource: 1, need: 3, work: 2, short: 1 }],
    },
  ]);
});

// --- 5. validate checks ---
test("validate: valid model passes", () => {
  const res = validate(byId("textbook"));
  assert.deepEqual(res, { ok: true, errors: [] });
});

test("validate: Allocation > Max fails", () => {
  const m = structuredClone(byId("textbook"));
  m.alloc[0][1] = 6; // Max[0][1] is 5
  const res = validate(m);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.field === "alloc" && e.i === 0 && e.j === 1));
});

test("validate: negative values fail", () => {
  const m1 = blankState(2, 2);
  m1.alloc[0][0] = -1;
  assert.equal(validate(m1).ok, false);

  const m2 = blankState(2, 2);
  m2.avail[1] = -1;
  assert.equal(validate(m2).ok, false);
});

test("validate: non-integer values fail", () => {
  const m1 = blankState(2, 2);
  m1.max[1][0] = 1.5;
  assert.equal(validate(m1).ok, false);

  const m2 = blankState(2, 2);
  m2.avail[0] = NaN;
  assert.equal(validate(m2).ok, false);

  const m3 = blankState(2, 2);
  m3.alloc[0][0] = "1";
  assert.equal(validate(m3).ok, false);
});

test("validate: values exceeding LIMITS fail", () => {
  const m1 = blankState(2, 2);
  m1.max[0][0] = LIMITS.maxValue + 1; // 11 > 10
  assert.equal(validate(m1).ok, false);

  const m2 = blankState(2, 2);
  m2.avail[0] = LIMITS.maxAvailable + 1; // 21 > 20
  assert.equal(validate(m2).ok, false);
});

test("validate: wrong n or m fails", () => {
  assert.equal(validate(blankState(LIMITS.minProcesses - 1, 2)).ok, false);
  assert.equal(validate(blankState(LIMITS.maxProcesses + 1, 2)).ok, false);
  assert.equal(validate(blankState(2, LIMITS.minResources - 1)).ok, false);
  assert.equal(validate(blankState(2, LIMITS.maxResources + 1)).ok, false);
  assert.equal(validate({ ...blankState(2, 2), n: 2.5 }).ok, false);
});

test("validate: wrong row length or matrix height fails", () => {
  const badRow = blankState(2, 2);
  badRow.alloc[1] = [0]; // expected length 2
  assert.equal(validate(badRow).ok, false);

  const badRows = blankState(2, 2);
  badRows.max.pop(); // expected 2 rows
  assert.equal(validate(badRows).ok, false);

  const badAvail = blankState(2, 2);
  badAvail.avail = [0, 0, 0]; // expected 2 values
  assert.equal(validate(badAvail).ok, false);
});

// --- 6. requestCheck on textbook state ---
// Textbook: Need = [[7,4,3], [1,2,2], [6,0,0], [0,1,1], [4,3,1]], Avail = [3,3,2].

// P1 asks (1,0,2):
//   <= Need[1](1,2,2) ok; <= Avail(3,3,2) ok.
//   Pretend: Avail=[2,3,0], Alloc[1]=[3,0,2], Need[1]=[0,2,0].
//   Pass 1 (Work 2,3,0): P0 no; P1(0,2,0) yes -> Work 5,3,2; P2 no;
//     P3(0,1,1) yes -> Work 7,4,3; P4(4,3,1) yes -> Work 7,4,5.
//   Pass 2 (Work 7,4,5): P0(7,4,3) yes -> Work 7,5,5; P2(6,0,0) yes -> Work 10,5,7.
//   Granted, sequence [1,3,4,0,2].
test("requestCheck textbook: P1 asks (1,0,2) -> granted [1,3,4,0,2]", () => {
  const res = requestCheck(byId("textbook"), 1, [1, 0, 2]);
  assert.equal(res.granted, true);
  assert.equal(res.reason, "safe");
  assert.deepEqual(res.trace.sequence, [1, 3, 4, 0, 2]);
});

// P4 asks (3,3,0):
//   <= Need[4](4,3,1) ok; <= Avail(3,3,2) ok.
//   Pretend: Avail=[0,0,2], Alloc[4]=[3,3,2], Need[4]=[1,0,1].
//   Pass 1 (Work 0,0,2): P0(7,4,3) no; P1(1,2,2) no; P2(6,0,0) no; P3(0,1,1) no; P4(1,0,1) no.
//   Denied, reason="unsafe".
test("requestCheck textbook: P4 asks (3,3,0) -> denied unsafe", () => {
  const res = requestCheck(byId("textbook"), 4, [3, 3, 0]);
  assert.equal(res.granted, false);
  assert.equal(res.reason, "unsafe");
  assert.equal(res.trace.safe, false);
});

// P0 asks (0,2,0):
//   <= Need[0](7,4,3) ok; <= Avail(3,3,2) ok.
//   Pretend: Avail=[3,1,2], Alloc[0]=[0,3,0], Need[0]=[7,2,3].
//   Pass 1 (Work 3,1,2): P0(7,2,3) no; P1(1,2,2) no; P2(6,0,0) no;
//     P3(0,1,1) yes -> Work 5,2,3; P4(4,3,1) no.
//   Pass 2 (Work 5,2,3): P0 no; P1(1,2,2) yes -> Work 7,2,3;
//     P2(6,0,0) yes -> Work 10,2,5; P4 no.
//   Pass 3 (Work 10,2,5): P0(7,2,3) yes -> Work 10,5,5; P4(4,3,1) yes -> Work 10,5,7.
//   Granted, sequence [3,1,2,0,4].
test("requestCheck textbook: P0 asks (0,2,0) -> granted [3,1,2,0,4]", () => {
  const res = requestCheck(byId("textbook"), 0, [0, 2, 0]);
  assert.equal(res.granted, true);
  assert.equal(res.reason, "safe");
  assert.deepEqual(res.trace.sequence, [3, 1, 2, 0, 4]);
});

// P0 asks (8,0,0):
//   Need[0] = (7,4,3), 8 > 7 -> exceeds-need.
test("requestCheck textbook: P0 asks (8,0,0) -> exceeds-need", () => {
  const res = requestCheck(byId("textbook"), 0, [8, 0, 0]);
  assert.equal(res.granted, false);
  assert.equal(res.reason, "exceeds-need");
  assert.equal(res.after, null);
  assert.equal(res.trace, null);
});

// P1 asks (1,0,0) with Available (0,0,0):
//   Need[1] = (1,2,2), (1,0,0) <= (1,2,2) ok.
//   Avail = (0,0,0), 1 > 0 -> must-wait.
test("requestCheck textbook with Avail (0,0,0): P1 asks (1,0,0) -> must-wait", () => {
  const m = structuredClone(byId("textbook"));
  m.avail = [0, 0, 0];
  const res = requestCheck(m, 1, [1, 0, 0]);
  assert.equal(res.granted, false);
  assert.equal(res.reason, "must-wait");
  assert.equal(res.after, null);
  assert.equal(res.trace, null);
});

// --- 7. Edge cases ---
// All-zero Need: n=3, m=2, alloc=[[1,0],[0,2],[1,1]], max=[[1,0],[0,2],[1,1]], avail=[0,0]
// Pass 1 (Work 0,0): P0 fits -> Work 1,0; P1 fits -> Work 1,2; P2 fits -> Work 2,3.
// safe=true, passes=1, sequence=[0,1,2], finalWork=[2,3].
test("edge case: all-zero Need finishes everyone in pass 1", () => {
  const model = {
    n: 3,
    m: 2,
    alloc: [[1, 0], [0, 2], [1, 1]],
    max: [[1, 0], [0, 2], [1, 1]],
    avail: [0, 0],
  };
  assert.equal(validate(model).ok, true);
  const trace = safetyTrace(model);
  assert.equal(trace.safe, true);
  assert.equal(trace.passes, 1);
  assert.deepEqual(trace.sequence, [0, 1, 2]);
  assert.deepEqual(trace.finalWork, [2, 3]);
  assert.equal(trace.steps.length, 3);
  assert.ok(trace.steps.every((s) => s.fits));
});

// 2-process, 1-resource case:
// alloc=[[2],[1]], max=[[4],[2]], avail=[1] => need=[[2],[1]]
// Pass 1 (Work 1): P0(2) no; P1(1) yes -> Work 2.
// Pass 2 (Work 2): P0(2) yes -> Work 4.
// safe=true, passes=2, sequence=[1,0], finalWork=[4].
test("edge case: 2-process 1-resource case", () => {
  const model = {
    n: 2,
    m: 1,
    alloc: [[2], [1]],
    max: [[4], [2]],
    avail: [1],
  };
  assert.equal(validate(model).ok, true);
  const trace = safetyTrace(model);
  assert.equal(trace.safe, true);
  assert.equal(trace.passes, 2);
  assert.deepEqual(trace.sequence, [1, 0]);
  assert.deepEqual(trace.finalWork, [4]);
});

// Nobody fits in pass 1:
// n=3, m=2, alloc=[[1,0],[0,1],[1,1]], max=[[3,2],[2,3],[3,3]], avail=[0,0]
// need=[[2,2],[2,2],[2,2]]
// Pass 1 (Work 0,0): P0 no, P1 no, P2 no -> progressed=false -> stop.
// steps.length === 3 (n), passes=1, safe=false, sequence=[], finalWork=[0,0], stuck=[0,1,2].
test("edge case: nobody fits in pass 1 stops after n steps", () => {
  const model = {
    n: 3,
    m: 2,
    alloc: [[1, 0], [0, 1], [1, 1]],
    max: [[3, 2], [2, 3], [3, 3]],
    avail: [0, 0],
  };
  assert.equal(validate(model).ok, true);
  const trace = safetyTrace(model);
  assert.equal(trace.safe, false);
  assert.equal(trace.passes, 1);
  assert.equal(trace.steps.length, model.n);
  assert.deepEqual(trace.sequence, []);
  assert.deepEqual(trace.finalWork, [0, 0]);
  assert.deepEqual(trace.stuck.map((s) => s.pid), [0, 1, 2]);
});

console.log(`\n${passed} passed${failed ? `, ${failed} failed` : ""}`);
if (failed > 0) process.exitCode = 1;
