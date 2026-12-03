#!/usr/bin/env node
/**
 * adherence-ledger.mjs
 * Zero-dependency Project-Manager benchmark ledger & exit-code gate
 * for the Antigravity `task-adherence` skill.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const VALID_REQ_STATUS = new Set(['PASS', 'FAIL', 'PARTIAL']);
const VALID_ALIGN_STATUS = new Set(['clear', 'pending-user', 'approved']);
const VALID_REG_KIND = new Set(['ui-drift', 'feature']);
const VALID_REG_STATUS = new Set(['PASS', 'FAIL']);

// Patterns that indicate someone tried to pass a requirement by reading code/building
// instead of actually running and inspecting the app/website.
const CODE_ONLY_EXCUSES = [
  /^\s*(read|checked|inspected|verified|reviewed)\s+(the\s+)?(code|source|file|xaml|css|diff|implementation)\b[^.]*\.?\s*$/i,
  /^\s*(build|compile|typecheck)\s+(passed|succeeded|clean)\b[^.]*\.?\s*$/i,
  /^\s*(looks?\s+good|done|fixed|implemented|completed|lgtm)\s*\.?\s*$/i,
];

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

function splitCsv(val) {
  if (!val || typeof val !== 'string') return [];
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function nowIso() {
  return new Date().toISOString();
}

function die(msg, code = 1) {
  console.error(`ERROR: ${msg}`);
  process.exit(code);
}

function ensureFileArg(args) {
  if (!args.file || typeof args.file !== 'string') {
    die('Missing required --file <path/to/adherence-contract.json>');
  }
  return path.resolve(args.file);
}

function loadLedger(filePath) {
  if (!fs.existsSync(filePath)) {
    die(`Ledger file not found: ${filePath} (run 'init' first)`);
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    die(`Failed to parse ledger JSON at ${filePath}: ${err.message}`);
  }
}

function saveLedger(filePath, data) {
  data.updatedAt = nowIso();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function verifyExistingPaths(pathsList, label) {
  const missing = [];
  for (const p of pathsList) {
    if (!fs.existsSync(p)) {
      missing.push(p);
    }
  }
  if (missing.length > 0) {
    return `${label} path(s) do not exist on disk: ${missing.join(', ')}`;
  }
  return null;
}

function validateEvidence(evidence, status) {
  if (!evidence || typeof evidence !== 'string' || evidence.trim().length < 12) {
    return 'Evidence must be a concrete observation (>= 12 characters), not empty or terse.';
  }
  if (status === 'PASS') {
    for (const rx of CODE_ONLY_EXCUSES) {
      if (rx.test(evidence.trim())) {
        return `Rejected static/non-runtime PASS evidence: "${evidence.trim()}". You MUST run the actual app or website and record concrete live runtime/visual evidence!`;
      }
    }
  }
  return null;
}

function cmdInit(args) {
  const filePath = ensureFileArg(args);
  const title = typeof args.title === 'string' ? args.title.trim() : '';
  const target = typeof args.target === 'string' ? args.target.trim() : '';
  if (!title) die('Missing required --title "<short task title>"');
  if (!target) die('Missing required --target "<app/website + target area>"');

  const ledger = {
    schemaVersion: 1,
    title,
    target,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    baseline: {
      documented: false,
      uiState: '',
      functionality: '',
      screenshots: [],
      protectedAreas: [],
      updatedAt: null,
    },
    alignment: {
      status: 'unset', // unset | clear | pending-user | approved
      questions: '',
      uiOptions: '',
      featureImpacts: '',
      userFeedback: '',
      updatedAt: null,
    },
    requirements: [],
    regressions: [],
  };

  saveLedger(filePath, ledger);
  console.log(`Initialized adherence ledger: ${filePath}`);
}

function cmdBaseline(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);

  const uiState = typeof args.ui === 'string' ? args.ui.trim() : ledger.baseline.uiState;
  const functionality =
    typeof args.functionality === 'string'
      ? args.functionality.trim()
      : ledger.baseline.functionality;

  if (!uiState) die('Baseline requires --ui "<current UI state before changes>"');
  if (!functionality) {
    die('Baseline requires --functionality "<current working features before changes>"');
  }

  const newShots = splitCsv(args.screenshots);
  const shotErr = verifyExistingPaths(newShots, 'Baseline screenshot');
  if (shotErr) die(shotErr);

  const newProtected = splitCsv(args.protected);

  ledger.baseline.documented = true;
  ledger.baseline.uiState = uiState;
  ledger.baseline.functionality = functionality;
  ledger.baseline.screenshots = Array.from(new Set([...ledger.baseline.screenshots, ...newShots]));
  ledger.baseline.protectedAreas = Array.from(
    new Set([...ledger.baseline.protectedAreas, ...newProtected])
  );
  ledger.baseline.updatedAt = nowIso();

  saveLedger(filePath, ledger);
  console.log(
    `Recorded baseline (${ledger.baseline.screenshots.length} screenshot(s), ${ledger.baseline.protectedAreas.length} protected area(s)).`
  );
}

function cmdAddReq(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);

  const quote = typeof args.quote === 'string' ? args.quote.trim() : '';
  const criteria = typeof args.criteria === 'string' ? args.criteria.trim() : '';
  const verify = typeof args.verify === 'string' ? args.verify.trim() : '';

  if (!quote) die('Missing required --quote "<verbatim user ask>"');
  if (!criteria) die('Missing required --criteria "<objective pass benchmark>"');
  if (!verify) die('Missing required --verify "<live runtime verification method>"');

  const id =
    typeof args.id === 'string' && args.id.trim()
      ? args.id.trim().toUpperCase()
      : `REQ-${String(ledger.requirements.length + 1).padStart(2, '0')}`;

  if (ledger.requirements.some((r) => r.id === id)) {
    die(`Requirement ${id} already exists.`);
  }

  ledger.requirements.push({
    id,
    quote,
    criteria,
    verify,
    status: 'PENDING',
    latestRound: 0,
    latestEvidence: '',
    latestBeforeVsAfter: '',
    afterScreenshots: [],
    history: [],
  });

  saveLedger(filePath, ledger);
  console.log(`Added ${id}: ${quote}`);
}

function cmdSetAlignment(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);

  const status = typeof args.status === 'string' ? args.status.trim().toLowerCase() : '';
  if (!VALID_ALIGN_STATUS.has(status)) {
    die(`Invalid --status "${status}". Must be one of: clear, pending-user, approved`);
  }

  ledger.alignment = {
    status,
    questions: typeof args.questions === 'string' ? args.questions.trim() : ledger.alignment.questions,
    uiOptions:
      typeof args['ui-options'] === 'string'
        ? args['ui-options'].trim()
        : ledger.alignment.uiOptions,
    featureImpacts:
      typeof args['feature-impacts'] === 'string'
        ? args['feature-impacts'].trim()
        : ledger.alignment.featureImpacts,
    userFeedback:
      typeof args['user-feedback'] === 'string'
        ? args['user-feedback'].trim()
        : ledger.alignment.userFeedback,
    updatedAt: nowIso(),
  };

  saveLedger(filePath, ledger);
  console.log(`Alignment gate updated: ${status}`);
}

function cmdRecordCheck(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);

  const id = typeof args.id === 'string' ? args.id.trim().toUpperCase() : '';
  const status = typeof args.status === 'string' ? args.status.trim().toUpperCase() : '';
  const evidence = typeof args.evidence === 'string' ? args.evidence.trim() : '';
  const beforeVsAfter =
    typeof args['before-vs-after'] === 'string' ? args['before-vs-after'].trim() : '';

  if (!id) die('Missing required --id <REQ-XX>');
  if (!VALID_REQ_STATUS.has(status)) {
    die(`Invalid --status "${status}". Must be PASS, FAIL, or PARTIAL.`);
  }

  const req = ledger.requirements.find((r) => r.id === id);
  if (!req) die(`Requirement ${id} not found in ledger.`);

  const evErr = validateEvidence(evidence, status);
  if (evErr) die(evErr);

  const afterShots = splitCsv(args['after-screenshots']);
  const shotErr = verifyExistingPaths(afterShots, 'After screenshot');
  if (shotErr) die(shotErr);

  const round =
    args.round && Number.isInteger(Number(args.round)) && Number(args.round) > 0
      ? Number(args.round)
      : req.latestRound + 1;

  const entry = {
    round,
    status,
    evidence,
    beforeVsAfter,
    afterScreenshots: afterShots,
    checkedAt: nowIso(),
  };

  req.history.push(entry);
  req.status = status;
  req.latestRound = round;
  req.latestEvidence = evidence;
  req.latestBeforeVsAfter = beforeVsAfter;
  if (afterShots.length > 0) {
    req.afterScreenshots = afterShots;
  }

  saveLedger(filePath, ledger);
  console.log(`Recorded ${id} Round ${round}: ${status}`);
}

function cmdRecordRegression(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);

  const kind = typeof args.kind === 'string' ? args.kind.trim().toLowerCase() : '';
  const area = typeof args.area === 'string' ? args.area.trim() : '';
  const status = typeof args.status === 'string' ? args.status.trim().toUpperCase() : '';
  const evidence = typeof args.evidence === 'string' ? args.evidence.trim() : '';

  if (!VALID_REG_KIND.has(kind)) {
    die(`Invalid --kind "${kind}". Must be ui-drift or feature.`);
  }
  if (!area) die('Missing required --area "<UI region or existing feature name>"');
  if (!VALID_REG_STATUS.has(status)) {
    die(`Invalid --status "${status}". Must be PASS or FAIL.`);
  }

  const evErr = validateEvidence(evidence, status);
  if (evErr) die(evErr);

  const shots = splitCsv(args.screenshots);
  const shotErr = verifyExistingPaths(shots, 'Regression screenshot');
  if (shotErr) die(shotErr);

  // Replace latest check for same (kind, area) while preserving history on the item
  const existing = ledger.regressions.find(
    (r) => r.kind === kind && r.area.toLowerCase() === area.toLowerCase()
  );
  if (existing) {
    existing.history.push({ status, evidence, screenshots: shots, checkedAt: nowIso() });
    existing.status = status;
    existing.evidence = evidence;
    existing.screenshots = shots.length > 0 ? shots : existing.screenshots;
    existing.checkedAt = nowIso();
  } else {
    ledger.regressions.push({
      kind,
      area,
      status,
      evidence,
      screenshots: shots,
      checkedAt: nowIso(),
      history: [{ status, evidence, screenshots: shots, checkedAt: nowIso() }],
    });
  }

  saveLedger(filePath, ledger);
  console.log(`Recorded regression [${kind}] "${area}": ${status}`);
}

function evaluateGates(ledger) {
  const blockers = [];

  // G1: Baseline documented
  const baselineOk =
    ledger.baseline?.documented === true &&
    Boolean(ledger.baseline.uiState?.trim()) &&
    Boolean(ledger.baseline.functionality?.trim());
  if (!baselineOk) {
    blockers.push('G1 [Baseline]: Pre-change UI & functionality baseline has not been documented.');
  } else {
    const missingBaseShots = (ledger.baseline.screenshots || []).filter((p) => !fs.existsSync(p));
    if (missingBaseShots.length > 0) {
      blockers.push(`G1 [Baseline]: Missing baseline screenshot(s): ${missingBaseShots.join(', ')}`);
    }
  }

  // G2: Alignment gate resolved
  const alignStatus = ledger.alignment?.status || 'unset';
  if (alignStatus !== 'clear' && alignStatus !== 'approved') {
    blockers.push(
      `G2 [Alignment]: Pre-implementation alignment gate is "${alignStatus}" (must be "clear" or "approved").`
    );
  }

  // G3: At least one requirement defined
  const reqs = ledger.requirements || [];
  if (reqs.length === 0) {
    blockers.push('G3 [Requirements]: Zero requirements registered in the contract.');
  }

  // G4: 100% requirements PASS with live runtime evidence
  let passedReqs = 0;
  for (const r of reqs) {
    if (r.status !== 'PASS') {
      blockers.push(
        `G4 [${r.id}]: Status is ${r.status} (must be PASS). Ask: "${r.quote}"`
      );
      continue;
    }
    const evErr = validateEvidence(r.latestEvidence, 'PASS');
    if (evErr) {
      blockers.push(`G4 [${r.id}]: Invalid PASS evidence — ${evErr}`);
      continue;
    }
    const missingShots = (r.afterScreenshots || []).filter((p) => !fs.existsSync(p));
    if (missingShots.length > 0) {
      blockers.push(`G4 [${r.id}]: Missing AFTER screenshot(s): ${missingShots.join(', ')}`);
      continue;
    }
    passedReqs++;
  }

  // G5: Unintended UI drift audit
  const uiDrifts = (ledger.regressions || []).filter((r) => r.kind === 'ui-drift');
  if (uiDrifts.length === 0) {
    blockers.push(
      'G5 [UI Drift]: No unintended UI drift regression check recorded (run record-regression --kind ui-drift).'
    );
  } else {
    for (const d of uiDrifts) {
      if (d.status !== 'PASS') {
        blockers.push(`G5 [UI Drift]: "${d.area}" is ${d.status} — ${d.evidence}`);
      }
    }
  }

  // G6: Existing feature integrity audit
  const featChecks = (ledger.regressions || []).filter((r) => r.kind === 'feature');
  if (featChecks.length === 0) {
    blockers.push(
      'G6 [Feature Regression]: No existing-feature regression check recorded (run record-regression --kind feature).'
    );
  } else {
    for (const f of featChecks) {
      if (f.status !== 'PASS') {
        blockers.push(`G6 [Feature Regression]: "${f.area}" is ${f.status} — ${f.evidence}`);
      }
    }
  }

  return {
    passed: blockers.length === 0,
    passedReqs,
    totalReqs: reqs.length,
    uiDriftCount: uiDrifts.length,
    featureCheckCount: featChecks.length,
    blockers,
  };
}

function renderMarkdown(ledger, evalResult) {
  const lines = [];
  lines.push(`# Task Adherence Benchmark Report — ${ledger.title}`);
  lines.push('');
  lines.push(`- **Target Area:** ${ledger.target}`);
  lines.push(`- **Overall Gate:** **${evalResult.passed ? 'PASS (100%)' : 'FAIL'}** (${evalResult.passedReqs}/${evalResult.totalReqs} requirements verified)`);
  lines.push(`- **Alignment Gate:** \`${ledger.alignment?.status || 'unset'}\``);
  lines.push(`- **Updated:** ${ledger.updatedAt}`);
  lines.push('');

  lines.push('## 1. Pre-Change Baseline');
  lines.push(`- **UI State Before:** ${ledger.baseline?.uiState || '_Not documented_'}`);
  lines.push(`- **Working Functionality Before:** ${ledger.baseline?.functionality || '_Not documented_'}`);
  if (ledger.baseline?.protectedAreas?.length) {
    lines.push(`- **Protected Non-Goals:** ${ledger.baseline.protectedAreas.join('; ')}`);
  }
  if (ledger.baseline?.screenshots?.length) {
    lines.push(`- **BEFORE Screenshots:** ${ledger.baseline.screenshots.map((s) => `\`${s}\``).join(', ')}`);
  }
  lines.push('');

  lines.push('## 2. Project-Manager Requirement Benchmark');
  lines.push('');
  lines.push('| Req | Verbatim User Intent | Result | Rounds | Live Runtime Evidence |');
  lines.push('|---|---|---|---|---|');
  for (const r of ledger.requirements || []) {
    const clean = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const ev = r.latestBeforeVsAfter
      ? `${r.latestEvidence} (Delta: ${r.latestBeforeVsAfter})`
      : r.latestEvidence || '_Not checked_';
    lines.push(
      `| \`${r.id}\` | ${clean(r.quote)} | **${r.status}** | ${r.latestRound} | ${clean(ev)} |`
    );
  }
  lines.push('');

  lines.push('## 3. Unintended UI Drift & Feature Regression Audit');
  lines.push('');
  lines.push('| Kind | Area / Feature | Result | Verification Evidence |');
  lines.push('|---|---|---|---|');
  for (const reg of ledger.regressions || []) {
    const clean = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push(`| \`${reg.kind}\` | ${clean(reg.area)} | **${reg.status}** | ${clean(reg.evidence)} |`);
  }
  lines.push('');

  if (evalResult.blockers.length > 0) {
    lines.push('## 4. Open Blockers (Fix & Re-Loop Required)');
    for (const b of evalResult.blockers) {
      lines.push(`- ${b}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function cmdStatus(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);
  const res = evaluateGates(ledger);
  console.log(`Task: ${ledger.title}`);
  console.log(`Target: ${ledger.target}`);
  console.log(`Baseline: ${ledger.baseline.documented ? 'DOCUMENTED' : 'MISSING'}`);
  console.log(`Alignment: ${ledger.alignment.status}`);
  console.log(`Requirements: ${res.passedReqs}/${res.totalReqs} PASS`);
  for (const r of ledger.requirements) {
    console.log(`  - ${r.id} [${r.status}, round ${r.latestRound}]: ${r.quote}`);
  }
  console.log(`Regressions: ${res.uiDriftCount} ui-drift, ${res.featureCheckCount} feature`);
  if (res.blockers.length > 0) {
    console.log(`Open Blockers (${res.blockers.length}):`);
    for (const b of res.blockers) console.log(`  * ${b}`);
  } else {
    console.log('GATE READY: ALL CHECKS PASS');
  }
}

function cmdGate(args) {
  const filePath = ensureFileArg(args);
  const ledger = loadLedger(filePath);
  const res = evaluateGates(ledger);

  if (typeof args.markdown === 'string' && args.markdown.trim()) {
    const mdPath = path.resolve(args.markdown.trim());
    fs.mkdirSync(path.dirname(mdPath), { recursive: true });
    fs.writeFileSync(mdPath, renderMarkdown(ledger, res), 'utf8');
    console.log(`Wrote PM benchmark report: ${mdPath}`);
  }

  if (res.passed) {
    console.log(
      `ADHERENCE GATE PASS: ${res.passedReqs}/${res.totalReqs} requirements verified, ${res.uiDriftCount} UI-drift check(s) PASS, ${res.featureCheckCount} feature check(s) PASS.`
    );
    process.exit(0);
  } else {
    console.error(`ADHERENCE GATE FAIL (${res.blockers.length} blocker(s)):`);
    for (const b of res.blockers) {
      console.error(`  - ${b}`);
    }
    process.exit(1);
  }
}

function runSelfTest() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-adherence-selftest-'));
  const ledgerPath = path.join(tmpDir, 'contract.json');
  const mdPath = path.join(tmpDir, 'report.md');
  const beforeShot = path.join(tmpDir, 'before.png');
  const afterShot = path.join(tmpDir, 'after_r2.png');
  fs.writeFileSync(beforeShot, 'fake-png-before');
  fs.writeFileSync(afterShot, 'fake-png-after');

  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Self-test assertion failed: ${msg}`);
  };

  try {
    // 1. Rejects lazy code-only PASS evidence
    assert(
      validateEvidence('Read code and verified Height=32', 'PASS') !== null,
      'must reject code-only PASS excuse'
    );
    assert(
      validateEvidence('Build succeeded cleanly', 'PASS') !== null,
      'must reject build-only PASS excuse'
    );
    assert(
      validateEvidence('Looks good', 'PASS') !== null,
      'must reject terse PASS excuse'
    );
    assert(
      validateEvidence(
        'Launched fresh app, captured after_r2.png, measured 32pt toolstrip box (was 74pt in before.png).',
        'PASS'
      ) === null,
      'must accept concrete runtime evidence'
    );

    // 2. Build ledger step by step and confirm gate fails until ALL 6 gates pass
    cmdInit({ file: ledgerPath, title: 'UI Fix Test', target: 'Top toolstrip' });
    let g = evaluateGates(loadLedger(ledgerPath));
    assert(!g.passed && g.blockers.length >= 5, 'fresh ledger must fail gate');

    cmdBaseline({
      file: ledgerPath,
      ui: 'Toolstrip box is 74pt tall with dead vertical padding',
      functionality: 'Play/Pause, zoom, scopes, and tabs work',
      screenshots: beforeShot,
      protected: 'Left sidebar, bottom dock',
    });
    cmdAddReq({
      file: ledgerPath,
      quote: 'Make top menu box tightly hug the buttons',
      criteria: 'Box <= 34pt tall around 24pt buttons',
      verify: 'Capture live Pro Mode screenshot and measure box height in pt',
    });
    cmdSetAlignment({ file: ledgerPath, status: 'pending-user', questions: 'Confirm 32pt height?' });
    g = evaluateGates(loadLedger(ledgerPath));
    assert(!g.passed && g.blockers.some((b) => b.includes('G2 [Alignment]')), 'pending-user must fail gate');

    cmdSetAlignment({ file: ledgerPath, status: 'approved', 'user-feedback': 'Yes, 32pt approved' });

    // Round 1 FAIL -> must fail gate
    cmdRecordCheck({
      file: ledgerPath,
      id: 'REQ-01',
      status: 'FAIL',
      evidence: 'Captured live Pro Mode PNG; box still rendered 74pt tall due to image intrinsic height.',
    });
    g = evaluateGates(loadLedger(ledgerPath));
    assert(!g.passed && g.blockers.some((b) => b.includes('REQ-01')), 'FAIL req must fail gate');

    // Round 2 PASS -> still fails until regression audits recorded
    cmdRecordCheck({
      file: ledgerPath,
      id: 'REQ-01',
      status: 'PASS',
      evidence: 'Rebuilt & ran app; captured after_r2.png; recessed channel measured 32pt hugging 24pt buttons.',
      'before-vs-after': '74pt dead space -> 32pt tight channel',
      'after-screenshots': afterShot,
    });
    g = evaluateGates(loadLedger(ledgerPath));
    assert(
      !g.passed &&
        g.blockers.some((b) => b.includes('G5 [UI Drift]')) &&
        g.blockers.some((b) => b.includes('G6 [Feature Regression]')),
      'missing regression checks must fail gate'
    );

    // Add both regression checks -> gate MUST now pass!
    cmdRecordRegression({
      file: ledgerPath,
      kind: 'ui-drift',
      area: 'Left sidebar & bottom dock',
      status: 'PASS',
      evidence: 'Compared before.png vs after_r2.png side-by-side; zero unintended shifts or clipping.',
      screenshots: afterShot,
    });
    cmdRecordRegression({
      file: ledgerPath,
      kind: 'feature',
      area: 'Spacebar play/pause & scopes toggle',
      status: 'PASS',
      evidence: 'Pressed Spacebar and toggled Scopes on running app; both behaved identically to baseline.',
    });

    const finalLedger = loadLedger(ledgerPath);
    g = evaluateGates(finalLedger);
    assert(g.passed && g.passedReqs === 1 && g.totalReqs === 1, 'complete ledger must pass gate');

    const md = renderMarkdown(finalLedger, g);
    fs.writeFileSync(mdPath, md, 'utf8');
    assert(md.includes('PASS (100%)') && md.includes('REQ-01'), 'markdown report must include PASS & REQ-01');

    console.log('SELF-TEST PASS: all 6 adherence gates, anti-fake-evidence guardrails, and loop history verified.');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function printHelp() {
  console.log(`adherence-ledger.mjs — Project-Manager Benchmark Gate for task-adherence skill

Commands:
  init               --file <json> --title <str> --target <str>
  baseline           --file <json> --ui <str> --functionality <str> [--screenshots <csv>] [--protected <csv>]
  add-req            --file <json> [--id REQ-01] --quote <str> --criteria <str> --verify <str>
  set-alignment      --file <json> --status <clear|pending-user|approved> [--questions <str>] [--ui-options <str>] [--feature-impacts <str>] [--user-feedback <str>]
  record-check       --file <json> --id <REQ-XX> --status <PASS|FAIL|PARTIAL> --evidence <str> [--before-vs-after <str>] [--round <N>] [--after-screenshots <csv>]
  record-regression  --file <json> --kind <ui-drift|feature> --area <str> --status <PASS|FAIL> --evidence <str> [--screenshots <csv>]
  status             --file <json>
  gate               --file <json> [--markdown <report.md>]
  --self-test        Run automated guardrail self-test
`);
}

const args = parseArgs(process.argv.slice(2));
if (args['self-test']) {
  runSelfTest();
  process.exit(0);
}

const cmd = args._[0];
switch (cmd) {
  case 'init':
    cmdInit(args);
    break;
  case 'baseline':
    cmdBaseline(args);
    break;
  case 'add-req':
    cmdAddReq(args);
    break;
  case 'set-alignment':
    cmdSetAlignment(args);
    break;
  case 'record-check':
    cmdRecordCheck(args);
    break;
  case 'record-regression':
    cmdRecordRegression(args);
    break;
  case 'status':
    cmdStatus(args);
    break;
  case 'gate':
    cmdGate(args);
    break;
  default:
    printHelp();
    process.exit(cmd ? 1 : 0);
}
