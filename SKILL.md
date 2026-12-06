---
name: task-adherence
description: >-
  Enforces strict, benchmark-style end-to-end task adherence like a rigorous
  Project Manager so every single detail of a user's request is actually
  implemented, visually and behaviorally verified in the running app or website,
  and proven free of unintended UI drift or broken features — complete with a
  live Flowbite Tailwind Project Manager dashboard inside Antigravity's internal
  browser. Use whenever the user requests UI/UX changes, layout or visual fixes,
  multi-part feature requests, bug-fix lists, or asks to guarantee complete task
  adherence and looping verification before reporting completion.
---

# Task Adherence & Project-Manager Verification Skill

Use this skill to treat every user request as a **scored acceptance benchmark** where **100% of requested items — including every small detail — must be proven complete on the real running app or website**, with **zero unintended UI changes** and **zero broken existing features**, tracked live inside a **Flowbite Tailwind Project Manager dashboard** in Antigravity's internal browser.

> **Core Anti-Failure Rule:** Never mark a requirement done by reading code, trusting a clean build, or skimming a diff. Models fail adherence when they miss small prompt clauses, build the wrong target or inspect stale binaries, quietly drop edge cases, or ship changes that look almost identical to before. This skill eliminates those failure modes through **Baseline Capture → Atomic Benchmark Contract + Live PM Dashboard → Alignment Gate → Normal Implementation → Looping PM Runtime Audit → Regression Gate**.

---

## Mandatory 6-Phase Workflow

Execute Phases 1–6 in order. Do **not** skip Phase 1 (Baseline), Phase 2 Dashboard Launch, or Phase 5–6 (Live PM Verification & Regression Gate).

