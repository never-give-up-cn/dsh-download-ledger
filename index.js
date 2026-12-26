import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { extractDownloads } from './lib/extract.js';

const STATE_VERSION = 2;
const MAX_COMMAND_CHARS = 200000;
const REQUEST_HEADER = 'x-download-ledger-request';
const STAT_TTL_MS = 5000;

const COMMAND_TOOLS = new Map([
  ['pwsh', (args) => args?.command],
  ['pwsh_persistent', (args) => args?.command],
  ['bash', (args) => args?.command],
  ['bash_persistent', (args) => args?.command],
  ['terminal_send', (args) => args?.text],
]);

const SLOT_KEY = Symbol.for('dsh.download-ledger.slot');
const slot = globalThis[SLOT_KEY] ?? (globalThis[SLOT_KEY] = { current: null });

function parseJson(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function dataRoot() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'download-ledger');
}

function sessionFile(dir, sessionId) {
  return path.join(dir, `${Buffer.from(String(sessionId), 'utf8').toString('base64url')}.jsonl`);
}

function optional(ctx, name) {
  try {
    if (typeof ctx.get !== 'function') return undefined;
    return ctx.get(name, false) ?? undefined;
  } catch {
    return undefined;
  }
}

function sameOrigin(req) {
  const host = req.headers.host;
  if (!host) return false;
  const origin = req.headers.origin;
  if (origin !== undefined) {
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      return false;
    }
    if (originHost !== host) return false;
  }
  return req.headers[REQUEST_HEADER] === '1';
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function entryFromEvent(session, event) {
  if (!event || event.type !== 'tool/call') return null;
  const extract = COMMAND_TOOLS.get(event.data?.name);
  if (!extract) return null;
  const args = parseJson(event.data.arguments);
  const raw = extract(args);
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const cwd = typeof args?.workdir === 'string' && args.workdir
    ? args.workdir
    : (session.header?.cwd ?? process.cwd());
  const downloads = extractDownloads(raw, { cwd, env: process.env });
  if (!downloads.length) return null;
  const command = raw.length > MAX_COMMAND_CHARS ? raw.slice(0, MAX_COMMAND_CHARS) : raw;
  const files = [];
  for (const item of downloads) {
    for (const file of item.files) {
      if (!files.some((existing) => existing.path === file.path)) files.push(file);
    }
  }
  return {
    id: `${session.id}:${event.seq}`,
    seq: Number(event.seq),
    sessionId: String(session.id),
    time: Number(event.time) || Date.now(),
    tool: String(event.data.name),
    command,
    commandTruncated: raw.length > MAX_COMMAND_CHARS,
    cwd,
    description: typeof args?.description === 'string' ? args.description : null,
    turn: event.data.turn,
    step: event.data.step,
    downloads,
    files,
  };
}

