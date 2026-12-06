# task-adherence

> **Turn any AI coding agent into a rigorous Project Manager — with a live Flowbite Tailwind Project Manager dashboard inside Antigravity's internal browser — that verifies 100% of your prompt on the live running app or website before it is allowed to say "Done."**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero%20(Node%2018%2B)-brightgreen.svg)](scripts/adherence-ledger.mjs)
[![UI: Flowbite + Tailwind](https://img.shields.io/badge/dashboard-Flowbite%20%2B%20Tailwind-1c64f2.svg)](assets/dashboard.html)
[![Platforms](https://img.shields.io/badge/works%20with-Antigravity%20%7C%20Claude%20Code%20%7C%20Codex%20%7C%20Cursor-informational.svg)](#installation)

Modern frontier coding models are brilliant at writing code — yet one of their most frustrating failure modes is **task adherence**:
- You ask for specific UI or layout fixes, and the app comes back looking **almost identical to before** (the change didn't actually take effect at runtime).
- You give a 5-item prompt, and the agent nails items 1 and 2, half-does item 3, and quietly drops items 4 and 5.
- The agent declares **"Done!"** after reading its own diff or seeing a green build — without ever launching the real app or looking at a live screenshot.
- Fixing one spacing or windowing issue silently collapses a sidebar on maximize, breaks keyboard shortcuts, or alters neighboring UI you never asked it to touch.

**`task-adherence`** is a drop-in agent skill + zero-dependency mechanical benchmark gate (`scripts/adherence-ledger.mjs`) + **live Flowbite Tailwind Project Manager dashboard** (`scripts/dashboard-server.mjs` + `assets/dashboard.html`) that opens directly in **Antigravity's internal browser**. It wraps normal implementation in **pre-change baseline capture**, an **atomic scored benchmark contract**, an **upfront alignment gate**, and a **mandatory Project-Manager live runtime verification loop**.

---

## Visual Project Manager Dashboard (Flowbite + Tailwind)

Whenever `/task-adherence` runs, it automatically spins up a loopback-only (`127.0.0.1`) live server and opens a **Flowbite Tailwind Project Manager** right inside **Antigravity's built-in internal browser**:

![Task Adherence — Kanban Project Board (Midnight Slate Dark Mode)](assets/screenshots/dashboard-kanban-dark.png)

<table>
  <tr>
    <td width="50%">
      <strong>Slide-Over Task Drawer &amp; Before/After Visual Diff</strong><br />
      <img src="assets/screenshots/dashboard-drawer-diff.png" alt="Slide-Over Task Drawer with Before vs After Visual Diff and Verification Timeline" />
    </td>
    <td width="50%">
      <strong>Live Verification Trajectory &amp; 6 Mechanical Gates (G1–G6)</strong><br />
      <img src="assets/screenshots/dashboard-gates-trajectory.png" alt="Live Verification Trajectory SVG Chart and G1-G6 Mechanical Gates" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Verified Items, Runtime Proof &amp; Pre-Change Baseline</strong><br />
      <img src="assets/screenshots/dashboard-verified-signoff.png" alt="Verified Requirement Proof Cards and Phase 1 Baseline" />
    </td>
    <td width="50%">
      <strong>Light Mode Parity (1-Click Theme Toggle)</strong><br />
      <img src="assets/screenshots/dashboard-kanban-light.png" alt="Task Adherence Kanban Board in Light Mode" />
    </td>
  </tr>
</table>

- **Dark-First Midnight Slate Glassmorphism UI + 3 Integrated Tabs:** Matches Antigravity's visual suite (`#070b14` canvas, `.glass-card` blurred panels, indigo→blue→cyan gradients, glowing status pills, Light/Dark toggle, and sticky bottom progress/action dock) across **1. Tasks & Kanban Board**, **2. Live Verification & Gates** (with SVG runtime verification trajectory chart and `G1–G6` breakdown), and **3. Verified Items & Sign-Off** (emerald-bordered proof cards, Phase 1 baseline, and live activity feed).
- **Hybrid Kanban Board + Table Toggle:** Track every `REQ-XX` task item across `Backlog / Pending`, `In Progress / Review`, `Needs Fix`, and `Verified (Pass)` — or switch in one click to a compact Flowbite Data Table ideal for narrow Antigravity side panes.
- **Real-Time SSE Sync:** Every CLI transition (`add-req`, `update-req`, `record-check`, `record-regression`, `set-alignment`) streams live to the browser over Server-Sent Events (`/api/events`) without manual reloads.
- **Slide-Over Task Detail Drawer + Visual Diffs:** Click any card or table row to inspect verbatim user intent, pass criteria, round-by-round verification timeline, and **side-by-side BEFORE vs. AFTER screenshots** with a click-to-zoom lightbox (served through a strict ledger-path allowlist).
- **Interactive PM Controls (Write-Back to Contract):** Add new tasks, update priorities/categories, leave PM feedback notes, click **Flag Needs Fix**, approve the Phase 3 Alignment Gate, or record a live verification check directly in the UI — written atomically back to `adherence-contract.json` so the agent sees your feedback immediately.
- **Hard Anti-Cheat Guardrails in UI & CLI:** Dragging a task to `Verified (Pass)` will not bypass Gate `G4` — it prompts for concrete live runtime evidence and rejects static excuses (`"read code"`, `"build passed"`, `"updated CSS"`).
- **Zero-Dependency CDN + Offline Fallback:** Built with official Flowbite v5 + Tailwind v4 CDN (keeping the repo tiny and zero-npm-dependency) with an automatic offline fallback stylesheet if network access is unavailable.

---

## Use Cases

Use `task-adherence` whenever **"almost done" is not done**:

1. **UI / UX Polish & Visual Bug Fixes (Web, macOS, Windows, Mobile)**
   - Fixing misaligned toolbars, dead vertical padding, broken aspect ratios / black bars, clipping at narrow widths or 150% DPI, sticky headers, or dark/light contrast issues where code diffs lie and only live rendered pixels tell the truth.
2. **Multi-Part Feature Requests & Bug-Fix Lists**
   - Long prompts with 4–12 distinct asks (including subtle clauses like *"and keep it windowed by default, with an option under View to open full screen"*) where models routinely drop the smaller items.
3. **High-Risk Changes Inside Existing, Working Apps**
   - Refactoring navigation, windowing, full-screen/maximize behavior, layout containers, or input focus where fixing one thing can easily cause collateral UI drift or break adjacent shortcuts/workflows.
4. **Ambiguous or Design-Sensitive Tasks**
   - Tasks where the user hasn't specified every visual detail or where fulfilling the ask impacts an existing feature — forcing the agent to ask crisp questions, show 2–3 UI options, and disclose feature impact **before** writing code.
5. **Visual Project Oversight & Multi-Agent Handoffs**
   - Watching every requirement advance across a real Flowbite Kanban board inside Antigravity's internal browser, reviewing Before/After screenshot diffs inline, flagging misses with one click, and exporting a machine-checked Markdown sign-off table.

---

## How It Works

`task-adherence` treats your prompt like a **scored acceptance benchmark** enforced across **6 structured phases**:

```text
  User Prompt
       │
       ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 1 · Scope & Pre-Change Baseline (BEFORE any edits)            │
  │ Run current app/site → capture BEFORE screenshots → document exact  │
  │ current UI geometry, working features & protected non-goals         │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 2 · Atomic Benchmark Contract + Live Flowbite PM Dashboard    │
  │ Break EVERY clause into REQ-01..REQ-N (title, priority, criteria)   │
  │ → Launch local SSE server → Open in Antigravity's internal browser  │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 3 · Pre-Implementation Alignment Gate                         │
  │ • Underspecified? → Ask crisp clarifying questions                  │
  │ • Unspecified UI redesign needed? → Present 2–3 concrete UI options │
  │ • Affects existing features? → Disclose impact & get user feedback  │
  │ (Approve in chat OR directly in the Flowbite dashboard banner!)     │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 4 · Normal Implementation + Live Board Transitions            │
  │ Build/fix normally while moving REQ cards IN_PROGRESS -> IN_REVIEW  │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 5 · Project-Manager Live Runtime Verification Loop            │
  │ Run FRESH build → audit REQ-01..REQ-N one by one interactively →    │
  │ compare BEFORE vs AFTER screenshots side-by-side + check PM notes   │
  │                                                                     │
  │   Any FAIL or PARTIAL? ──YES──► Fix → Rebuild → Re-Capture → Loop!  │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  │ 100% REQ PASS
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 6 · UI Drift, Feature Regression & Hard Benchmark Gate        │
  │ • Compare surrounding UI vs BEFORE baseline (0 unintended drift)    │
  │ • Re-test existing baseline features live (0 broken features)       │
  │ • Run `adherence-ledger.mjs gate` (MUST exit 0 before reporting!)   │
  └─────────────────────────────────────────────────────────────────────┘
```

### The Hard Benchmark Gate (`scripts/adherence-ledger.mjs`)

Reading instructions alone isn't always enough to stop a model from rationalizing a partial fix. `task-adherence` ships with a **zero-dependency Node.js CLI ledger** that enforces **6 hard mechanical gates** and returns **exit code `1`** until every single one passes:

| Gate | What It Mechanically Enforces |
|---|---|
| **`G1` · Baseline Documented** | Pre-change UI state and working functionality must be recorded (and any baseline screenshot paths verified to exist and be non-empty on disk). |
| **`G2` · Alignment Resolved** | Pre-implementation alignment gate must be explicitly `clear` or `approved` (never left `unset` or `pending-user`). |
| **`G3` · Requirements Defined** | Every user ask must be registered as an atomic `REQ-XX` item with verbatim quote, objective pass criteria, and runtime check. |
| **`G4` · 100% Runtime PASS** | Every `REQ-XX` must be `PASS` with concrete live runtime evidence — **static excuses like `"read code"`, `"build succeeded"`, `"updated CSS"`, or `"unit tests passed"` are automatically rejected**, `update-req` cannot bypass `PASS`, and all AFTER screenshots are verified non-empty on disk! |
| **`G5` · Zero Unintended UI Drift** | At least one `ui-drift` comparison against baseline must be recorded and `PASS` (zero `FAIL` items). |
| **`G6` · Zero Feature Regressions** | At least one existing-`feature` runtime check must be recorded and `PASS` (zero `FAIL` items). |

---

## Installation

### Google Antigravity (Recommended — Global Across All Projects)

**macOS / Linux:**
```bash
git clone https://github.com/wildwoodai/task-adherence.git ~/.gemini/config/skills/task-adherence
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/wildwoodai/task-adherence.git "$env:USERPROFILE\.gemini\config\skills\task-adherence"
```

### Project-Local (Team-Shared via Git)

```bash
git clone https://github.com/wildwoodai/task-adherence.git .agents/skills/task-adherence
```

### Claude Code / Codex / Other SKILL.md-Compatible Agents

Clone directly into your agent's skills directory (for example `~/.claude/skills/task-adherence` or `~/.codex/skills/task-adherence`).

### Verify Installation (Self-Test)

Run the built-in self-test to confirm all 6 benchmark gates, anti-fake-evidence guardrails, schema v1/v2 compatibility, interactive dashboard API, and image security allowlists pass on your machine:
```bash
node ~/.gemini/config/skills/task-adherence/scripts/adherence-ledger.mjs --self-test
```
Expected output:
```text
SELF-TEST PASS: all 6 adherence gates, anti-fake-evidence guardrails, schema v1/v2, interactive PM API, and security allowlists verified.
```

---

## Usage

Once installed, Antigravity automatically discovers `task-adherence` and activates it for UI/UX changes, multi-part feature requests, and bug-fix lists. You can also invoke it explicitly in any prompt with `/task-adherence`:

> *"`/task-adherence` fix the top toolbar spacing so the box tightly hugs the buttons, remove black bars on non-16:9 clips, and keep the sidebars visible when maximizing."*

### Direct Ledger & Dashboard CLI Quick Reference

```bash
LEDGER=~/.gemini/config/skills/task-adherence/scripts/adherence-ledger.mjs

# 1. Initialize contract in a scratch folder
node "$LEDGER" init --file /tmp/adherence.json --title "Toolbar & Aspect Fixes" --target "Desktop Player UI"

# 2. Document pre-change baseline (before editing code!)
node "$LEDGER" baseline --file /tmp/adherence.json \
  --ui "Top toolbar recessed box is 74pt tall with dead vertical padding; 2.39:1 clip shows black bars" \
  --functionality "Play/pause, scrubbing, tabs, and sidebars work" \
  --screenshots /tmp/before_toolbar.png,/tmp/before_aspect.png \
  --protected "Left sidebar, bottom dock, keyboard shortcuts"

# 3. Register atomic requirements with PM metadata
node "$LEDGER" add-req --file /tmp/adherence.json \
  --title "Tighten top toolbar button box" \
  --priority high --category Layout \
  --quote "Top toolbar box should tightly hug the buttons" \
  --criteria "Recessed box <= 34pt around 24pt buttons with zero empty right void" \
  --verify "Capture fresh live screenshot and measure box height in logical pt" \
  --before-screenshots /tmp/before_toolbar.png

# 4. Launch the live Flowbite Tailwind Project Manager dashboard (127.0.0.1 auto-port)
node "$LEDGER" dashboard --file /tmp/adherence.json

# 5. Record alignment decision (or approve right in the Flowbite UI!)
node "$LEDGER" set-alignment --file /tmp/adherence.json --status clear

# 6. Move task cards live during implementation
node "$LEDGER" update-req --file /tmp/adherence.json --id REQ-01 --status IN_PROGRESS

# 7. Record live runtime checks (loops automatically track Round 1, Round 2, ...)
node "$LEDGER" record-check --file /tmp/adherence.json \
  --id REQ-01 --status PASS \
  --evidence "Rebuilt and launched app; captured /tmp/after_r1_toolbar.png; measured 32pt channel hugging 24pt buttons." \
  --before-vs-after "74pt inflated box -> 32pt tight channel" \
  --after-screenshots /tmp/after_r1_toolbar.png

# 8. Record UI drift & existing feature regression audits
node "$LEDGER" record-regression --file /tmp/adherence.json \
  --kind ui-drift --area "Left sidebar & bottom dock" --status PASS \
  --evidence "Compared before and after screenshots side-by-side; zero unintended layout shifts."
node "$LEDGER" record-regression --file /tmp/adherence.json \
  --kind feature --area "Spacebar play/pause & tab switching" --status PASS \
  --evidence "Tested live Spacebar toggle and switched all tabs while windowed and maximized."

# 9. Inspect status (including any user PM notes from the browser dashboard) & run hard gate
node "$LEDGER" status --file /tmp/adherence.json
node "$LEDGER" gate --file /tmp/adherence.json --markdown /tmp/adherence-report.md
```

---

## Repository Structure

```text
task-adherence/
├── SKILL.md                                # Main agent skill runbook (6-phase PM workflow + internal browser dashboard)
├── README.md                               # Overview, Flowbite PM dashboard guide, architecture & CLI reference
├── LICENSE                                 # MIT License
├── assets/
│   ├── dashboard.html                      # Flowbite v5 + Tailwind v4 Project Manager UI (Kanban, Table, Drawer, Light/Dark, Offline Fallback)
│   └── screenshots/                        # Anonymized UI showcase screenshots embedded in README.md
├── scripts/
│   ├── adherence-ledger.mjs                # Zero-dependency Node.js benchmark ledger, 6-gate CLI & self-test
│   └── dashboard-server.mjs                # Zero-dependency loopback HTTP + SSE server, interactive write-back API & allowlisted image proxy
└── references/
    ├── PM-VERIFICATION-PLAYBOOK.md         # Platform-specific live capture recipes, dashboard loop & 9 LLM adherence traps
    └── CONTRACT-TEMPLATE.md                # Templates for dashboard launch, alignment briefs, REQ decomposition & PM sign-off
```

---

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Wildwood AI.
