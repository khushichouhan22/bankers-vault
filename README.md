# Banker's Vault

An interactive 3D Banker's Algorithm deadlock-avoidance simulator (OS Visual Lab · Group G6).

- **Live Demo:** `<!-- TODO: paste GitHub Pages URL -->`
- **Repository:** `<!-- TODO: paste GitHub repository URL -->`

## What Is Banker's Algorithm?

Banker's Algorithm checks whether a system can lend resources to processes without risking a deadlock. Before granting a request, it pretends to lend the resources and looks for at least one **safe sequence**—an order in which every process can borrow what it still needs, finish its work, and return everything it held.

In this app, the algorithm is shown as a small bank:

- **Vault** = `Available` / `Work` (free valuables currently on hand in the bank)
- **Locker** (`P0`…`P(n-1)`) = a process
- **Solid items** on a locker's shelves = `Allocation` (resources the process already holds)
- **Ghost items** on dashed slots = `Need` (resources the process still needs to finish)
- **`Max`** = `Allocation + Need` (the most the process declared it may ever hold at once)

## Features

- **3D Painted Bank Scene:** Central vault, 2–8 process lockers, an animated clerk, and 1–4 resource types (A: Gold bars, B: Coins, C: Gems, D: Pearls).
- **Step-by-Step Playback:** **Check Safe State**, Previous, Play/Pause, Next, Restart, and speed controls (`0.5×`, `1×`, `2×`, `4×`).
- **Live Run Card:** Current step headline, plain-English explanation, per-resource `Need ≤ Work` checks, and live `Work` and `Finish` vectors.
- **Inputs Sheet:** Process (`n`) and resource (`m`) steppers, editable `Allocation`, `Max`, and `Available` tables, live read-only `Need` table, inline validation errors, sample presets, and **Clear**.
- **Trace Sheet:** Full `Work`/`Finish` step table (Step, Pass, Process, Need, Work before, Need ≤ Work?, Work after, Finish); click any row to jump directly to that snapshot.
- **Safe Receipt & Unsafe Alarm:** Safe runs print a receipt with the finishing order and final `Work`; unsafe runs list stuck processes and the exact resource amounts each one is short of.
- **Request Sheet:** Test a live resource request (`Request ≤ Need`, `Request ≤ Available`, and post-grant safety) and optionally apply it.
- **Concept Guide & 2D Fallback:** Built-in Guide sheet plus a full 2D DOM fallback when WebGL is unavailable (or forced via `?2d`).
- **URL Parameters:** Supports `?sample=textbook|unsafe|four`, `?step=K|end`, `?sheet=inputs|trace|request|guide`, and `?2d`.

## Running Locally & Testing

This project uses native ES modules (`<script type="module">` and import maps). Browsers block ES module imports over `file://` due to CORS restrictions, so serve the folder over HTTP:

```bash
node scripts/serve.mjs
```

Then open **http://localhost:5180/** in your browser (or use any static server such as `npx serve .` or `python -m http.server`).

Run the unit tests (requires Node.js, no packages to install):

```bash
node tests/banker.test.mjs
```

## Deploying to GitHub Pages

1. Push the project to a **public** GitHub repository.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, select **Deploy from a branch**, choose **`main`** and **`/ (root)`**, and save.
4. No build step is needed—all asset paths are relative.

## Assumptions, Limits & Tie-Breaking

- **Scan convention:** Repeated full passes `P0 → P(n-1)`. In each pass, every unfinished process is checked once in index order. When a process fits (`Need ≤ Work`), it finishes immediately and `Work` increases by its `Allocation` before the next process is checked.
- **Multiple safe sequences:** Because ties are broken by lowest process index during a pass, another valid scan order can produce a different valid safe sequence (for example, `[3, 1, 2, 0, 4]` vs `[1, 3, 4, 0, 2]` on some states).
- **Input limits:** 2–8 processes, 1–4 resource types, `Allocation` and `Max` cell values `0–10`, `Available` values `0–20` (whole numbers only, `Allocation ≤ Max`).
- **Unsafe ≠ Deadlock:** An unsafe state means the bank can no longer guarantee every process will finish if all request their full remaining `Max`; it does not mean a deadlock has already occurred.

## Test Cases & Verified Output

### Sample Scenarios (`js/samples.js`)

| Sample | `n × m` | `Allocation` / `Max` / `Available` | Expected Result |
|---|---|---|---|
| `textbook` | `5 × 3` | Alloc: `[[0,1,0],[2,0,0],[3,0,2],[2,1,1],[0,0,2]]`<br>Max: `[[7,5,3],[3,2,2],[9,0,2],[2,2,2],[4,3,3]]`<br>Avail: `[3,3,2]` | **Safe** · Sequence `P1, P3, P4, P0, P2` · Final Work `[10, 5, 7]` (2 passes) |
| `unsafe` | `5 × 3` | Same Alloc & Max as `textbook`<br>Avail: `[0,1,1]` | **Unsafe** · Sequence `P3, P1` · Final Work `[4, 2, 2]` · Stuck: `P0` (short A3 B2 C1), `P2` (short A2), `P4` (short B1) |
| `four` | `5 × 4` | Alloc: `[[0,0,1,2],[1,0,0,0],[1,3,5,4],[0,6,3,2],[0,0,1,4]]`<br>Max: `[[0,0,1,2],[1,7,5,0],[2,3,5,6],[0,6,5,2],[0,6,5,6]]`<br>Avail: `[1,5,2,0]` | **Safe** · Sequence `P0, P2, P3, P4, P1` · Final Work `[3, 14, 12, 12]` (2 passes) |