export function apply(ctx) {
  const root = dataRoot();
  const sessionsDir = path.join(root, 'sessions');
  const logger = ctx.logger('dsh-download-ledger');
  try {
    fs.mkdirSync(sessionsDir, { recursive: true });
  } catch (error) {
    logger.error('cannot create %s: %s', sessionsDir, String(error));
  }

  const entries = new Map();
  const seen = new Set();
  const titles = new Map();
  const haystacks = new Map();
  const expectedBytes = new Map();
  const statCache = new Map();
  const scanned = loadScanned();
  const backfill = {
    running: false,
    done: false,
    sessions: 0,
    scanned: 0,
    commands: 0,
    skipped: 0,
    error: null,
    startedAt: null,
    finishedAt: null,
  };
  let lastEntryAt = 0;
  let lastWriteAt = 0;
  let lastTitleRefresh = 0;
  let scannedDirty = false;
  const token = {};
  slot.current = token;
  const stopped = () => slot.current !== token;

  function scannedFile() {
    return path.join(root, 'scanned.json');
  }

  function loadScanned() {
    try {
      const value = parseJson(fs.readFileSync(scannedFile(), 'utf8'));
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  }

  function saveScanned() {
    if (!scannedDirty) return;
    scannedDirty = false;
    try {
      fs.writeFileSync(scannedFile(), JSON.stringify(scanned), 'utf8');
    } catch (error) {
      scannedDirty = true;
      logger.warn('cannot save scan watermark: %s', String(error));
    }
  }

  function sessionLogFiles() {
    const base = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'sessions');
    const found = [];
    let workspaces = [];
    try {
      workspaces = fs.readdirSync(base, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    } catch {
      return found;
    }
    for (const workspace of workspaces) {
      const workspaceDir = path.join(base, workspace);
      let sessions = [];
      try {
        sessions = fs.readdirSync(workspaceDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
      } catch {
        continue;
      }
      for (const session of sessions) {
        const sessionDir = path.join(workspaceDir, session);
        let files = [];
        try {
          files = fs.readdirSync(sessionDir);
        } catch {
          continue;
        }
        const file = files.find((name) => /^session\..*\.jsonl(\.zstd)?$/.test(name));
        if (!file) continue;
        const full = path.join(sessionDir, file);
        let mtimeMs = null;
        try {
          mtimeMs = fs.statSync(full).mtimeMs;
        } catch {
          mtimeMs = null;
        }
        found.push({ id: session.replace(/^session-/, ''), file: full, mtimeMs });
      }
    }
    return found;
  }

  function readLogFile(file) {
    const raw = fs.readFileSync(file);
    let text;
    try {
      text = file.endsWith('.zstd') ? zlib.zstdDecompressSync(raw).toString('utf8') : raw.toString('utf8');
    } catch {
      text = raw.toString('utf8');
    }
    let header = null;
    const collected = [];
    for (const line of text.split('\n')) {
      if (!line || !line.trim()) continue;
      if (!header) {
        const value = parseJson(line);
        if (value && value.type === 'session') header = value;
        continue;
      }
      if (!line.includes('"tool/call"')) continue;
      const value = parseJson(line);
      if (!value || value.type !== 'tool/call') continue;
      collected.push(value);
    }
    return { header, events: collected };
  }

  function indexEntry(entry) {
    seen.add(entry.id);
    const parts = [entry.command, entry.description || '', entry.cwd || ''];
    for (const item of entry.downloads || []) {
      if (item.category) parts.push(item.category);
      for (const url of item.urls || []) parts.push(url);
      for (const file of item.files || []) parts.push(file.path, file.raw || '');
    }
    haystacks.set(entry.id, parts.join('\n').toLowerCase());
    let list = entries.get(entry.sessionId);
    if (!list) {
      list = [];
      entries.set(entry.sessionId, list);
    }
    let index = list.length;
    while (index > 0 && list[index - 1].seq > entry.seq) index -= 1;
    list.splice(index, 0, entry);
    lastEntryAt = Math.max(lastEntryAt, entry.time);
  }

  function loadExisting() {
    let names = [];
    try {
      names = fs.readdirSync(sessionsDir);
    } catch {
      return;
    }
    for (const name of names) {
      if (!name.endsWith('.jsonl')) continue;
      const file = path.join(sessionsDir, name);
      let text = '';
      try {
        text = fs.readFileSync(file, 'utf8');
      } catch {
        continue;
      }
      try {
        lastWriteAt = Math.max(lastWriteAt, fs.statSync(file).mtimeMs);
      } catch {
        // Presentation-only.
      }
      const collected = [];
      let dirty = false;
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        const entry = parseJson(line);
        if (!entry || typeof entry.sessionId !== 'string' || typeof entry.seq !== 'number'
          || typeof entry.command !== 'string' || !Array.isArray(entry.downloads)) {
          dirty = true;
          continue;
        }
        if (seen.has(entry.id)) {
          dirty = true;
          continue;
        }
        indexEntry(entry);
        collected.push(entry);
      }
      if (dirty) {
        try {
          const body = collected.map((item) => JSON.stringify(item)).join('\n');
          fs.writeFileSync(file, body ? `${body}\n` : '', 'utf8');
        } catch (error) {
          logger.warn('cannot compact %s: %s', name, String(error));
        }
      }
      expectedBytes.set(name, collected.reduce((sum, item) => sum + Buffer.byteLength(JSON.stringify(item)) + 1, 0));
    }
    for (const list of entries.values()) list.sort((a, b) => a.seq - b.seq);
  }

  function compactFile(name) {
    const file = path.join(sessionsDir, name);
    const list = entries.get(Buffer.from(name.slice(0, -6), 'base64url').toString('utf8'));
    if (!list) return;
    const expected = expectedBytes.get(name) ?? 0;
    let size = 0;
    try {
      size = fs.statSync(file).size;
    } catch {
      return;
    }
    if (size <= expected * 1.2 + 64) return;
    try {
      const body = list.map((item) => JSON.stringify(item)).join('\n');
      fs.writeFileSync(file, body ? `${body}\n` : '', 'utf8');
      expectedBytes.set(name, Buffer.byteLength(body) + (body ? 1 : 0));
    } catch (error) {
      logger.warn('cannot compact %s: %s', name, String(error));
    }
  }

  function appendEntry(session, event) {
    const entry = entryFromEvent(session, event);
    if (!entry) return false;
    if (seen.has(entry.id)) return false;
    indexEntry(entry);
    lastWriteAt = Date.now();
    try {
      const line = `${JSON.stringify(entry)}\n`;
      const name = path.basename(sessionFile(sessionsDir, entry.sessionId));
      fs.appendFileSync(path.join(sessionsDir, name), line, 'utf8');
      expectedBytes.set(name, (expectedBytes.get(name) ?? 0) + Buffer.byteLength(line));
    } catch (error) {
      logger.warn('cannot append download record: %s', String(error));
    }
    return true;
  }

  function statOf(target) {
    if (!target) return { exists: null, size: null, mtime: null, isDirectory: false };
    if (!target.resolved) return { exists: null, size: null, mtime: null, isDirectory: false };
    const key = target.path;
    const cached = statCache.get(key);
    if (cached && Date.now() - cached.at < STAT_TTL_MS) return cached.value;
    let value = { exists: false, size: null, mtime: null, isDirectory: false };
    try {
      const stat = fs.statSync(key);
      const isDirectory = stat.isDirectory();
      value = { exists: true, size: isDirectory ? null : stat.size, mtime: stat.mtimeMs, isDirectory };
    } catch {
      value = { exists: false, size: null, mtime: null, isDirectory: false };
    }
    statCache.set(key, { at: Date.now(), value });
    return value;
  }

  function enrichEntry(entry) {
    return {
      ...entry,
      files: (entry.files || []).map((file) => ({ ...file, ...statOf(file) })),
    };
  }

  async function refreshTitles(force = false) {
    if (!force && Date.now() - lastTitleRefresh < 10000) return;
    lastTitleRefresh = Date.now();
    const query = optional(ctx, 'sessionQuery');
    if (!query || typeof query.readTitleSnapshots !== 'function') return;
    const ids = [];
    for (const sessionId of entries.keys()) {
      if (titles.has(sessionId)) continue;
      ids.push(sessionId);
      if (ids.length >= 60) break;
    }
    if (ids.length < 60) {
      const recent = [...entries.entries()]
        .sort((a, b) => (b[1][b[1].length - 1]?.time || 0) - (a[1][a[1].length - 1]?.time || 0))
        .slice(0, 12)
        .map(([sessionId]) => sessionId);
      for (const sessionId of recent) {
        if (!ids.includes(sessionId)) ids.push(sessionId);
      }
    }
    if (!ids.length) return;
    try {
      const snapshots = await query.readTitleSnapshots(ids);
      for (const snapshot of snapshots) {
        if (!snapshot || snapshot.status !== 'fulfilled') continue;
        const title = snapshot.value?.title?.title;
        if (typeof title === 'string' && title.trim()) titles.set(snapshot.sessionId, title.trim());
        else titles.set(snapshot.sessionId, '');
      }
    } catch {
      // Titles are presentation-only.
    }
  }

  function titleFor(sessionId) {
    const title = titles.get(sessionId);
    if (title) return title;
    const list = entries.get(sessionId) || [];
    const cwd = list.find((entry) => typeof entry.cwd === 'string' && entry.cwd)?.cwd;
    if (cwd) {
      const base = path.basename(cwd);
      if (base) return base;
    }
    return `Session ${String(sessionId).replace(/^session-/, '').slice(0, 8)}`;
  }

  function groupView() {
    const groups = [];
    for (const [sessionId, list] of entries) {
      if (!list.length) continue;
      const kinds = {};
      const categories = { download: 0, install: 0, extract: 0 };
      let firstAt = Infinity;
      let lastAt = 0;
      let cwd = null;
      let fileCount = 0;
      const uniqueFiles = new Set();
      for (const entry of list) {
        for (const item of entry.downloads || []) {
          kinds[item.kind] = (kinds[item.kind] || 0) + 1;
          const category = item.category
            || (/(?:install|msiexec)/i.test(item.kind || '') ? 'install'
              : /(?:archive|tar|7z|unzip)/i.test(item.kind || '') ? 'extract' : 'download');
          if (categories[category] !== undefined) categories[category] += 1;
        }
        for (const file of entry.files || []) uniqueFiles.add(file.path);
        firstAt = Math.min(firstAt, entry.time);
        lastAt = Math.max(lastAt, entry.time);
        if (!cwd && entry.cwd) cwd = entry.cwd;
      }
      fileCount = uniqueFiles.size;
      groups.push({
        sessionId,
        title: titleFor(sessionId),
        count: list.length,
        fileCount,
        firstAt: Number.isFinite(firstAt) ? firstAt : 0,
        lastAt,
        cwd,
        kinds,
        categories,
      });
    }
    groups.sort((a, b) => b.lastAt - a.lastAt || a.title.localeCompare(b.title));
    return groups;
  }

  function sessionView(sessionId, sinceSeq) {
    const list = entries.get(sessionId);
    if (!list) return null;
    const from = Number.isFinite(sinceSeq) && sinceSeq > 0 ? sinceSeq : 0;
    let cursor = 0;
    for (const entry of list) if (entry.seq > cursor) cursor = entry.seq;
    return {
      sessionId,
      title: titleFor(sessionId),
      count: list.length,
      cursor,
      entries: (from > 0 ? list.filter((entry) => entry.seq > from) : list).map(enrichEntry),
    };
  }

  function filesView(limit) {
    const byPath = new Map();
    const ordered = [...entries.entries()].sort((a, b) => {
      const left = a[1][a[1].length - 1]?.time || 0;
      const right = b[1][b[1].length - 1]?.time || 0;
      return right - left;
    });
    for (const [sessionId, list] of ordered) {
      for (const entry of list) {
        for (const file of entry.files || []) {
          const descriptor = (entry.downloads || []).find((item) => (item.files || []).some((f) => f.path === file.path));
          let record = byPath.get(file.path);
          if (!record) {
            record = {
              path: file.path,
              raw: file.raw,
              resolved: file.resolved,
              note: file.note,
              category: descriptor?.category || 'download',
              ...statOf(file),
              sessionId,
              title: titleFor(sessionId),
              firstAt: entry.time,
              lastAt: entry.time,
              seq: entry.seq,
              urls: (entry.downloads || []).flatMap((item) => item.urls || []).slice(0, 3),
            };
            byPath.set(file.path, record);
          } else {
            record.lastAt = Math.max(record.lastAt, entry.time);
          }
        }
      }
    }
    const all = [...byPath.values()].sort((a, b) => b.lastAt - a.lastAt);
    return { files: all.slice(0, limit), total: all.length, truncated: all.length > limit };
  }

  function searchView(query, limit) {
    const needle = query.trim().toLowerCase();
    if (!needle) return { results: [], total: 0, truncated: false };
    const matches = [];
    const ordered = [...entries.entries()].sort((a, b) => {
      const left = a[1][a[1].length - 1]?.time || 0;
      const right = b[1][b[1].length - 1]?.time || 0;
      return right - left;
    });
    for (const [sessionId, list] of ordered) {
      const title = titleFor(sessionId).toLowerCase();
      for (const entry of list) {
        const haystack = haystacks.get(entry.id) || '';
        if (!haystack.includes(needle) && !title.includes(needle)) continue;
        matches.push({ sessionId, title: titleFor(sessionId), entry: enrichEntry(entry) });
      }
    }
    matches.sort((a, b) => b.entry.time - a.entry.time);
    return { results: matches.slice(0, limit), total: matches.length, truncated: matches.length > limit };
  }

  async function backfillHistory() {
    if (backfill.running || backfill.done) return;
    backfill.running = true;
    backfill.startedAt = Date.now();
    backfill.error = null;
    const logs = sessionLogFiles();
    try {
      backfill.sessions = logs.length;
      for (let index = 0; index < logs.length; index += 1) {
        if (stopped()) break;
        const log = logs[index];
        const mark = scanned[log.id];
        if (mark && typeof mark === 'object' && log.mtimeMs !== null && mark.logMtimeMs === log.mtimeMs) {
          backfill.scanned += 1;
          backfill.skipped += 1;
          continue;
        }
        let parsed;
        try {
          parsed = readLogFile(log.file);
        } catch {
          continue;
        }
        const header = parsed.header || {};
        const sessionId = header.id || log.id;
        let maxSeq = 0;
        for (const event of parsed.events) {
          if (Number(event.seq) > maxSeq) maxSeq = Number(event.seq);
          if (appendEntry({ id: sessionId, header }, event)) backfill.commands += 1;
        }
        scanned[log.id] = { seq: maxSeq, logMtimeMs: log.mtimeMs };
        scannedDirty = true;
        backfill.scanned += 1;
        if (index % 25 === 0) {
          saveScanned();
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }
      saveScanned();
      await refreshTitles(true);
    } catch (error) {
      backfill.error = error instanceof Error ? error.message : String(error);
      saveScanned();
    } finally {
      backfill.running = false;
      backfill.done = true;
      backfill.finishedAt = Date.now();
    }
  }

  loadExisting();

  ctx.effect(() => () => {
    if (slot.current === token) slot.current = null;
  });

  ctx.on('session/event', (session, event) => {
    if (event?.type === 'tool/call') appendEntry(session, event);
  });

  const webServer = optional(ctx, 'webServer');
  if (webServer) {
    ctx.effect(() => webServer.register({
      kind: 'prefix',
      path: '/download-ledger',
      auth: 'anonymous',
      handler: async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (!url.pathname.startsWith('/download-ledger/api/')) {
          res.writeHead(404);
          res.end();
          return;
        }
        if (!sameOrigin(req)) {
          sendJson(res, 403, { error: 'Same-origin download-ledger request required' });
          return;
        }
        try {
          if (url.pathname === '/download-ledger/api/state') {
            await refreshTitles();
            const groups = groupView();
            const fileStats = filesView(500);
            const categories = { download: 0, install: 0, extract: 0 };
            for (const group of groups) {
              for (const key of Object.keys(categories)) categories[key] += group.categories?.[key] || 0;
            }
            sendJson(res, 200, {
              version: STATE_VERSION,
              generatedAt: Date.now(),
              totalDownloads: groups.reduce((sum, group) => sum + group.count, 0),
              categories,
              totalFiles: fileStats.total,
              totalSessions: groups.length,
              lastEntryAt,
              lastWriteAt,
              groups,
              backfill: { ...backfill },
            });
            return;
          }
          if (url.pathname === '/download-ledger/api/session') {
            const sessionId = url.searchParams.get('sessionId');
            if (!sessionId) {
              sendJson(res, 400, { error: 'sessionId is required' });
              return;
            }
            const view = sessionView(sessionId, Number(url.searchParams.get('sinceSeq')) || 0);
            if (!view) {
              sendJson(res, 404, { error: 'Session not found' });
              return;
            }
            sendJson(res, 200, { version: STATE_VERSION, generatedAt: Date.now(), ...view });
            return;
          }
          if (url.pathname === '/download-ledger/api/files') {
            const requested = Number(url.searchParams.get('limit')) || 500;
            await refreshTitles();
            sendJson(res, 200, { version: STATE_VERSION, generatedAt: Date.now(), ...filesView(Math.min(Math.max(requested, 1), 2000)) });
            return;
          }
          if (url.pathname === '/download-ledger/api/search') {
            const query = url.searchParams.get('q') || '';
            const requested = Number(url.searchParams.get('limit')) || 200;
            await refreshTitles();
            sendJson(res, 200, { query, limit: Math.min(Math.max(requested, 1), 1000), ...searchView(query, Math.min(Math.max(requested, 1), 1000)) });
            return;
          }
          sendJson(res, 404, { error: 'Unknown operation' });
        } catch (error) {
          sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
        }
      },
    }));
  }

  ctx.effect(() => {
    const timer = setTimeout(() => {
      void backfillHistory();
    }, 800);
    return () => clearTimeout(timer);
  });

  ctx.effect(() => {
    const timer = setInterval(() => {
      void refreshTitles();
    }, 15000);
    return () => clearInterval(timer);
  });

  ctx.effect(() => {
    const timer = setInterval(() => {
      let names = [];
      try {
        names = fs.readdirSync(sessionsDir);
      } catch {
        return;
      }
      for (const name of names) {
        if (name.endsWith('.jsonl')) compactFile(name);
      }
    }, 60000);
    return () => clearInterval(timer);
  });
}
