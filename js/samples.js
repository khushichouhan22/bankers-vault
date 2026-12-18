// Sample test cases. `expected` is what js/banker.js must produce (checked by tests/banker.test.mjs).

export const SAMPLES = [
  {
    id: "textbook",
    name: "Textbook example (safe)",
    description: "The classic Silberschatz example: 5 processes, 3 resource types.",
    n: 5, m: 3,
    alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
    max:   [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
    avail: [3, 3, 2],
    expected: { safe: true, sequence: [1, 3, 4, 0, 2], finalWork: [10, 5, 7] },
  },
  {
    id: "unsafe",
    name: "Unsafe example",
    description: "Same processes, but the vault starts with only 0, 1, 1. P3 and P1 finish, then nobody else fits.",
    n: 5, m: 3,
    alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
    max:   [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
    avail: [0, 1, 1],
    expected: { safe: false, sequence: [3, 1], finalWork: [4, 2, 2], stuck: [0, 2, 4] },
  },
  {
    id: "four",
    name: "Four resource types (safe)",
    description: "5 processes, 4 resource types (A, B, C, D).",
    n: 5, m: 4,
    alloc: [[0, 0, 1, 2], [1, 0, 0, 0], [1, 3, 5, 4], [0, 6, 3, 2], [0, 0, 1, 4]],
    max:   [[0, 0, 1, 2], [1, 7, 5, 0], [2, 3, 5, 6], [0, 6, 5, 2], [0, 6, 5, 6]],
    avail: [1, 5, 2, 0],
    expected: { safe: true, sequence: [0, 2, 3, 4, 1], finalWork: [3, 14, 12, 12] },
  },
];

/** A blank n x m state (all zeros), for "Clear". */
export function blankState(n, m) {
  const z = () => Array.from({ length: n }, () => new Array(m).fill(0));
  return { n, m, alloc: z(), max: z(), avail: new Array(m).fill(0) };
}