### Resource-Request Cases (on `textbook` state)

| Process | Request | Result | Reason / Sequence |
|---|---|---|---|
| `P1` | `(1, 0, 2)` | Granted | `safe` · Sequence `P1, P3, P4, P0, P2` |
| `P4` | `(3, 3, 0)` | Denied | `unsafe` (would leave Work `[0, 0, 2]`, no process fits) |
| `P0` | `(0, 2, 0)` | Granted | `safe` · Sequence `P3, P1, P2, P0, P4` |
| `P0` | `(8, 0, 0)` | Denied | `exceeds-need` (`8 > Need[0][0] = 7`) |
| `P1` | `(1, 0, 0)` (with `Available = [0, 0, 0]`) | Denied | `must-wait` (`Available` insufficient) |

### Test Run Output (`node tests/banker.test.mjs`)

```text
PASS: computeNeed on textbook data
PASS: SAMPLES[textbook] matches expected
PASS: SAMPLES[unsafe] matches expected
PASS: SAMPLES[four] matches expected
PASS: textbook trace: step order, Work after P1 and each finish, passes
PASS: unsafe sample stuck shortfalls match exact values
PASS: validate: valid model passes
PASS: validate: Allocation > Max fails
PASS: validate: negative values fail
PASS: validate: non-integer values fail
PASS: validate: values exceeding LIMITS fail
PASS: validate: wrong n or m fails
PASS: validate: wrong row length or matrix height fails
PASS: requestCheck textbook: P1 asks (1,0,2) -> granted [1,3,4,0,2]
PASS: requestCheck textbook: P4 asks (3,3,0) -> denied unsafe
PASS: requestCheck textbook: P0 asks (0,2,0) -> granted [3,1,2,0,4]
PASS: requestCheck textbook: P0 asks (8,0,0) -> exceeds-need
PASS: requestCheck textbook with Avail (0,0,0): P1 asks (1,0,0) -> must-wait
PASS: edge case: all-zero Need finishes everyone in pass 1
PASS: edge case: 2-process 1-resource case
PASS: edge case: nobody fits in pass 1 stops after n steps

21 passed
```

## Technologies

- **HTML5 & CSS3** (custom Mint Money design tokens, responsive layout)
- **JavaScript (ES Modules)** with zero npm dependencies and no build step
- **Three.js `0.170.0`** (via jsDelivr CDN import map) for the 3D bank scene
- **GSAP `3.12.5`** (via jsDelivr CDN import map) for step animations
- **Google Fonts:** `Fraunces` (headings) and `DM Sans` (body and tabular digits)
- **Node.js built-ins** (`node:http`, `node:assert/strict`) for local serving and testing

## Project Structure

- `index.html` — main application page and import map
- `css/tokens.css` — design tokens, palette variables, typography, and base primitives
- `css/app.css` — application shell, floating cards, tables, and responsive rules
- `css/paper.css` — shared paper textures, stamps, and the centred dialog with blurred backdrop
- `css/sheets-paper.css` — Inputs, Trace, Request and Guide sheets styled as bank slips
- `css/verdict.css` — the teller's receipt shown when a run ends
- `js/banker.js` — pure Banker's Algorithm functions (`computeNeed`, `validate`, `safetyTrace`, `requestCheck`)
- `js/samples.js` — built-in sample scenarios (`textbook`, `unsafe`, `four`) and `blankState`
- `js/theme.js` — shared colours, status tones, resource metadata, and SVG icons
- `js/gouache.js` — painted gouache shading and ink-outline helpers for Three.js meshes
- `js/items.js` — 3D builders for gold bars, coins, gems, and pearls
- `js/props.js` — 3D builders for lockers, central vault, clerk, and decor
- `js/scene.js` — Three.js scene controller (`createVaultScene`)
- `js/fallback2d.js` — 2D DOM fallback implementing the scene API
- `js/ui.js` — UI state management and playback controls
- `js/ui-sheets.js` — Inputs, Trace, Request and Guide sheets
- `js/ui-verdict.js` — the SAFE / UNSAFE receipt at the end of a run
- `js/main.js` — application entry point wiring UI and scene (with 2D fallback)
- `scripts/serve.mjs` — zero-dependency static development server (`http://localhost:5180/`)
- `tests/banker.test.mjs` — dependency-free unit tests
- `deck/` — 6-slide web presentation (open `/deck/` on the same server)
- `package.json` — project metadata and scripts

## Team Contributions (OS Visual Lab · Group G6)

| Member | Enrollment No. | Contribution |
|---|---|---|
| <!-- TODO: name --> | <!-- TODO: enrollment no. --> | <!-- TODO: contribution --> |
| <!-- TODO: name --> | <!-- TODO: enrollment no. --> | <!-- TODO: contribution --> |
| <!-- TODO: name --> | <!-- TODO: enrollment no. --> | <!-- TODO: contribution --> |
| <!-- TODO: name --> | <!-- TODO: enrollment no. --> | <!-- TODO: contribution --> |

## Credits & Licence

Textbook example adapted from Abraham Silberschatz, Peter B. Galvin, and Greg Gagne, *Operating System Concepts*. Created for OS Visual Lab (Group G6); released for educational use.
