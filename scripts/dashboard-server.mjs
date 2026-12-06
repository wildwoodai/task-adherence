#!/usr/bin/env node
/**
 * dashboard-server.mjs
 * Zero-dependency loopback HTTP + Server-Sent Events (SSE) server for the
 * Task Adherence Flowbite Tailwind Project Manager Dashboard.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addNote,
  addRequirement,
  computePhase,
  evaluateGates,
  loadLedger,
  parseArgs,
  recordCheck,
  renderMarkdown,
  setAlignment,
  updateRequirement,
} from './adherence-ledger.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DASHBOARD_HTML_PATH = path.resolve(__dirname, '../assets/dashboard.html');
const MAX_BODY_BYTES = 256 * 1024;

const IMAGE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(text),
  });
  res.end(text);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body exceeds 256 KiB limit.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error(`Invalid JSON body: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function collectAllowedImagePaths(ledger) {
  const allowed = new Set();
  const addPath = (p) => {
    if (typeof p === 'string' && p.trim()) {
      allowed.add(path.resolve(p.trim()));
    }
  };
  for (const s of ledger.baseline?.screenshots || []) addPath(s);
  for (const r of ledger.requirements || []) {
    for (const s of r.beforeScreenshots || []) addPath(s);
    for (const s of r.afterScreenshots || []) addPath(s);
    for (const h of r.history || []) {
      for (const s of h.afterScreenshots || []) addPath(s);
    }
  }
  for (const reg of ledger.regressions || []) {
    for (const s of reg.screenshots || []) addPath(s);
    for (const h of reg.history || []) {
      for (const s of h.screenshots || []) addPath(s);
    }
  }
  return allowed;
}

function buildStatePayload(ledgerPath) {
  const ledger = loadLedger(ledgerPath);
  const evaluation = evaluateGates(ledger);
  const phase = computePhase(ledger, evaluation);
  const markdown = renderMarkdown(ledger, evaluation);
  return {
    ledger,
    evaluation,
    phase,
    markdown,
    ledgerPath,
    serverTime: new Date().toISOString(),
  };
}

export async function startDashboardServer({ ledgerPath, host = '127.0.0.1', port = 0 }) {
  const resolvedLedger = path.resolve(ledgerPath);
  if (!fs.existsSync(resolvedLedger)) {
    throw new Error(`Ledger file does not exist: ${resolvedLedger}`);
  }
  if (!fs.existsSync(DASHBOARD_HTML_PATH)) {
    throw new Error(`Dashboard UI template missing: ${DASHBOARD_HTML_PATH}`);
  }

  const sseClients = new Set();
  let lastFingerprint = '';

  const getFileFingerprint = () => {
    try {
      const stat = fs.statSync(resolvedLedger);
      return `${stat.mtimeMs}:${stat.size}`;
    } catch {
      return '';
    }
  };

  lastFingerprint = getFileFingerprint();

  const broadcastState = (reason = 'update') => {
    if (sseClients.size === 0) return;
    try {
      const payload = buildStatePayload(resolvedLedger);
      const dataLine = `event: state\ndata: ${JSON.stringify({ ...payload, reason })}\n\n`;
      for (const client of Array.from(sseClients)) {
        try {
          client.write(dataLine);
        } catch {
          sseClients.delete(client);
        }
      }
    } catch {
      // Transient atomic-replace read window; next poll/event will succeed.
    }
  };

  // Watch ledger directory + lightweight polling fallback for reliable SSE across platforms
  let debounceTimer = null;
  const triggerSync = (reason = 'disk') => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const fp = getFileFingerprint();
      if (fp && fp !== lastFingerprint) {
        lastFingerprint = fp;
        broadcastState(reason);
      }
    }, 80);
  };

  let dirWatcher = null;
  try {
    const ledgerDir = path.dirname(resolvedLedger);
    const ledgerBase = path.basename(resolvedLedger);
    dirWatcher = fs.watch(ledgerDir, (_eventType, filename) => {
      if (!filename || filename === ledgerBase || String(filename).startsWith(ledgerBase)) {
        triggerSync('fs-watch');
      }
    });
    dirWatcher.on('error', () => {});
  } catch {
    dirWatcher = null;
  }

  const pollInterval = setInterval(() => {
    const fp = getFileFingerprint();
    if (fp && fp !== lastFingerprint) {
      lastFingerprint = fp;
      broadcastState('poll');
    }
  }, 600);
  pollInterval.unref?.();

  const heartbeatInterval = setInterval(() => {
    for (const client of Array.from(sseClients)) {
      try {
        client.write(': heartbeat\n\n');
      } catch {
        sseClients.delete(client);
      }
    }
  }, 20000);
  heartbeatInterval.unref?.();

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = urlObj.pathname;
      const method = (req.method || 'GET').toUpperCase();

      // 1. Main Flowbite Project Manager HTML
      if (method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const html = fs.readFileSync(DASHBOARD_HTML_PATH, 'utf8');
        sendText(res, 200, html, 'text/html; charset=utf-8');
        return;
      }

      // 2. Live state JSON
      if (method === 'GET' && pathname === '/api/state') {
        const payload = buildStatePayload(resolvedLedger);
        sendJson(res, 200, payload);
        return;
      }

      // 3. Markdown report download/export
      if (method === 'GET' && pathname === '/api/report.md') {
        const payload = buildStatePayload(resolvedLedger);
        res.writeHead(200, {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': 'attachment; filename="adherence-report.md"',
          'Cache-Control': 'no-store',
        });
        res.end(payload.markdown);
        return;
      }

      // 4. Server-Sent Events live stream
      if (method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
        res.write('retry: 1500\n\n');
        sseClients.add(res);
        try {
          const initial = buildStatePayload(resolvedLedger);
          res.write(`event: state\ndata: ${JSON.stringify({ ...initial, reason: 'init' })}\n\n`);
        } catch {
          // ignore
        }
        req.on('close', () => {
          sseClients.delete(res);
        });
        return;
      }

      // 5. Allowlisted screenshot image proxy (strictly limited to paths in the ledger)
      if (method === 'GET' && pathname === '/api/image') {
        const requested = urlObj.searchParams.get('path') || '';
        if (!requested.trim()) {
          sendJson(res, 400, { error: 'Missing required ?path= parameter.' });
          return;
        }
        const resolvedImg = path.resolve(requested);
        const ledger = loadLedger(resolvedLedger);
        const allowed = collectAllowedImagePaths(ledger);
        if (!allowed.has(resolvedImg)) {
          sendJson(res, 403, { error: 'Forbidden: requested image is not registered in this ledger.' });
          return;
        }
        if (!fs.existsSync(resolvedImg)) {
          sendJson(res, 404, { error: 'Image file not found on disk.' });
          return;
        }
        const ext = path.extname(resolvedImg).toLowerCase();
        const mime = IMAGE_MIME[ext] || 'application/octet-stream';
        const data = fs.readFileSync(resolvedImg);
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': data.length,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(data);
        return;
      }

      // 6. Add new requirement from PM Dashboard UI
      if (method === 'POST' && pathname === '/api/requirements') {
        const body = await readJsonBody(req);
        const { requirement } = addRequirement(resolvedLedger, {
          id: body.id,
          title: body.title,
          quote: body.quote,
          criteria: body.criteria,
          verify: body.verify,
          priority: body.priority || 'medium',
          category: body.category || 'General',
          actor: 'user',
        });
        lastFingerprint = getFileFingerprint();
        broadcastState('ui-add-req');
        sendJson(res, 201, { ok: true, requirement, state: buildStatePayload(resolvedLedger) });
        return;
      }

      // 7. Add PM note to a requirement
      const noteMatch = /^\/api\/requirements\/([^/]+)\/notes$/.exec(pathname);
      if (method === 'POST' && noteMatch) {
        const reqId = decodeURIComponent(noteMatch[1]);
        const body = await readJsonBody(req);
        const { requirement } = addNote(resolvedLedger, {
          id: reqId,
          note: body.note,
          author: body.author || 'user',
        });
        lastFingerprint = getFileFingerprint();
        broadcastState('ui-add-note');
        sendJson(res, 200, { ok: true, requirement, state: buildStatePayload(resolvedLedger) });
        return;
      }

      // 8. Record live verification check from PM Dashboard Drawer
      const checkMatch = /^\/api\/requirements\/([^/]+)\/check$/.exec(pathname);
      if (method === 'POST' && checkMatch) {
        const reqId = decodeURIComponent(checkMatch[1]);
        const body = await readJsonBody(req);
        const { requirement, entry } = recordCheck(resolvedLedger, {
          id: reqId,
          status: body.status,
          evidence: body.evidence,
          beforeVsAfter: body.beforeVsAfter || '',
          actor: body.actor || 'user',
        });
        lastFingerprint = getFileFingerprint();
        broadcastState('ui-record-check');
        sendJson(res, 200, { ok: true, requirement, entry, state: buildStatePayload(resolvedLedger) });
        return;
      }

      // 9. Update requirement fields or flag Needs Fix from PM Dashboard UI
      const reqMatch = /^\/api\/requirements\/([^/]+)$/.exec(pathname);
      if (method === 'PATCH' && reqMatch) {
        const reqId = decodeURIComponent(reqMatch[1]);
        const body = await readJsonBody(req);

        if (body.flagNeedsFix) {
          const reason =
            typeof body.reason === 'string' && body.reason.trim().length >= 12
              ? body.reason.trim()
              : 'Flagged as Needs Fix from the Project Manager dashboard during live review.';
          const { requirement, entry } = recordCheck(resolvedLedger, {
            id: reqId,
            status: body.partial ? 'PARTIAL' : 'FAIL',
            evidence: reason,
            beforeVsAfter: typeof body.beforeVsAfter === 'string' ? body.beforeVsAfter : '',
            actor: 'user',
          });
          lastFingerprint = getFileFingerprint();
          broadcastState('ui-flag-needs-fix');
          sendJson(res, 200, { ok: true, requirement, entry, state: buildStatePayload(resolvedLedger) });
          return;
        }

        const { requirement, changes } = updateRequirement(resolvedLedger, {
          id: reqId,
          status: body.status,
          title: body.title,
          priority: body.priority,
          category: body.category,
          note: body.note,
          author: body.author || 'user',
          actor: 'user',
        });
        lastFingerprint = getFileFingerprint();
        broadcastState('ui-update-req');
        sendJson(res, 200, { ok: true, requirement, changes, state: buildStatePayload(resolvedLedger) });
        return;
      }

      // 10. Approve / update Phase 3 Alignment Gate from PM Dashboard UI
      if (method === 'POST' && pathname === '/api/alignment') {
        const body = await readJsonBody(req);
        const saved = setAlignment(resolvedLedger, {
          status: body.status || 'approved',
          userFeedback: body.userFeedback,
          questions: body.questions,
          uiOptions: body.uiOptions,
          featureImpacts: body.featureImpacts,
          actor: 'user',
        });
        lastFingerprint = getFileFingerprint();
        broadcastState('ui-alignment');
        sendJson(res, 200, { ok: true, alignment: saved.alignment, state: buildStatePayload(resolvedLedger) });
        return;
      }

      sendJson(res, 404, { error: `Not found: ${method} ${pathname}` });
    } catch (err) {
      const status = err?.isLedgerError ? 400 : 500;
      sendJson(res, status, { error: err?.message || String(err) });
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const url = `http://${host}:${actualPort}`;

  const close = () =>
    new Promise((resolve) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(pollInterval);
      clearInterval(heartbeatInterval);
      try {
        dirWatcher?.close();
      } catch {
        // ignore
      }
      for (const client of Array.from(sseClients)) {
        try {
          client.end();
        } catch {
          // ignore
        }
      }
      sseClients.clear();
      server.close(() => resolve());
    });

  return { url, host, port: actualPort, server, close };
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1]);
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file || typeof args.file !== 'string') {
    console.error('Usage: node dashboard-server.mjs --file <adherence-contract.json> [--port 0] [--host 127.0.0.1]');
    process.exit(1);
  }
  const host = typeof args.host === 'string' && args.host.trim() ? args.host.trim() : '127.0.0.1';
  if (host !== '127.0.0.1' && host !== 'localhost') {
    console.error(`Refusing to bind to non-loopback host "${host}". Use 127.0.0.1 or localhost.`);
    process.exit(1);
  }
  const port = args.port !== undefined && args.port !== true ? Number(args.port) : 0;
  startDashboardServer({ ledgerPath: args.file, host, port })
    .then((handle) => {
      console.log('TASK_ADHERENCE_DASHBOARD_READY');
      console.log(`DASHBOARD_URL=${handle.url}`);
      console.log(`LEDGER_FILE=${path.resolve(args.file)}`);
      const shutdown = () => handle.close().finally(() => process.exit(0));
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error(`ERROR: ${err.message}`);
      process.exit(1);
    });
}