### Phase 1 · Scope Identification & Pre-Change Baseline (BEFORE Any Edits)
Before modifying a single line of code:
1. **Pinpoint the exact target area** the user wants changed (specific screens, views, components, routes, window modes, menus, interactions, or workflows) AND identify adjacent UI/features that share the same layout, state, or code paths.
2. **Initialize the Adherence Benchmark Ledger** ([scripts/adherence-ledger.mjs](./scripts/adherence-ledger.mjs)) in the conversation scratch directory (never inside the user's git repo unless requested; replace `<skill_dir>` with the folder containing this `SKILL.md`, e.g., `~/.gemini/config/skills/task-adherence`):
   ```bash
   node "<skill_dir>/scripts/adherence-ledger.mjs" init \
     --file "<scratch_dir>/adherence-contract.json" \
     --title "<short task title>" \
     --target "<app or website + exact target area>"
   ```
3. **Run and inspect the CURRENT app or website** prior to making changes:
   - Capture real **BEFORE screenshots** of every affected view/state (e.g., default, active/playing, paused, maximized/fullscreen, mobile/narrow viewport — whatever states the task touches).
   - Document the **current UI geometry & appearance** (exact spacing, borders, visibility, control placement, colors, layout proportions) so you can later prove a real visual delta.
   - Document the **current working functionality & adjacent UI** (every neighboring panel, button, menu, shortcut, and feature that currently works and MUST remain intact unless the user approved changing it).
4. Record the baseline in the ledger (`baseline` subcommand) and inspect the BEFORE screenshots directly with `read_file`.

### Phase 2 · Atomic Benchmark Contract & Live Visual PM Dashboard
1. Re-read the user's prompt sentence by sentence, clause by clause, and convert **every single ask** — no matter how small — into an atomic, testable benchmark item (`REQ-01`, `REQ-02`, ...):
   - **One requirement = one concrete ask.** Never bundle two distinct user requests into a single vague checkbox.
   - For every `REQ-XX`, document:
     1. **Short PM Title, Priority & Category** (`--title`, `--priority critical|high|medium|low`, `--category UI|Layout|Feature|Bugfix|...`).
     2. **Verbatim user intent** (`--quote`: exact quote or faithful paraphrase of what the user asked for).
     3. **Objective Pass Criteria** (`--criteria`: concrete visual, geometric, or behavioral benchmark — e.g., *"Recessed toolstrip box height hugs buttons within 4px top/bottom; buttons sit flush left/center/right with zero empty right void"*, NOT *"toolstrip looks cleaner"*).
     4. **Exact Runtime Verification Method** (`--verify`: exact live state, interaction, screenshot, DOM/pixel check, or measurement that will prove pass/fail).
     5. **Optional per-REQ BEFORE screenshots** (`--before-screenshots`) when a specific view maps to that requirement (enables instant Before-vs-After diffing in the task drawer).
   - Register every requirement with `adherence-ledger.mjs add-req`. See [references/CONTRACT-TEMPLATE.md](./references/CONTRACT-TEMPLATE.md) for the full schema and examples.

2. **Auto-Launch the Visual Flowbite PM Dashboard in Antigravity's Internal Browser:**
   Immediately after registering the baseline and initial `REQ-01..REQ-N` items, start the zero-dependency live dashboard server as a background daemon (`IsDaemon: true`, `WaitMsBeforeAsync: 3000`):
   ```bash
   node "<skill_dir>/scripts/adherence-ledger.mjs" dashboard \
     --file "<scratch_dir>/adherence-contract.json"
   ```
   - Read the printed `DASHBOARD_URL=http://127.0.0.1:<port>` from stdout.
   - **In Antigravity:** Open `DASHBOARD_URL` directly inside Antigravity's built-in internal browser by invoking the `browser` subagent (navigate to `DASHBOARD_URL` and confirm the Flowbite Project Manager board loads with live SSE sync). Keep any model lock rules intact — never downgrade or override the user's selected model.
   - **In other agents (Claude Code / Codex / Cursor):** Print `DASHBOARD_URL` so the user can open the live Flowbite Project Manager in any local browser, or skip cleanly in strictly headless/non-browser runs.
   - The dashboard streams live updates over **Server-Sent Events (SSE)** whenever `adherence-ledger.mjs` writes to the JSON contract, organized across three integrated tabs (**1. Tasks & Kanban Board** with Board/Table toggle, **2. Live Verification & Gates** with SVG trajectory chart and `G1–G6` checklist, and **3. Verified Items & Sign-Off**), plus a slide-over Before-vs-After screenshot drawer, sticky bottom progress dock, and interactive PM controls (add tasks, leave PM notes, flag **Needs Fix**, or approve the Phase 3 Alignment Gate directly in the UI).

### Phase 3 · Clarification, UI Options & Feature-Impact Alignment Gate
Before writing implementation code, evaluate three mandatory alignment questions:
1. **Ambiguity Check:** Did the user leave any part of the task underspecified, contradictory, or open to interpretation (exact behavior, edge-case handling, default state, copy, threshold, or scope)?
   - **If YES:** Come back to the user and ask crisp, specific questions (use `ask_question` for structured choices or short numbered questions) before guessing.
2. **UI Change Options Check:** Does completing the task require UI/visual/layout changes whose exact look wasn't fully dictated by the user?
   - **If YES:** Present **2–3 concrete UI options** (clearly explaining layout/visual differences, trade-offs, and your recommended option — with a quick mockup/diagram when helpful) so the user approves the visual direction BEFORE you build it.
3. **Existing Feature Impact Check:** Will your planned changes alter, relocate, hide, or affect **any existing feature, workflow, shortcut, or UI behavior**?
   - **If YES:** Explicitly inform the user **which existing features will be affected, exactly how they will change, and any alternatives**, and wait for their feedback/approval before proceeding.

Record the gate decision (`adherence-ledger.mjs set-alignment --status pending-user|approved|clear ...`).
- Users may respond in chat **or** click **Approve Alignment** right inside the live Flowbite dashboard banner (check `adherence-ledger.mjs status` if they acted in the UI).
- *Fast-path rule:* If the user's request is 100% unambiguous, specifies the exact desired change, requires no unrequested UI redesign, and impacts zero existing features, mark `--status clear` and proceed straight to Phase 4 without stalling the user.

### Phase 4 · Normal Implementation (With Live PM Board Transitions)
Implement the approved changes using your normal engineering workflow — **do not alter how you write, refactor, or build code**.
- Keep the `REQ-01..REQ-N` checklist open as your spec while coding, and avoid touching unrelated UI or features outside the approved scope.
- Advance items cleanly on the live PM board as you work so the user sees real-time progress in Antigravity's internal browser:
  ```bash
  node "<skill_dir>/scripts/adherence-ledger.mjs" update-req \
    --file "<scratch_dir>/adherence-contract.json" \
    --id REQ-01 --status IN_PROGRESS
  ```
- When an item is ready for live PM verification, optionally move it to `IN_REVIEW`. (`update-req` deliberately blocks setting `PASS` — only `record-check` with concrete runtime evidence can verify a task `PASS`.)

### Phase 5 · Project-Manager Runtime Verification Loop (Check Every Item Live!)
Once implementation is built, **switch hats from Developer to skeptical Project Manager** grading whether the model actually finished the benchmark. Read [references/PM-VERIFICATION-PLAYBOOK.md](./references/PM-VERIFICATION-PLAYBOOK.md) for platform-specific capture, dashboard diffing, and anti-false-pass checks.

1. **Verify You Are Running the Fresh Build:**
   - Rebuild/bundle/restart the actual target binary, desktop app, or web server.
   - Confirm you are NOT inspecting a stale installed app, stale dev server, cached stylesheet, or wrong entrypoint (e.g., launcher vs studio app, dev vs prod build).
2. **Audit `REQ-01` → `REQ-N` One by One on the Running App/Website:**
   - Exercise each requirement interactively on the live app/website across **all relevant states** (initial open, active/playing, paused, resized, maximized/fullscreen, secondary tabs, keyboard/mouse flows).
   - Capture fresh **AFTER screenshots** (and pixel/DOM/behavioral logs where applicable).
   - **Mandatory Before-vs-After Visual Diff:** Open BOTH the Phase 1 BEFORE screenshot and the new AFTER screenshot with `read_file` and compare them directly! Explicitly ask:
     - *Did the change actually visibly/behaviorally happen, or does it still look very similar to BEFORE?*
     - *Does it satisfy 100% of the user's exact words — not 80%, not "close enough"?*
   - Log every check via `adherence-ledger.mjs record-check` with concrete `--evidence`, `--before-vs-after`, and `--after-screenshots` (which immediately appear in the Flowbite task drawer's Before-vs-After comparison panel). **Code reading, build output, diff inspection, or unit-test-only excuses are rejected automatically.**
3. **Sync Any User PM Feedback from the Dashboard:**
   - Run `adherence-ledger.mjs status --file "<scratch_dir>/adherence-contract.json"` to inspect any tasks the user added, PM notes they left, or items they flagged **Needs Fix** inside the Flowbite dashboard. Address every one before moving to Phase 6.
4. **Strict Fix-and-Reloop Rule:**
   - If **ANY** requirement is `FAIL` or `PARTIAL`:
     1. Diagnose the root cause (including why the first attempt didn't take effect — e.g., layout constraint overridden, image intrinsic height, different codepath/window, CSS specificity, focus stealing).
     2. Fix it.
     3. Rebuild/restart and re-capture fresh AFTER screenshots (increment round number in filename).
     4. Re-verify the failed item **and** any coupled items.
   - **Repeat this loop until EVERY SINGLE `REQ-XX` is verified `PASS` with fresh runtime evidence.** Never rationalize a partial fix or silently drop a hard requirement.

### Phase 6 · Unintended UI Drift, Feature Regression Audit & Final Benchmark Gate
Before reporting completion to the user, verify you didn't break or alter anything they didn't ask to change:
1. **Unintended UI Drift Audit:** Compare AFTER screenshots of surrounding and non-targeted UI areas (headers, sidebars, docks, borders, typography, colors, margins, maximized/responsive layouts) against Phase 1 BEFORE screenshots.
   - If ANY unrequested visual change slipped in, **fix or revert it immediately** and re-capture!
   - Record the result via `adherence-ledger.mjs record-regression --kind ui-drift ...`.
2. **Existing Feature Integrity Audit:** Smoke-test every existing feature documented in Phase 1 Baseline (adjacent buttons, navigation/tabs, shortcuts, modals, playback/state persistence, forms/exports) on the running app/website.
   - If ANY existing feature broke or degraded, **fix it immediately** and re-verify!
   - Record the result via `adherence-ledger.mjs record-regression --kind feature ...`.
3. **Run the Hard Benchmark Gate (MUST Exit `0`):**
   ```bash
   node "<skill_dir>/scripts/adherence-ledger.mjs" gate \
     --file "<scratch_dir>/adherence-contract.json" \
     --markdown "<scratch_dir>/adherence-report.md"
   ```
   - Do **NOT** report task completion if `gate` returns a non-zero exit code.
4. **Final Response to User:** Include a concise **PM Benchmark Sign-Off Table** listing every `REQ-XX`, its verified `PASS` status, the exact live runtime evidence (including before → after confirmation), confirmation of **0 unintended UI drift** and **0 broken features**, and the live **Flowbite PM Dashboard URL** (showing 100% green `6/6 Gates PASS` so the user can inspect diffs or export the Markdown report).
