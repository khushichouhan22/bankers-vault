// Mint Money theme: the single source of colours for the 3D scene and the UI.
// Lifted from the approved sample kit/locker.html. Do not invent new colours elsewhere:
// import them from here (JS) or use the CSS variables in css/tokens.css (UI).

export const PALETTE = {
  // UI
  bg: "#d8efe3",
  ink: "#1d2b26",
  ink2: "#4d5f58",
  field: "#7f938a",
  card: "#eef7f1",
  creamBtn: "#e3f1e8",
  primary: "#1f6f5c",
  primaryHover: "#17594a",

  // 3D scene materials
  outline: "#233a33", // ink outline on every painted piece
  lockerBody: "#1f6f5c",
  lockerInset: "#2a826d",
  lockerCap: "#185a4a",
  walnut: "#7a4e2e",
  shelf: "#e6c38d",
  brass: "#e3b04b",
  brassDark: "#b98a2e",
  plinth: "#d3e3d6",
  floor: "#f7f4ea",
  carpet: "#c96f4a",
  pot: "#c9845f",
  leaf: "#4caf6a",
  leaf2: "#7cc47f",
  skin: "#f1c9a5",
  coat: "#2b3f63",
  shirt: "#fbf8f2",
  hat: "#233a33",
  ledger: "#e04f3f",
  paper: "#fbf3dc",

  // Status
  ok: "#4caf6a",
  okText: "#2f5e22",
  alarm: "#e04f3f",
  alarmText: "#8c2a1f",
  check: "#f2b632",
};

/** Lamp / status colours, shared by the scene lamps and the UI status dots. */
export const STATUS_COLOR = {
  idle: "#fbf3dc",     // waiting, not yet looked at
  checking: "#f2b632", // the clerk is comparing Need with Work
  fits: "#f2b632",     // Need <= Work, about to be served
  blocked: "#e04f3f",  // Need > Work (for now, or for good when the run ends unsafe)
  done: "#4caf6a",     // finished and paid everything back
};

/**
 * Resource types, in order A, B, C, D. The UI supports 1 to 4 resource types and
 * always uses the first m of these. Shape keys are what js/items.js knows how to build.
 */
export const RESOURCES = [
  { key: "gold",  letter: "A", name: "Gold bars", one: "gold bar", many: "gold bars", shape: "bar",   color: "#f2b632", face: "#f7cd62" },
  { key: "coin",  letter: "B", name: "Coins",     one: "coin",     many: "coins",     shape: "coins", color: "#e07a5f", face: "#eb9a83" },
  { key: "gem",   letter: "C", name: "Gems",      one: "gem",      many: "gems",      shape: "gem",   color: "#3d7dd8", face: "#6d9fe6" },
  { key: "pearl", letter: "D", name: "Pearls",    one: "pearl",    many: "pearls",    shape: "pearl", color: "#a98ad8", face: "#c7b2ea" },
];

/** Small inline SVG icons for the UI, same shapes and colours as the 3D items. */
export const RESOURCE_ICON = {
  gold: `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 14 6 8h8l2 6z" fill="#f2b632" stroke="#233a33" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  coin: `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="13" rx="6" ry="2.6" fill="#e07a5f" stroke="#233a33" stroke-width="1.3"/><ellipse cx="10" cy="9.5" rx="6" ry="2.6" fill="#eb9a83" stroke="#233a33" stroke-width="1.3"/></svg>`,
  gem: `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2 16 9 10 18 4 9z" fill="#3d7dd8" stroke="#233a33" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  pearl: `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10.5" r="5.5" fill="#a98ad8" stroke="#233a33" stroke-width="1.3"/><circle cx="8.3" cy="8.6" r="1.6" fill="#e6dcf6"/></svg>`,
};
