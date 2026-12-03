# task-adherence

> **Turn any AI coding agent into a rigorous Project Manager that verifies 100% of your prompt on the live running app or website — before it is allowed to say "Done."**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero%20(Node%2018%2B)-brightgreen.svg)](scripts/adherence-ledger.mjs)
[![Platforms](https://img.shields.io/badge/works%20with-Antigravity%20%7C%20Claude%20Code%20%7C%20Codex%20%7C%20Cursor-informational.svg)](#installation)

Modern frontier coding models are brilliant at writing code — yet one of their most frustrating failure modes is **task adherence**:
- You ask for specific UI or layout fixes, and the app comes back looking **almost identical to before** (the change didn't actually take effect at runtime).
- You give a 5-item prompt, and the agent nails items 1 and 2, half-does item 3, and quietly drops items 4 and 5.
- The agent declares **"Done!"** after reading its own diff or seeing a green build — without ever launching the real app or looking at a live screenshot.
- Fixing one spacing or windowing issue silently collapses a sidebar on maximize, breaks keyboard shortcuts, or alters neighboring UI you never asked it to touch.

**`task-adherence`** is a drop-in agent skill + zero-dependency mechanical benchmark gate (`scripts/adherence-ledger.mjs`) that eliminates these failure modes without changing *how* the model writes code. Instead, it wraps normal implementation in **pre-change baseline capture**, an **atomic scored benchmark contract**, an **upfront alignment gate**, and a **mandatory Project-Manager live runtime verification loop**.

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
5. **Cross-Platform Parity & Multi-Agent Handoffs**
   - Auditing that a Windows port, mobile view, or subagent PR genuinely satisfies every requirement in a spec and passes a reproducible, machine-checked sign-off table.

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
  │ Phase 2 · Atomic Benchmark Contract (REQ-01 .. REQ-N)               │
  │ Break EVERY clause into its own REQ with verbatim user intent,      │
  │ measurable pass criteria, and exact live verification method        │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 3 · Pre-Implementation Alignment Gate                         │
  │ • Underspecified? → Ask crisp clarifying questions                  │
  │ • Unspecified UI redesign needed? → Present 2–3 concrete UI options │
  │ • Affects existing features? → Disclose impact & get user feedback  │
  │ (Auto-clears immediately when prompt is unambiguous & zero-impact)  │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 4 · Normal Implementation                                     │
  │ Build/fix normally — zero interference with how the model codes     │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ Phase 5 · Project-Manager Live Runtime Verification Loop            │
  │ Run FRESH build → audit REQ-01..REQ-N one by one interactively →    │
  │ compare BEFORE vs AFTER screenshots side-by-side                    │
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
| **`G1` · Baseline Documented** | Pre-change UI state and working functionality must be recorded (and any baseline screenshot paths verified to exist on disk). |
| **`G2` · Alignment Resolved** | Pre-implementation alignment gate must be explicitly `clear` or `approved` (never left `unset` or `pending-user`). |
| **`G3` · Requirements Defined** | Every user ask must be registered as an atomic `REQ-XX` item with verbatim quote, objective pass criteria, and runtime check. |
| **`G4` · 100% Runtime PASS** | Every `REQ-XX` must be `PASS` with concrete live runtime evidence — **static excuses like `"read code"`, `"build succeeded"`, or `"looks good"` are automatically rejected**, and any recorded AFTER screenshot paths are checked on disk! |
| **`G5` · Zero Unintended UI Drift** | At least one `ui-drift` comparison against baseline must be recorded and `PASS` (zero `FAIL` items). |
| **`G6` · Zero Feature Regressions** | At least one existing-`feature` runtime check must be recorded and `PASS` (zero `FAIL` items). |

It also tracks multi-round verification history (`Round 1 FAIL → Round 2 PASS`) and generates a clean Markdown **Project-Manager Benchmark Sign-Off Report** (`--markdown adherence-report.md`).

---

## Benefits

- **Eliminates "Looks Identical to Before" Rounds:** Capturing real BEFORE screenshots and comparing them side-by-side against fresh AFTER screenshots immediately exposes no-op CSS rules, overridden layout constraints, stale app bundles, and wrong entrypoints before you ever see the reply.
- **100% Prompt Completion (Even the Small Details):** Atomic `REQ-01..REQ-N` decomposition + item-by-item PM verification guarantees tiny edge cases and secondary clauses don't silently vanish.
- **No Unwanted Redesigns or Surprises:** The upfront Alignment Gate catches ambiguity, presents concrete UI options when design choices arise, and gives you veto power whenever an existing feature would be affected.
- **Protects What Already Works:** Documenting existing UI and features *before* touching code turns regression testing from an afterthought into a required exit gate (`G5` & `G6`).
- **Doesn't Slow Down Coding Quality:** Phase 4 explicitly leaves the model's coding, architecture, and debugging workflow untouched — it only adds structure at the **start** (baseline + contract + alignment) and the **end** (live PM benchmark verification).
- **Zero Dependencies & Cross-Platform:** Pure Markdown + a single standard Node.js (`>= 18`) script. Works identically on macOS, Windows, and Linux across web apps, desktop apps, mobile apps, and CLIs.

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

Clone or copy into your repository's `.agents/skills/task-adherence` folder:
```bash
git clone https://github.com/wildwoodai/task-adherence.git .agents/skills/task-adherence
```

### Claude Code / Codex / Other SKILL.md-Compatible Agents

Clone directly into your agent's skills directory (for example `~/.claude/skills/task-adherence` or `~/.codex/skills/task-adherence`).

### Verify Installation (Self-Test)

Run the built-in self-test to confirm all 6 benchmark gates and anti-fake-evidence guardrails work on your machine:
```bash
node ~/.gemini/config/skills/task-adherence/scripts/adherence-ledger.mjs --self-test
```
Expected output:
```text
SELF-TEST PASS: all 6 adherence gates, anti-fake-evidence guardrails, and loop history verified.
```

---

## Usage

Once installed, Antigravity automatically discovers `task-adherence` and activates it for UI/UX changes, multi-part feature requests, and bug-fix lists. You can also invoke it explicitly in any prompt:

> *"Use the `task-adherence` skill for this request: fix the top toolbar spacing so the box tightly hugs the buttons, remove black bars on non-16:9 clips, and keep the sidebars visible when maximizing."*

### Direct Ledger CLI Quick Reference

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

# 3. Register atomic requirements
node "$LEDGER" add-req --file /tmp/adherence.json \
  --quote "Top toolbar box should tightly hug the buttons" \
  --criteria "Recessed box <= 34pt around 24pt buttons with zero empty right void" \
  --verify "Capture fresh live screenshot and measure box height in logical pt"

# 4. Record alignment decision (clear | pending-user | approved)
node "$LEDGER" set-alignment --file /tmp/adherence.json --status clear

# 5. Record live runtime checks (loops automatically track Round 1, Round 2, ...)
node "$LEDGER" record-check --file /tmp/adherence.json \
  --id REQ-01 --status PASS \
  --evidence "Rebuilt and launched app; captured /tmp/after_r1_toolbar.png; measured 32pt channel hugging 24pt buttons." \
  --before-vs-after "74pt inflated box -> 32pt tight channel" \
  --after-screenshots /tmp/after_r1_toolbar.png

# 6. Record UI drift & existing feature regression audits
node "$LEDGER" record-regression --file /tmp/adherence.json \
  --kind ui-drift --area "Left sidebar & bottom dock" --status PASS \
  --evidence "Compared before and after screenshots side-by-side; zero unintended layout shifts."
node "$LEDGER" record-regression --file /tmp/adherence.json \
  --kind feature --area "Spacebar play/pause & tab switching" --status PASS \
  --evidence "Tested live Spacebar toggle and switched all tabs while windowed and maximized."

# 7. Run hard benchmark gate (exits 0 ONLY when 100% PASS)
node "$LEDGER" gate --file /tmp/adherence.json --markdown /tmp/adherence-report.md
```

---

## Repository Structure

```text
task-adherence/
├── SKILL.md                                # Main agent skill runbook (6-phase PM workflow)
├── README.md                               # Overview, use cases, architecture, benefits & install guide
├── LICENSE                                 # MIT License
├── scripts/
│   └── adherence-ledger.mjs                # Zero-dependency Node.js benchmark ledger & 6-gate CLI
└── references/
    ├── PM-VERIFICATION-PLAYBOOK.md         # Platform-specific live capture recipes & 8 LLM adherence traps
    └── CONTRACT-TEMPLATE.md                # Templates for alignment briefs, REQ decomposition & PM sign-off
```

---

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Wildwood AI.
