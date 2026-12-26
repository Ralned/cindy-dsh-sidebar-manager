'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const https = require('node:https');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn, spawnSync } = require('node:child_process');

const DEFAULT_WEB_PORT = 3080;
let webProc = null;
let webMeta = { port: DEFAULT_WEB_PORT, pid: null, startedAt: null, lastError: '', logs: [] };

function pushWebLog(line) {
  const clean = String(line || '').trim();
  if (!clean) return;
  webMeta.logs.push(clean.slice(0, 300));
  if (webMeta.logs.length > 60) webMeta.logs = webMeta.logs.slice(-60);
}

function assertValidPort(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1024 || n > 65535) {
    return DEFAULT_WEB_PORT;
  }
  return n;
}

function probePort(port, host = '127.0.0.1', timeoutMs = 700) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    function finish(ok) {
      if (done) return;
      done = true;
      try { socket.destroy(); } catch {}
      resolve(ok);
    }
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function killManagedWeb() {
  if (!webProc) return;
  const child = webProc;
  webProc = null;
  try { child.kill('SIGTERM'); } catch {}
  setTimeout(() => {
    try { child.kill('SIGKILL'); } catch {}
  }, 2000).unref();
}

process.on('exit', killManagedWeb);
process.on('SIGTERM', () => { killManagedWeb(); process.exit(0); });
process.on('SIGINT', () => { killManagedWeb(); process.exit(0); });

async function handleWebStatus(params) {
  const port = assertValidPort((params && params.port) || webMeta.port || DEFAULT_WEB_PORT);
  const listening = await probePort(port);
  const managed = Boolean(webProc && webMeta.port === port);
  return {
    running: listening || managed,
    listening,
    managed,
    external: listening && !managed,
    pid: managed ? webMeta.pid : null,
    port,
    url: `http://127.0.0.1:${port}`,
    lastError: webMeta.lastError || '',
    logs: webMeta.logs.slice(-20)
  };
}

async function handleWebStart(params) {
  const port = assertValidPort((params && params.port) || DEFAULT_WEB_PORT);
  const url = `http://127.0.0.1:${port}`;
  if (await probePort(port)) {
    const status = await handleWebStatus({ port });
    return { ok: true, alreadyRunning: true, ...status };
  }

  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);
  if (!dshInfo.available) {
    return {
      ok: false,
      running: false,
      port,
      url,
      error: dshInfo.error || 'dsh executable not found.',
      logs: []
    };
  }

  if (webProc) {
    killManagedWeb();
    await sleep(300);
  }

  webMeta = { port, pid: null, startedAt: Date.now(), lastError: '', logs: [] };
  const env = buildChildEnv(dshInfo, dshHome);
  const args = ['web', '--port', String(port)];
  pushWebLog(`Starting ${path.basename(dshInfo.command)} ${args.join(' ')}`);

  let exitedEarly = false;
  let exitInfo = '';
  let child;
  try {
    child = spawnCommand(dshInfo.command, args, {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: isDir(dshHome) ? dshHome : os.homedir()
    });
  } catch (err) {
    webMeta.lastError = String(err && err.message ? err.message : err);
    return { ok: false, running: false, port, url, error: webMeta.lastError, logs: webMeta.logs };
  }

  webProc = child;
  webMeta.pid = child.pid || null;

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.split(/\r?\n/)) pushWebLog(line);
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.split(/\r?\n/)) pushWebLog(line);
  });
  child.on('error', (err) => {
    exitedEarly = true;
    exitInfo = String(err && err.message ? err.message : err);
    webMeta.lastError = exitInfo;
    if (webProc === child) webProc = null;
  });
  child.on('close', (code) => {
    exitedEarly = true;
    exitInfo = `exited with code ${code}`;
    if (webProc === child) webProc = null;
    if (code !== 0) {
      webMeta.lastError = webMeta.logs.slice(-3).join(' | ') || exitInfo;
    }
  });

  // Poll up to 18 seconds for local port to accept connections
  const deadline = Date.now() + 18_000;
  while (Date.now() < deadline) {
    if (await probePort(port)) {
      const status = await handleWebStatus({ port });
      return { ok: true, alreadyRunning: false, ...status };
    }
    if (exitedEarly) {
      const status = await handleWebStatus({ port });
      return {
        ok: false,
        ...status,
        error: webMeta.lastError || exitInfo || 'dsh web exited before listening.'
      };
    }
    await sleep(300);
  }

  const status = await handleWebStatus({ port });
  return {
    ok: false,
    ...status,
    error: `Timed out waiting for dsh web on ${url}`
  };
}

async function handleWebStop(params) {
  const port = assertValidPort((params && params.port) || webMeta.port || DEFAULT_WEB_PORT);
  if (!webProc) {
    const listening = await probePort(port);
    return {
      ok: true,
      stopped: false,
      external: listening,
      running: listening,
      managed: false,
      port,
      url: `http://127.0.0.1:${port}`,
      logs: webMeta.logs.slice(-20)
    };
  }
  killManagedWeb();
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    if (!(await probePort(port))) break;
    await sleep(200);
  }
  const status = await handleWebStatus({ port });
  return { ok: true, stopped: true, ...status };
}

const PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const MAX_OUTPUT_CHARS = 65536;
const MAX_SPEC_LEN = 256;
const MAX_PATCH_BYTES = 512 * 1024;
const MARKET_NPM_PKG = 'dshmarket';
const MARKET_GITHUB_SPEC = 'github:dsh-market/dsh-market';
const DEFAULT_ENGINE_PROFILE = 'acp';

function send(message) {
  process.stdout.write(JSON.stringify(message) + '\n');
}

function notify(method, params) {
  send({ jsonrpc: '2.0', method, params });
}

function replyOk(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function replyErr(id, code, message, data) {
  const err = { code, message: String(message || 'Error') };
  if (data !== undefined) err.data = data;
  send({ jsonrpc: '2.0', id, error: err });
}

function isFileReadable(filePath) {
  try {
    const st = fs.statSync(filePath);
    return st.isFile();
  } catch {
    return false;
  }
}

function isExecutableFile(filePath) {
  if (!isFileReadable(filePath)) return false;
  if (process.platform === 'win32') return true;
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function isDir(dirPath) {
  try {
    return fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

function assertValidProfile(profile) {
  const p = String(profile || '').trim();
  if (!PROFILE_RE.test(p)) {
    throw new Error('Invalid profile name: use letters, numbers, ".", "_", or "-" (1-64 chars).');
  }
  return p;
}

function assertValidSpec(spec, label) {
  const s = String(spec || '').trim();
  if (!s) throw new Error((label || 'Package spec') + ' is required.');
  if (s.length > MAX_SPEC_LEN) throw new Error((label || 'Package spec') + ' is too long.');
  if (s.startsWith('-')) throw new Error((label || 'Package spec') + ' must not start with "-".');
  if (/[\0\r\n\t]/.test(s)) throw new Error((label || 'Package spec') + ' contains invalid control characters.');
  return s;
}

function resolveDshHome(explicitHome) {
  const raw = typeof explicitHome === 'string' && explicitHome.trim()
    ? explicitHome.trim()
    : (process.env.DSH_HOME && process.env.DSH_HOME.trim()
      ? process.env.DSH_HOME.trim()
      : path.join(os.homedir(), '.dsh'));
  if (/[\0\r\n]/.test(raw)) {
    throw new Error('Invalid DSH_HOME path.');
  }
  if (raw.startsWith('~/')) {
    return path.resolve(os.homedir(), raw.slice(2));
  }
  if (raw === '~') {
    return os.homedir();
  }
  if (!path.isAbsolute(raw)) {
    throw new Error('DSH_HOME must be an absolute path.');
  }
  return path.resolve(raw);
}

function safeJoinInside(root, ...parts) {
  const base = path.resolve(root);
  const target = path.resolve(base, ...parts);
  if (target !== base && !target.startsWith(base + path.sep)) {
    throw new Error('Path escapes DSH_HOME.');
  }
  return target;
}

function quoteWinCmdArg(arg) {
  const s = String(arg);
  if (!s) return '""';
  const escaped = s.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1');
  if (/[\s"&|<>^()%!]/.test(s)) {
    return `"${escaped}"`;
  }
  return escaped;
}

function isWinCmdScript(command) {
  return process.platform === 'win32' && /\.(cmd|bat)$/i.test(String(command || ''));
}

function spawnCommand(command, args, options) {
  const safeArgs = Array.isArray(args) ? args : [];
  if (isWinCmdScript(command)) {
    const comspec = process.env.ComSpec || 'cmd.exe';
    const cmdLine = [quoteWinCmdArg(command), ...safeArgs.map(quoteWinCmdArg)].join(' ');
    return spawn(comspec, ['/d', '/s', '/c', `"${cmdLine}"`], {
      ...options,
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: true
    });
  }
  return spawn(command, safeArgs, {
    ...options,
    shell: false,
    windowsHide: true
  });
}

function buildSearchDirs(dshInfo) {
  const home = os.homedir();
  const extra = [
    path.join(home, '.local', 'node', 'bin'),
    path.join(home, '.local', 'bin'),
    path.join(home, '.local', 'share', 'pnpm'),
    path.join(home, '.npm-global', 'bin'),
    path.join(home, '.pnpm-global', 'bin'),
    path.join(home, '.volta', 'bin'),
    path.join(home, '.asdf', 'shims'),
    path.join(home, 'Library', 'pnpm'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin'
  ];

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const programData = process.env.ProgramData || 'C:\\ProgramData';
    const systemRoot = process.env.SystemRoot || 'C:\\Windows';
    extra.unshift(
      path.join(localAppData, 'dsh-node'),
      path.join(localAppData, 'Microsoft', 'WindowsApps'),
      path.join(programFiles, 'nodejs'),
      path.join(programFilesX86, 'nodejs'),
      path.join(localAppData, 'Programs', 'nodejs'),
      path.join(appData, 'npm'),
      path.join(localAppData, 'pnpm'),
      path.join(localAppData, 'Volta', 'bin'),
      path.join(appData, 'fnm', 'aliases', 'default'),
      path.join(home, 'scoop', 'shims'),
      path.join(programData, 'chocolatey', 'bin'),
      process.env.NVM_SYMLINK || '',
      process.env.NVM_HOME || '',
      path.join(systemRoot, 'System32')
    );
  }

  // Include both the dsh symlink dir and its real target dir (e.g. ~/.local/node/bin)
  const dshDirs = [];
  if (dshInfo && dshInfo.command) {
    dshDirs.push(path.dirname(dshInfo.command));
    try {
      const real = fs.realpathSync(dshInfo.command);
      dshDirs.push(path.dirname(real));
    } catch {
      // ignore broken symlink
    }
  }

  const rawPath = process.env.PATH || process.env.Path || '';
  const fromEnv = rawPath.split(path.delimiter).filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const dir of [...dshDirs, ...fromEnv, ...extra]) {
    const clean = String(dir || '').trim();
    if (!clean) continue;
    const key = process.platform === 'win32' ? clean.toLowerCase() : clean;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function whereWinBinary(binName, dshInfo) {
  if (process.platform !== 'win32') return null;
  try {
    const dirs = buildSearchDirs(dshInfo);
    const res = spawnSync('where.exe', [binName], {
      env: { ...process.env, PATH: dirs.join(path.delimiter) },
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000
    });
    if (res && res.status === 0 && res.stdout) {
      const lines = res.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const preferred = lines.find((l) => /\.(exe|cmd|bat)$/i.test(l)) || lines[0];
      if (preferred) {
        return { available: true, command: preferred, dir: path.dirname(preferred) };
      }
    }
  } catch {
    // ignore where.exe failures
  }
  return null;
}

function findBinary(binName, dshInfo) {
  const names = process.platform === 'win32'
    ? [binName + '.cmd', binName + '.exe', binName + '.bat', binName]
    : [binName];
  const dirs = buildSearchDirs(dshInfo);
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (isExecutableFile(candidate)) {
        return { available: true, command: candidate, dir };
      }
    }
  }
  // Fallback for Windows App Execution Aliases (e.g. winget.exe in WindowsApps)
  const foundViaWhere = whereWinBinary(binName, dshInfo);
  if (foundViaWhere) return foundViaWhere;
  return { available: false, command: '', dir: '' };
}

function findDsh(explicitPath) {
  const custom = typeof explicitPath === 'string' ? explicitPath.trim() : '';
  if (custom) {
    const expanded = custom.startsWith('~/') ? path.resolve(os.homedir(), custom.slice(2)) : custom;
    if (!path.isAbsolute(expanded)) {
      return { available: false, source: 'custom', command: expanded, error: 'Custom dsh path must be absolute.' };
    }
    if (isExecutableFile(expanded)) {
      return { available: true, source: 'custom', command: expanded };
    }
    return { available: false, source: 'custom', command: expanded, error: 'Custom dsh executable not found or not executable.' };
  }

  const names = process.platform === 'win32' ? ['dsh.cmd', 'dsh.exe', 'dsh'] : ['dsh'];
  const dirs = buildSearchDirs();
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (isExecutableFile(candidate)) {
        return { available: true, source: 'path', command: candidate };
      }
    }
  }
  return { available: false, source: 'path', command: '', error: 'dsh executable not found in PATH or common bin folders.' };
}

function buildChildEnv(dshInfo, dshHome) {
  const dirs = buildSearchDirs(dshInfo);
  return {
    ...process.env,
    PATH: dirs.join(path.delimiter),
    DSH_HOME: dshHome,
    NO_COLOR: '1',
    FORCE_COLOR: '0'
  };
}

function detectPnpmMissing(text) {
  return /spawn\s+pnpm\s+ENOENT|pnpm\s+was\s+not\s+found|command\s+not\s+found:\s*pnpm/i.test(String(text || ''));
}

function appendCapped(buf, chunk) {
  const next = buf + chunk;
  if (next.length <= MAX_OUTPUT_CHARS) return next;
  return next.slice(next.length - MAX_OUTPUT_CHARS);
}

function runExec(command, args, dshInfo, dshHome, options = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    if (!command) {
      resolve({
        ok: false,
        code: -1,
        stdout: '',
        stderr: 'Executable not found.',
        durationMs: 0,
        command: args.join(' ')
      });
      return;
    }

    const env = buildChildEnv(dshInfo, dshHome);
    const timeoutMs = options.timeoutMs || 180_000;
    const emitLogs = Boolean(options.emitLogs);
    const cmdLabel = [path.basename(command), ...args].join(' ');
    let stdout = '';
    let stderr = '';
    let settled = false;
    let timer = null;

    let child;
    try {
      child = spawnCommand(command, args, {
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: isDir(dshHome) ? dshHome : os.homedir()
      });
    } catch (err) {
      resolve({
        ok: false,
        code: -1,
        stdout: '',
        stderr: String(err && err.message ? err.message : err),
        durationMs: Date.now() - started,
        command: cmdLabel
      });
      return;
    }

    function finish(result) {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({ ...result, durationMs: Date.now() - started, command: cmdLabel });
    }

    timer = setTimeout(() => {
      try { child.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 2500);
      finish({ ok: false, code: -1, stdout, stderr: appendCapped(stderr, '\nCommand timed out.') });
    }, timeoutMs);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    child.stdout.on('data', (chunk) => {
      stdout = appendCapped(stdout, chunk);
      if (emitLogs) {
        const lines = chunk.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (const line of lines.slice(-3)) {
          notify('dsh/log', { stream: 'stdout', line: line.slice(0, 300) });
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr = appendCapped(stderr, chunk);
      if (emitLogs) {
        const lines = chunk.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (const line of lines.slice(-3)) {
          notify('dsh/log', { stream: 'stderr', line: line.slice(0, 300) });
        }
      }
    });

    child.on('error', (err) => {
      finish({ ok: false, code: -1, stdout, stderr: appendCapped(stderr, String(err && err.message ? err.message : err)) });
    });

    child.on('close', (code) => {
      finish({ ok: code === 0, code: typeof code === 'number' ? code : -1, stdout, stderr });
    });
  });
}

function runDsh(dshInfo, args, dshHome, options = {}) {
  if (!dshInfo || !dshInfo.available || !dshInfo.command) {
    return Promise.resolve({
      ok: false,
      code: -1,
      stdout: '',
      stderr: (dshInfo && dshInfo.error) || 'dsh executable not found.',
      durationMs: 0,
      command: ['dsh', ...args].join(' ')
    });
  }
  return runExec(dshInfo.command, args, dshInfo, dshHome, options);
}

function unquoteYaml(raw) {
  const s = String(raw || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function parsePatchEntries(text) {
  const lines = String(text || '').split(/\r?\n/);
  const entries = [];
  let current = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const startMatch = line.match(/^\s*-\s+id\s*:\s*(.+?)\s*$/);
    if (startMatch) {
      if (current) {
        current.endLine = i - 1;
        entries.push(current);
      }
      const id = unquoteYaml(startMatch[1].replace(/\s+#.*$/, ''));
      current = {
        id,
        name: '',
        disabled: false,
        hasDisabledKey: false,
        startLine: i,
        endLine: i,
        isWorkBuddy: false,
        isMarket: isMarketIdentifier(id)
      };
      continue;
    }

    if (!current) continue;

    // A new top-level YAML list item that doesn't start with id ends the current entry
    if (/^-\s+\S/.test(line)) {
      current.endLine = i - 1;
      entries.push(current);
      current = null;
      continue;
    }

    const nameMatch = line.match(/^\s{2,}name\s*:\s*(.+?)\s*$/);
    if (nameMatch && !current.name) {
      current.name = unquoteYaml(nameMatch[1].replace(/\s+#.*$/, ''));
      if (isMarketIdentifier(current.name)) current.isMarket = true;
    }

    const disabledMatch = line.match(/^\s{2,}disabled\s*:\s*(true|false)\b/i);
    if (disabledMatch) {
      current.disabled = disabledMatch[1].toLowerCase() === 'true';
      current.hasDisabledKey = true;
    }

    if (/\bworkbuddy\b/i.test(line) || current.id === 'llm-pi-ai') {
      current.isWorkBuddy = true;
    }
    if (isMarketIdentifier(line)) {
      current.isMarket = true;
    }
  }

  if (current) {
    current.endLine = lines.length - 1;
    entries.push(current);
  }

  return entries;
}

function isMarketIdentifier(text) {
  const s = String(text || '').toLowerCase();
  return s.includes('dshmarket') || s.includes('dsh-market');
}

function updateEntryDisabledInYaml(text, targetId, disabled) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const entries = parsePatchEntries(text);
  const target = entries.find((e) => e.id === targetId);
  if (!target) {
    return { changed: false, found: false, text };
  }

  const desired = disabled ? 'true' : 'false';
  for (let i = target.startLine; i <= target.endLine; i += 1) {
    const m = lines[i].match(/^(\s{2,})disabled\s*:\s*(true|false)(.*)$/i);
    if (m) {
      lines[i] = `${m[1]}disabled: ${desired}${m[3]}`;
      return { changed: true, found: true, text: lines.join(eol) };
    }
  }

  const idLine = lines[target.startLine];
  const indentMatch = idLine.match(/^(\s*)-\s+/);
  const fieldIndent = (indentMatch ? indentMatch[1] : '') + '  ';
  lines.splice(target.startLine + 1, 0, `${fieldIndent}disabled: ${desired}`);
  return { changed: true, found: true, text: lines.join(eol) };
}

function readTextSafe(filePath) {
  try {
    if (!isFileReadable(filePath)) return { exists: false, content: '', size: 0 };
    const st = fs.statSync(filePath);
    if (st.size > MAX_PATCH_BYTES) {
      return { exists: true, content: '', size: st.size, error: 'File exceeds 512 KB limit.' };
    }
    return { exists: true, content: fs.readFileSync(filePath, 'utf8'), size: st.size };
  } catch (err) {
    return { exists: false, content: '', size: 0, error: String(err && err.message ? err.message : err) };
  }
}

function writeTextWithBackup(filePath, content) {
  const buf = Buffer.from(content, 'utf8');
  if (buf.length > MAX_PATCH_BYTES) {
    throw new Error('Patch content exceeds 512 KB limit.');
  }
  const dir = path.dirname(filePath);
  if (!isDir(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  let backupPath = null;
  if (isFileReadable(filePath)) {
    backupPath = filePath + '.bak';
    fs.copyFileSync(filePath, backupPath);
  }
  fs.writeFileSync(filePath, content, 'utf8');
  return { backupPath, size: buf.length };
}

function readProfilePackageJson(dshHome, profile) {
  const pkgPath = safeJoinInside(dshHome, 'profiles', profile, 'package.json');
  const raw = readTextSafe(pkgPath);
  if (!raw.exists || !raw.content) return { exists: false, path: pkgPath, packages: [], bundles: [] };
  try {
    const json = JSON.parse(raw.content);
    const packages = [];
    const deps = json.dependencies && typeof json.dependencies === 'object' ? json.dependencies : {};
    const devDeps = json.devDependencies && typeof json.devDependencies === 'object' ? json.devDependencies : {};
    const bundlesRaw = json.dsh && json.dsh.profile && Array.isArray(json.dsh.profile.bundles)
      ? json.dsh.profile.bundles
      : [];
    const bundleSet = new Set(bundlesRaw.map((b) => String(b)));

    for (const [name, version] of Object.entries(deps)) {
      packages.push({
        name,
        version: String(version || ''),
        kind: 'dependency',
        inBundles: bundleSet.has(name),
        source: 'package.json'
      });
    }
    for (const [name, version] of Object.entries(devDeps)) {
      if (deps[name] !== undefined) continue;
      packages.push({
        name,
        version: String(version || ''),
        kind: 'devDependency',
        inBundles: bundleSet.has(name),
        source: 'package.json'
      });
    }
    for (const b of bundleSet) {
      if (!packages.some((p) => p.name === b)) {
        packages.push({
          name: b,
          version: '',
          kind: 'bundle',
          inBundles: true,
          source: 'dsh.profile.bundles'
        });
      }
    }
    return { exists: true, path: pkgPath, packages, bundles: [...bundleSet] };
  } catch (err) {
    return { exists: true, path: pkgPath, packages: [], bundles: [], error: String(err && err.message ? err.message : err) };
  }
}

function parseDshPluginLs(stdout) {
  const trimmed = String(stdout || '').trim();
  if (!trimmed) return [];

  // Try JSON output first if the CLI ever emits it
  if ((trimmed.startsWith('[') || trimmed.startsWith('{'))) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed.plugins) ? parsed.plugins : (Array.isArray(parsed.items) ? parsed.items : null));
      if (list) {
        return list.map((item) => {
          if (typeof item === 'string') return { name: item, version: '', kind: 'cli', source: 'dsh-ls' };
          return {
            name: String(item.name || item.id || item.package || ''),
            version: String(item.version || item.spec || ''),
            kind: item.bundle ? 'bundle' : (item.enabled === false ? 'disabled' : 'cli'),
            source: 'dsh-ls'
          };
        }).filter((p) => p.name);
      }
    } catch {
      // fall through to line parsing
    }
  }

  const lines = trimmed.split(/\r?\n/);
  const items = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/^[\s•*\-+├─└│]+/, '').trim();
    if (!line) continue;
    if (/^(no plugins|installed plugins|plugins\b|total\b|profile\b|\(empty\)|none)/i.test(line)) continue;
    if (/^[-=]+$/.test(line)) continue;

    // Match e.g. "dshmarket@1.2.3", "@scope/pkg@1.0.0", "dshmarket 1.2.3", "dshmarket (github:...)"
    const atMatch = line.match(/^((?:@[^/\s]+\/)?[A-Za-z0-9._-]+)(?:@([^\s)]+)|\s+([^\s]+))?(?:\s+\(([^)]+)\))?/);
    if (!atMatch) continue;
    const name = atMatch[1];
    if (name.includes(':') && !name.startsWith('github:') && !name.startsWith('link:')) continue;
    items.push({
      name,
      version: atMatch[2] || atMatch[3] || atMatch[4] || '',
      kind: 'cli',
      source: 'dsh-ls',
      raw: rawLine.trim()
    });
  }
  return items;
}

function listProfiles(dshHome) {
  const profilesDir = path.join(dshHome, 'profiles');
  const found = new Set([DEFAULT_ENGINE_PROFILE]);
  if (isDir(profilesDir)) {
    try {
      for (const entry of fs.readdirSync(profilesDir, { withFileTypes: true })) {
        if (entry.isDirectory() && PROFILE_RE.test(entry.name) && entry.name !== 'web') {
          found.add(entry.name);
        }
      }
    } catch {
      // ignore read errors
    }
  }
  return [...found].sort((a, b) => {
    const rank = (x) => (x === DEFAULT_ENGINE_PROFILE ? 0 : 1);
    return rank(a) - rank(b) || a.localeCompare(b);
  });
}

function detectMarketInProfile(dshHome, profile, cliPlugins, globalPatchEntries) {
  const pkgInfo = readProfilePackageJson(dshHome, profile);
  const profilePatchPath = safeJoinInside(dshHome, 'profiles', profile, 'cordis.patch.yml');
  const profilePatch = readTextSafe(profilePatchPath);
  const profileEntries = profilePatch.exists ? parsePatchEntries(profilePatch.content) : [];

  const matchedPkg = pkgInfo.packages.find((p) => isMarketIdentifier(p.name) || isMarketIdentifier(p.version));
  const matchedCli = (cliPlugins || []).find((p) => isMarketIdentifier(p.name) || isMarketIdentifier(p.version));
  const matchedProfilePatch = profileEntries.find((e) => e.isMarket);
  const matchedGlobalPatch = (globalPatchEntries || []).find((e) => e.isMarket);

  const installed = Boolean(matchedPkg || matchedCli);
  const disabledPatch = matchedProfilePatch && matchedProfilePatch.disabled
    ? { scope: 'profile', id: matchedProfilePatch.id, path: profilePatchPath }
    : (matchedGlobalPatch && matchedGlobalPatch.disabled
      ? { scope: 'global', id: matchedGlobalPatch.id, path: path.join(dshHome, 'cordis.patch.yml') }
      : null);

  let source = '';
  const versionStr = (matchedPkg && matchedPkg.version) || (matchedCli && matchedCli.version) || '';
  if (/github:/i.test(versionStr)) source = 'github';
  else if (/^link:/i.test(versionStr)) source = 'link';
  else if (installed) source = 'npm';

  return {
    profile,
    installed,
    enabled: installed && !disabledPatch,
    disabledInPatch: Boolean(disabledPatch),
    disabledPatch,
    packageName: (matchedPkg && matchedPkg.name) || (matchedCli && matchedCli.name) || MARKET_NPM_PKG,
    version: versionStr,
    source
  };
}

function detectNodeInstaller(dshInfo) {
  if (process.platform === 'darwin') {
    const brew = findBinary('brew', dshInfo);
    if (brew.available) return { available: true, tool: 'brew', command: brew.command, args: ['install', 'node'] };
  }
  if (process.platform === 'win32') {
    const winget = findBinary('winget', dshInfo);
    if (winget.available) {
      return {
        available: true,
        tool: 'winget',
        command: winget.command,
        args: ['install', '--id', 'OpenJS.NodeJS.LTS', '-e', '--accept-source-agreements', '--accept-package-agreements']
      };
    }
    const choco = findBinary('choco', dshInfo);
    if (choco.available) {
      return { available: true, tool: 'choco', command: choco.command, args: ['install', 'nodejs-lts', '-y'] };
    }
    const scoop = findBinary('scoop', dshInfo);
    if (scoop.available) {
      return { available: true, tool: 'scoop', command: scoop.command, args: ['install', 'nodejs-lts'] };
    }
  }
  const fnm = findBinary('fnm', dshInfo);
  if (fnm.available) return { available: true, tool: 'fnm', command: fnm.command, args: ['install', '--lts'] };
  const volta = findBinary('volta', dshInfo);
  if (volta.available) return { available: true, tool: 'volta', command: volta.command, args: ['install', 'node'] };
  return { available: false, tool: '', command: '', args: [] };
}

async function inspectEnv(params) {
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);
  let version = '';
  let versionError = '';

  if (dshInfo.available) {
    const res = await runDsh(dshInfo, ['--version'], dshHome, { timeoutMs: 12_000 });
    if (res.ok) {
      version = res.stdout.trim().split(/\r?\n/)[0].slice(0, 80);
    } else {
      versionError = (res.stderr || res.stdout || '').trim().slice(0, 200);
    }
  }

  const nodeInfo = findBinary('node', dshInfo);
  let nodeVersion = '';
  if (nodeInfo.available) {
    const nv = await runExec(nodeInfo.command, ['--version'], dshInfo, dshHome, { timeoutMs: 10_000 });
    if (nv.ok) nodeVersion = nv.stdout.trim().split(/\r?\n/)[0].slice(0, 40);
  }
  const nodeInstaller = detectNodeInstaller(dshInfo);

  const pnpmInfo = findBinary('pnpm', dshInfo);
  const npmInfo = findBinary('npm', dshInfo);
  let pnpmVersion = '';
  if (pnpmInfo.available) {
    const pv = await runExec(pnpmInfo.command, ['--version'], dshInfo, dshHome, { timeoutMs: 10_000 });
    if (pv.ok) pnpmVersion = pv.stdout.trim().split(/\r?\n/)[0].slice(0, 40);
  }

  const profiles = listProfiles(dshHome);
  const globalPatchPath = path.join(dshHome, 'cordis.patch.yml');
  const globalPatch = readTextSafe(globalPatchPath);
  const globalEntries = globalPatch.exists ? parsePatchEntries(globalPatch.content) : [];

  const marketByProfile = {};
  for (const p of profiles) {
    marketByProfile[p] = detectMarketInProfile(dshHome, p, [], globalEntries);
  }

  return {
    platform: process.platform,
    arch: process.arch,
    node: {
      ...nodeInfo,
      version: nodeVersion
    },
    nodeInstaller: {
      available: nodeInstaller.available,
      tool: nodeInstaller.tool
    },
    dsh: {
      ...dshInfo,
      version,
      versionError
    },
    pnpm: {
      ...pnpmInfo,
      version: pnpmVersion
    },
    npm: npmInfo,
    dshHome,
    dshHomeExists: isDir(dshHome),
    profiles,
    globalPatch: {
      path: globalPatchPath,
      exists: globalPatch.exists,
      entriesCount: globalEntries.length,
      hasWorkBuddy: globalEntries.some((e) => e.isWorkBuddy)
    },
    marketByProfile
  };
}

async function handleInstallNode(params) {
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);
  const installer = detectNodeInstaller(dshInfo);
  if (!installer.available) {
    return {
      ok: false,
      code: -1,
      errorCode: 'NODE_INSTALL_MANUAL',
      manualUrl: 'https://nodejs.org/en/download',
      command: '',
      stdout: '',
      stderr: 'No supported Node.js installer found (brew / winget / choco / scoop / fnm / volta). Install Node.js LTS from https://nodejs.org/en/download.',
      env: await inspectEnv(params)
    };
  }

  const cmdLabel = [installer.tool, ...installer.args].join(' ');
  notify('dsh/log', { stream: 'info', line: `Installing Node.js via ${cmdLabel}...` });
  const res = await runExec(installer.command, installer.args, dshInfo, dshHome, {
    timeoutMs: 240_000,
    emitLogs: true
  });
  const env = await inspectEnv(params);
  return {
    ok: res.ok && Boolean(env.node && env.node.available),
    code: res.code,
    tool: installer.tool,
    command: cmdLabel,
    stdout: res.stdout,
    stderr: res.stderr,
    durationMs: res.durationMs,
    env
  };
}

function getManagedNodeDir() {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(localAppData, 'dsh-node');
  }
  return path.join(os.homedir(), '.local', 'node');
}

function getManagedNodeLabel() {
  return process.platform === 'win32' ? '%LOCALAPPDATA%\\dsh-node' : '~/.local/node';
}

function extractArchive(archivePath, destDir, isZip) {
  return new Promise((resolve) => {
    if (!isDir(destDir)) fs.mkdirSync(destDir, { recursive: true });
    let child;
    let stderr = '';
    let stdout = '';
    let settled = false;
    const finish = (ok, code, errMsg) => {
      if (settled) return;
      settled = true;
      resolve({ ok, code, stdout, stderr: errMsg ? (stderr + '\n' + errMsg).trim() : stderr.trim() });
    };

    try {
      if (isZip && process.platform === 'win32') {
        child = spawn('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          'Expand-Archive -LiteralPath $env:DSM_ZIP -DestinationPath $env:DSM_DEST -Force'
        ], {
          env: { ...process.env, DSM_ZIP: archivePath, DSM_DEST: destDir },
          shell: false,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe']
        });
      } else {
        child = spawn('tar', ['-xzf', archivePath, '-C', destDir], {
          shell: false,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe']
        });
      }
    } catch (err) {
      finish(false, -1, String(err && err.message ? err.message : err));
      return;
    }

    const timer = setTimeout(() => {
      try { child.kill('SIGTERM'); } catch {}
      finish(false, -1, 'Archive extraction timed out.');
    }, 180_000);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (c) => { stdout = appendCapped(stdout, c); });
    child.stderr.on('data', (c) => { stderr = appendCapped(stderr, c); });
    child.on('error', (err) => {
      clearTimeout(timer);
      finish(false, -1, String(err && err.message ? err.message : err));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      finish(code === 0, typeof code === 'number' ? code : -1, '');
    });
  });
}

function assertAllowedNodeUrl(rawUrl) {
  const parsed = new URL(String(rawUrl || ''));
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'nodejs.org' || parsed.username || parsed.password || !parsed.pathname.startsWith('/dist/')) {
    throw new Error('Only official https://nodejs.org/dist/ URLs are allowed.');
  }
  return parsed;
}

function httpsProbeSize(rawUrl, hops = 0) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = assertAllowedNodeUrl(rawUrl);
    } catch (err) {
      resolve({ ok: false, bytes: 0, error: String(err && err.message ? err.message : err) });
      return;
    }
    const req = https.request({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: parsed.pathname + parsed.search,
      method: 'HEAD',
      timeout: 15_000,
      headers: { 'User-Agent': 'dsh-sidebar-manager/1.0.0' }
    }, (res) => {
      res.resume();
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location && hops < 5) {
        const nextUrl = new URL(res.headers.location, parsed).toString();
        resolve(httpsProbeSize(nextUrl, hops + 1));
        return;
      }
      if (status < 200 || status >= 300) {
        resolve({ ok: false, bytes: 0, error: 'HTTP ' + status });
        return;
      }
      const len = Number(res.headers['content-length']);
      if (Number.isInteger(len) && len > 0) {
        resolve({ ok: true, bytes: len });
      } else {
        resolve({ ok: false, bytes: 0, error: 'Missing Content-Length' });
      }
    });
    req.on('timeout', () => { req.destroy(new Error('HEAD request timed out')); });
    req.on('error', (err) => {
      resolve({ ok: false, bytes: 0, error: (err && err.code ? err.code + ': ' : '') + String(err && err.message ? err.message : err) });
    });
    req.end();
  });
}

function httpsDownloadWithSha256(rawUrl, destFile, expectedSha256, onProgress, hops = 0) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = assertAllowedNodeUrl(rawUrl);
    } catch (err) {
      reject(err);
      return;
    }
    const req = https.get({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: parsed.pathname + parsed.search,
      timeout: 60_000,
      headers: { 'User-Agent': 'dsh-sidebar-manager/1.0.0' }
    }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location && hops < 5) {
        res.resume();
        const nextUrl = new URL(res.headers.location, parsed).toString();
        httpsDownloadWithSha256(nextUrl, destFile, expectedSha256, onProgress, hops + 1).then(resolve, reject);
        return;
      }
      if (status < 200 || status >= 300) {
        res.resume();
        reject(new Error(`HTTP ${status} downloading ${parsed.pathname}`));
        return;
      }

      const total = Number(res.headers['content-length']) || 0;
      let loaded = 0;
      let lastPct = -1;
      const hash = crypto.createHash('sha256');
      const out = fs.createWriteStream(destFile);
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        try { out.destroy(); } catch {}
        try { fs.rmSync(destFile, { force: true }); } catch {}
        reject(err);
      };

      res.on('data', (chunk) => {
        loaded += chunk.length;
        hash.update(chunk);
        if (onProgress) {
          const pct = total > 0 ? Math.floor((loaded / total) * 10) * 10 : -1;
          if (pct !== lastPct) {
            lastPct = pct;
            onProgress(loaded, total, pct);
          }
        }
      });
      res.on('error', fail);
      out.on('error', fail);
      res.pipe(out);
      out.on('finish', () => {
        if (settled) return;
        settled = true;
        out.close(() => {
          const actualSha = hash.digest('hex').toLowerCase();
          const wantSha = String(expectedSha256 || '').trim().toLowerCase();
          if (wantSha && actualSha !== wantSha) {
            try { fs.rmSync(destFile, { force: true }); } catch {}
            reject(new Error(`SHA-256 mismatch (expected ${wantSha.slice(0, 12)}…, got ${actualSha.slice(0, 12)}…)`));
            return;
          }
          resolve({ bytes: loaded, sha256: actualSha });
        });
      });
    });

    req.on('timeout', () => { req.destroy(new Error('ETIMEDOUT: download stream stalled')); });
    req.on('error', (err) => {
      try { fs.rmSync(destFile, { force: true }); } catch {}
      const code = err && err.code ? `${err.code}: ` : '';
      reject(new Error(code + String(err && err.message ? err.message : err)));
    });
  });
}

async function handleProbeNodeSize(params) {
  const url = String((params && params.url) || '').trim();
  return httpsProbeSize(url);
}

async function installNodeFromLocalArchive(archivePath, filename, version, params) {
  if (!archivePath || !isFileReadable(archivePath)) {
    throw new Error('Downloaded Node.js archive is missing.');
  }
  if (!/^node-v[\d.]+-(win|darwin|linux)-(x64|arm64)\.(zip|tar\.gz)$/.test(filename)) {
    throw new Error('Unexpected Node.js archive filename.');
  }

  const targetDir = getManagedNodeDir();
  const targetLabel = getManagedNodeLabel();
  const parentDir = path.dirname(targetDir);
  if (!isDir(parentDir)) fs.mkdirSync(parentDir, { recursive: true });

  const tmpDir = path.join(parentDir, `dsh-node.tmp-${Date.now()}`);
  const oldDir = path.join(parentDir, `dsh-node.old-${Date.now()}`);
  let movedOld = false;

  try {
    notify('dsh/log', { stream: 'info', line: `Extracting ${filename} to ${targetLabel}...` });
    const isZip = filename.endsWith('.zip');
    const ex = await extractArchive(archivePath, tmpDir, isZip);
    if (!ex.ok) {
      const env = await inspectEnv(params);
      return {
        ok: false,
        code: ex.code,
        tool: 'nodejs.org',
        command: `extract ${filename}`,
        stdout: ex.stdout,
        stderr: ex.stderr || 'Failed to extract Node.js archive.',
        env
      };
    }

    const entries = fs.readdirSync(tmpDir, { withFileTypes: true }).filter((e) => e.isDirectory());
    if (entries.length !== 1) {
      throw new Error('Unexpected archive layout: expected one top-level Node.js directory.');
    }
    const extractedRoot = path.join(tmpDir, entries[0].name);

    if (fs.existsSync(targetDir)) {
      fs.renameSync(targetDir, oldDir);
      movedOld = true;
    }
    try {
      fs.renameSync(extractedRoot, targetDir);
    } catch (renameErr) {
      if (movedOld && !fs.existsSync(targetDir)) {
        try { fs.renameSync(oldDir, targetDir); movedOld = false; } catch {}
      }
      throw renameErr;
    }
    if (movedOld) {
      try { fs.rmSync(oldDir, { recursive: true, force: true }); } catch {}
      movedOld = false;
    }

    const env = await inspectEnv(params);
    return {
      ok: Boolean(env.node && env.node.available),
      code: env.node && env.node.available ? 0 : -1,
      tool: 'nodejs.org',
      version,
      installDirLabel: targetLabel,
      command: `nodejs.org ${filename}`,
      stdout: `Installed ${version || filename} to ${targetLabel}` + (env.node && env.node.version ? ` (${env.node.version})` : ''),
      stderr: env.node && env.node.available ? '' : 'Node.js binary not found after extraction.',
      env
    };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function handleInstallNodeArchive(params) {
  const archivePath = params && params.downloads && typeof params.downloads.archive === 'string'
    ? params.downloads.archive
    : '';
  const filename = String((params && params.filename) || '').trim();
  const version = String((params && params.version) || '').trim();
  return installNodeFromLocalArchive(archivePath, filename, version, params);
}

async function handleDownloadAndInstallNode(params) {
  const url = String((params && params.url) || '').trim();
  const filename = String((params && params.filename) || '').trim();
  const version = String((params && params.version) || '').trim();
  const sha256 = String((params && params.sha256) || '').trim().toLowerCase();

  assertAllowedNodeUrl(url);
  if (!/^[0-9a-f]{64}$/.test(sha256)) {
    throw new Error('Valid SHA-256 checksum is required.');
  }
  if (!/^node-v[\d.]+-(win|darwin|linux)-(x64|arm64)\.(zip|tar\.gz)$/.test(filename)) {
    throw new Error('Unexpected Node.js archive filename.');
  }

  const targetDir = getManagedNodeDir();
  const parentDir = path.dirname(targetDir);
  if (!isDir(parentDir)) fs.mkdirSync(parentDir, { recursive: true });
  const archivePath = path.join(parentDir, `dsh-node-dl-${Date.now()}-${filename}`);

  try {
    notify('dsh/log', { stream: 'info', line: `[worker] Downloading ${filename} from nodejs.org...` });
    await httpsDownloadWithSha256(url, archivePath, sha256, (loaded, total, pct) => {
      const detail = total > 0
        ? `${pct}% (${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB)`
        : `${(loaded / 1048576).toFixed(1)} MB`;
      notify('dsh/log', { stream: 'info', line: `[worker] downloading · ${detail}` });
    });
    notify('dsh/log', { stream: 'info', line: `[worker] SHA-256 verified, extracting ${version}...` });
    return await installNodeFromLocalArchive(archivePath, filename, version, params);
  } catch (err) {
    const env = await inspectEnv(params);
    return {
      ok: false,
      code: -1,
      step: 'node',
      tool: 'nodejs.org',
      errorCode: 'NODE_DOWNLOAD_FAILED',
      command: url,
      stdout: '',
      stderr: String(err && err.message ? err.message : err),
      env
    };
  } finally {
    try { fs.rmSync(archivePath, { force: true }); } catch {}
  }
}

async function handleInstallPnpm(params) {
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);
  const npmInfo = findBinary('npm', dshInfo);
  if (!npmInfo.available) {
    return {
      ok: false,
      code: -1,
      command: 'npm install -g pnpm',
      stdout: '',
      stderr: 'npm executable not found on PATH or near dsh.',
      env: await inspectEnv(params)
    };
  }

  notify('dsh/log', { stream: 'info', line: `Installing pnpm via ${npmInfo.command} install -g pnpm...` });
  const res = await runExec(npmInfo.command, ['install', '-g', 'pnpm'], dshInfo, dshHome, {
    timeoutMs: 180_000,
    emitLogs: true
  });
  const env = await inspectEnv(params);
  return {
    ok: res.ok && Boolean(env.pnpm && env.pnpm.available),
    code: res.code,
    command: res.command,
    stdout: res.stdout,
    stderr: res.stderr,
    durationMs: res.durationMs,
    env
  };
}

async function listPluginsForProfile(params) {
  const profile = assertValidProfile((params && params.profile) || DEFAULT_ENGINE_PROFILE);
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);

  const globalPatchPath = path.join(dshHome, 'cordis.patch.yml');
  const globalPatch = readTextSafe(globalPatchPath);
  const globalEntries = globalPatch.exists ? parsePatchEntries(globalPatch.content) : [];

  const profilePatchPath = safeJoinInside(dshHome, 'profiles', profile, 'cordis.patch.yml');
  const profilePatch = readTextSafe(profilePatchPath);
  const profileEntries = profilePatch.exists ? parsePatchEntries(profilePatch.content) : [];

  const pkgInfo = readProfilePackageJson(dshHome, profile);

  let lsResult = null;
  let cliPlugins = [];
  if (dshInfo.available) {
    lsResult = await runDsh(dshInfo, ['plugin', '--profile', profile, 'ls'], dshHome, { timeoutMs: 25_000 });
    if (lsResult.ok) {
      cliPlugins = parseDshPluginLs(lsResult.stdout);
    }
  }

  // Merge package.json + CLI plugins cleanly by name
  const mergedMap = new Map();
  for (const pkg of pkgInfo.packages) {
    mergedMap.set(pkg.name, { ...pkg, sources: [pkg.source] });
  }
  for (const item of cliPlugins) {
    const existing = mergedMap.get(item.name);
    if (existing) {
      if (!existing.version && item.version) existing.version = item.version;
      if (!existing.sources.includes('dsh-ls')) existing.sources.push('dsh-ls');
    } else {
      mergedMap.set(item.name, { ...item, sources: ['dsh-ls'] });
    }
  }

  const plugins = [...mergedMap.values()].map((p) => {
    const lower = p.name.toLowerCase();
    const patchMatch = profileEntries.find((e) => e.name.toLowerCase().includes(lower) || e.id.toLowerCase() === lower)
      || globalEntries.find((e) => e.name.toLowerCase().includes(lower) || e.id.toLowerCase() === lower);
    return {
      ...p,
      isMarket: isMarketIdentifier(p.name) || isMarketIdentifier(p.version),
      patchId: patchMatch ? patchMatch.id : null,
      patchScope: patchMatch ? (profileEntries.includes(patchMatch) ? 'profile' : 'global') : null,
      disabled: patchMatch ? patchMatch.disabled : false
    };
  }).sort((a, b) => {
    if (a.isMarket !== b.isMarket) return a.isMarket ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const market = detectMarketInProfile(dshHome, profile, cliPlugins, globalEntries);
  const profiles = listProfiles(dshHome);
  const marketByProfile = {};
  for (const p of profiles) {
    marketByProfile[p] = p === profile
      ? market
      : detectMarketInProfile(dshHome, p, [], globalEntries);
  }

  return {
    profile,
    profiles,
    dsh: dshInfo,
    dshHome,
    plugins,
    market,
    marketByProfile,
    cli: lsResult ? {
      ok: lsResult.ok,
      code: lsResult.code,
      command: lsResult.command,
      stdout: lsResult.stdout,
      stderr: lsResult.stderr
    } : null,
    profilePatchExists: profilePatch.exists,
    profilePatchPath,
    packageJsonExists: pkgInfo.exists,
    packageJsonPath: pkgInfo.path
  };
}

function enableMarketInPatches(dshHome, profile) {
  const touched = [];
  const profilePatchPath = safeJoinInside(dshHome, 'profiles', profile, 'cordis.patch.yml');
  const globalPatchPath = path.join(dshHome, 'cordis.patch.yml');

  for (const [scope, filePath] of [['profile', profilePatchPath], ['global', globalPatchPath]]) {
    const raw = readTextSafe(filePath);
    if (!raw.exists || !raw.content) continue;
    const entries = parsePatchEntries(raw.content);
    let nextContent = raw.content;
    let changed = false;
    for (const entry of entries) {
      if (entry.isMarket && entry.disabled) {
        const res = updateEntryDisabledInYaml(nextContent, entry.id, false);
        if (res.changed) {
          nextContent = res.text;
          changed = true;
          touched.push({ scope, id: entry.id, path: filePath });
        }
      }
    }
    if (changed) {
      writeTextWithBackup(filePath, nextContent);
    }
  }
  return touched;
}

async function handleBootstrapMarket(params) {
  const profile = assertValidProfile((params && params.profile) || DEFAULT_ENGINE_PROFILE);
  const source = params && params.source === 'github' ? 'github' : 'npm';
  const spec = source === 'github' ? MARKET_GITHUB_SPEC : MARKET_NPM_PKG;
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);

  let combinedStdout = '';
  let combinedStderr = '';
  let nodeInstalledNow = false;
  let pnpmInstalledNow = false;
  const syncWeb = Boolean(params && params.syncWeb) && profile !== 'web';
  let nodeInfo = findBinary('node', dshInfo);

  if (!nodeInfo.available) {
    const installer = detectNodeInstaller(dshInfo);
    if (!installer.available) {
      const env = await inspectEnv(params);
      return {
        ok: false,
        step: 'node',
        errorCode: 'NODE_INSTALL_MANUAL',
        manualUrl: 'https://nodejs.org/en/download',
        command: '',
        stdout: '',
        stderr: 'No supported Node.js installer found (brew / winget / choco / scoop / fnm / volta). Install Node.js LTS from https://nodejs.org/en/download.',
        env,
        state: await listPluginsForProfile({ profile, dshHome, dshPath: params && params.dshPath })
      };
    }

    const nodeCmdLabel = [installer.tool, ...installer.args].join(' ');
    notify('dsh/log', { stream: 'info', line: `[1/3] Installing prerequisite Node.js via ${nodeCmdLabel}...` });
    const nodeRes = await runExec(installer.command, installer.args, dshInfo, dshHome, {
      timeoutMs: 240_000,
      emitLogs: true
    });
    if (nodeRes.stdout) combinedStdout += `[node]\n${nodeRes.stdout.trim()}\n`;
    if (nodeRes.stderr) combinedStderr += `[node]\n${nodeRes.stderr.trim()}\n`;

    nodeInfo = findBinary('node', dshInfo);
    if (!nodeRes.ok || !nodeInfo.available) {
      const env = await inspectEnv(params);
      return {
        ok: false,
        step: 'node',
        errorCode: 'NODE_INSTALL_FAILED',
        command: nodeCmdLabel,
        stdout: combinedStdout.trim(),
        stderr: combinedStderr.trim() || 'Node.js install failed.',
        env,
        state: await listPluginsForProfile({ profile, dshHome, dshPath: params && params.dshPath })
      };
    }
    nodeInstalledNow = true;
  }

  if (!dshInfo.available) {
    const env = await inspectEnv(params);
    return {
      ok: false,
      step: 'dsh',
      errorCode: 'DSH_NOT_FOUND',
      nodeInstalledNow,
      command: nodeInstalledNow ? 'install node && dsh' : 'dsh',
      stdout: combinedStdout.trim(),
      stderr: (combinedStderr.trim() ? combinedStderr.trim() + '\n' : '') + (dshInfo.error || 'dsh executable not found.'),
      env,
      state: await listPluginsForProfile({ profile, dshHome, dshPath: params && params.dshPath })
    };
  }

  let pnpmInfo = findBinary('pnpm', dshInfo);

  if (!pnpmInfo.available) {
    const npmInfo = findBinary('npm', dshInfo);
    if (!npmInfo.available) {
      const env = await inspectEnv(params);
      return {
        ok: false,
        step: 'pnpm',
        errorCode: 'NPM_NOT_FOUND',
        command: 'npm install -g pnpm',
        stdout: '',
        stderr: 'npm executable not found on PATH or near dsh.',
        env,
        state: await listPluginsForProfile({ profile, dshHome, dshPath: params && params.dshPath })
      };
    }

    notify('dsh/log', { stream: 'info', line: `[1/2] Installing prerequisite pnpm via ${npmInfo.command} install -g pnpm...` });
    const pnpmRes = await runExec(npmInfo.command, ['install', '-g', 'pnpm'], dshInfo, dshHome, {
      timeoutMs: 180_000,
      emitLogs: true
    });
    if (pnpmRes.stdout) combinedStdout += `[pnpm]\n${pnpmRes.stdout.trim()}\n`;
    if (pnpmRes.stderr) combinedStderr += `[pnpm]\n${pnpmRes.stderr.trim()}\n`;

    pnpmInfo = findBinary('pnpm', dshInfo);
    if (!pnpmRes.ok || !pnpmInfo.available) {
      const env = await inspectEnv(params);
      return {
        ok: false,
        step: 'pnpm',
        errorCode: 'PNPM_INSTALL_FAILED',
        command: pnpmRes.command,
        stdout: combinedStdout.trim(),
        stderr: combinedStderr.trim() || 'pnpm install failed.',
        env,
        state: await listPluginsForProfile({ profile, dshHome, dshPath: params && params.dshPath })
      };
    }
    pnpmInstalledNow = true;
  }

  notify('dsh/log', { stream: 'info', line: `${pnpmInstalledNow ? '[2/2] ' : ''}Installing ${spec} into engine profile "${profile}"...` });
  const marketRes = await runDsh(dshInfo, ['plugin', '--profile', profile, 'add', spec], dshHome, {
    timeoutMs: 180_000,
    emitLogs: true
  });
  if (marketRes.stdout) combinedStdout += `[dsh-market]\n${marketRes.stdout.trim()}\n`;
  if (marketRes.stderr) combinedStderr += `[dsh-market]\n${marketRes.stderr.trim()}\n`;

  let enabledEntries = [];
  if (marketRes.ok) {
    enabledEntries = enableMarketInPatches(dshHome, profile);
    if (syncWeb) {
      notify('dsh/log', { stream: 'info', line: `Syncing ${spec} into "web" profile for UI preview...` });
      const webRes = await runDsh(dshInfo, ['plugin', '--profile', 'web', 'add', spec], dshHome, {
        timeoutMs: 180_000,
        emitLogs: true
      });
      if (webRes.stdout) combinedStdout += `\n[web]\n${webRes.stdout.trim()}`;
      if (webRes.stderr) combinedStderr += `\n[web]\n${webRes.stderr.trim()}`;
    }
  }

  const env = await inspectEnv(params);
  const state = await listPluginsForProfile({ profile, dshHome, dshPath: params && params.dshPath });

  return {
    ok: marketRes.ok,
    step: 'market',
    errorCode: (!marketRes.ok && detectPnpmMissing(marketRes.stderr + '\n' + marketRes.stdout)) ? 'PNPM_NOT_FOUND' : undefined,
    pnpmInstalledNow,
    nodeInstalledNow,
    spec,
    profile,
    code: marketRes.code,
    command: [
      ...(nodeInstalledNow ? ['install node'] : []),
      ...(pnpmInstalledNow ? ['npm install -g pnpm'] : []),
      marketRes.command
    ].join(' && '),
    stdout: combinedStdout.trim(),
    stderr: combinedStderr.trim(),
    enabledEntries,
    env,
    state
  };
}

async function handleMarketInstall(params) {
  const profile = assertValidProfile((params && params.profile) || DEFAULT_ENGINE_PROFILE);
  const source = params && params.source === 'github' ? 'github' : 'npm';
  const isUpdate = Boolean(params && params.update);
  const spec = source === 'github'
    ? MARKET_GITHUB_SPEC
    : (isUpdate ? `${MARKET_NPM_PKG}@latest` : MARKET_NPM_PKG);
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);

  if (!dshInfo.available) {
    throw new Error(dshInfo.error || 'dsh executable not found.');
  }

  notify('dsh/log', { stream: 'info', line: `Installing ${spec} into profile "${profile}"...` });
  const res = await runDsh(dshInfo, ['plugin', '--profile', profile, 'add', spec], dshHome, {
    timeoutMs: 180_000,
    emitLogs: true
  });

  let enabledEntries = [];
  if (res.ok) {
    enabledEntries = enableMarketInPatches(dshHome, profile);
  }

  let stdout = res.stdout || '';
  let stderr = res.stderr || '';
  const syncWeb = Boolean(params && params.syncWeb) && profile !== 'web';
  if (res.ok && syncWeb) {
    notify('dsh/log', { stream: 'info', line: `Syncing ${spec} into "web" profile for UI preview...` });
    const webRes = await runDsh(dshInfo, ['plugin', '--profile', 'web', 'add', spec], dshHome, {
      timeoutMs: 180_000,
      emitLogs: true
    });
    if (webRes.stdout) stdout = `[${profile}]\n${stdout.trim()}\n[web]\n${webRes.stdout.trim()}`;
    if (webRes.stderr) stderr = `${stderr ? `[${profile}]\n${stderr.trim()}\n` : ''}[web]\n${webRes.stderr.trim()}`;
  }

  const state = await listPluginsForProfile({
    profile,
    dshHome,
    dshPath: params && params.dshPath
  });

  return {
    ok: res.ok,
    errorCode: (!res.ok && detectPnpmMissing(res.stderr + '\n' + res.stdout)) ? 'PNPM_NOT_FOUND' : undefined,
    spec,
    source,
    profile,
    code: res.code,
    command: syncWeb ? `${res.command} && web` : res.command,
    stdout,
    stderr,
    durationMs: res.durationMs,
    enabledEntries,
    state
  };
}

async function handleMarketEnable(params) {
  const profile = assertValidProfile((params && params.profile) || DEFAULT_ENGINE_PROFILE);
  const dshHome = resolveDshHome(params && params.dshHome);
  const enabledEntries = enableMarketInPatches(dshHome, profile);
  const state = await listPluginsForProfile({
    profile,
    dshHome,
    dshPath: params && params.dshPath
  });
  return {
    ok: true,
    profile,
    enabledEntries,
    state
  };
}

async function handlePluginAdd(params) {
  const profile = assertValidProfile((params && params.profile) || DEFAULT_ENGINE_PROFILE);
  const spec = assertValidSpec(params && params.spec, 'Package spec');
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);
  if (!dshInfo.available) {
    throw new Error(dshInfo.error || 'dsh executable not found.');
  }

  notify('dsh/log', { stream: 'info', line: `Adding ${spec} to profile "${profile}"...` });
  const res = await runDsh(dshInfo, ['plugin', '--profile', profile, 'add', spec], dshHome, {
    timeoutMs: 180_000,
    emitLogs: true
  });
  let stdout = res.stdout || '';
  let stderr = res.stderr || '';
  const syncWeb = Boolean(params && params.syncWeb) && profile !== 'web';
  if (res.ok && syncWeb) {
    notify('dsh/log', { stream: 'info', line: `Syncing ${spec} into "web" profile for UI preview...` });
    const webRes = await runDsh(dshInfo, ['plugin', '--profile', 'web', 'add', spec], dshHome, {
      timeoutMs: 180_000,
      emitLogs: true
    });
    if (webRes.stdout) stdout = `[${profile}]\n${stdout.trim()}\n[web]\n${webRes.stdout.trim()}`;
    if (webRes.stderr) stderr = `${stderr ? `[${profile}]\n${stderr.trim()}\n` : ''}[web]\n${webRes.stderr.trim()}`;
  }

  const state = await listPluginsForProfile({
    profile,
    dshHome,
    dshPath: params && params.dshPath
  });
  return {
    ok: res.ok,
    errorCode: (!res.ok && detectPnpmMissing(res.stderr + '\n' + res.stdout)) ? 'PNPM_NOT_FOUND' : undefined,
    spec,
    profile,
    code: res.code,
    command: syncWeb ? `${res.command} && web` : res.command,
    stdout,
    stderr,
    durationMs: res.durationMs,
    state
  };
}

async function handlePluginRemove(params) {
  const profile = assertValidProfile((params && params.profile) || DEFAULT_ENGINE_PROFILE);
  const name = assertValidSpec(params && params.name, 'Package name');
  const dshHome = resolveDshHome(params && params.dshHome);
  const dshInfo = findDsh(params && params.dshPath);
  if (!dshInfo.available) {
    throw new Error(dshInfo.error || 'dsh executable not found.');
  }

  notify('dsh/log', { stream: 'info', line: `Removing ${name} from profile "${profile}"...` });
  const res = await runDsh(dshInfo, ['plugin', '--profile', profile, 'remove', name], dshHome, {
    timeoutMs: 120_000,
    emitLogs: true
  });
  let stdout = res.stdout || '';
  let stderr = res.stderr || '';
  let syncedWeb = false;
  const syncWeb = Boolean(params && params.syncWeb) && profile !== 'web';
  if (res.ok && syncWeb) {
    const webPkg = readProfilePackageJson(dshHome, 'web');
    const inWeb = webPkg.packages.some((p) => p.name === name);
    if (inWeb) {
      syncedWeb = true;
      notify('dsh/log', { stream: 'info', line: `Syncing removal of ${name} from "web" profile...` });
      const webRes = await runDsh(dshInfo, ['plugin', '--profile', 'web', 'remove', name], dshHome, {
        timeoutMs: 120_000,
        emitLogs: true
      });
      if (webRes.stdout) stdout = `[${profile}]\n${stdout.trim()}\n[web]\n${webRes.stdout.trim()}`;
      if (webRes.stderr) stderr = `${stderr ? `[${profile}]\n${stderr.trim()}\n` : ''}[web]\n${webRes.stderr.trim()}`;
    }
  }
  const state = await listPluginsForProfile({
    profile,
    dshHome,
    dshPath: params && params.dshPath
  });
  return {
    ok: res.ok,
    name,
    profile,
    code: res.code,
    command: syncedWeb ? `${res.command} && web` : res.command,
    stdout,
    stderr,
    durationMs: res.durationMs,
    state
  };
}

function getPatchFilePath(dshHome, scope, profile) {
  if (scope === 'global') {
    return path.join(dshHome, 'cordis.patch.yml');
  }
  const p = assertValidProfile(profile);
  return safeJoinInside(dshHome, 'profiles', p, 'cordis.patch.yml');
}

function handlePatchRead(params) {
  const dshHome = resolveDshHome(params && params.dshHome);
  const scope = params && params.scope === 'global' ? 'global' : 'profile';
  const filePath = getPatchFilePath(dshHome, scope, params && params.profile);
  const raw = readTextSafe(filePath);
  const entries = raw.exists && raw.content ? parsePatchEntries(raw.content) : [];
  return {
    scope,
    profile: scope === 'profile' ? assertValidProfile(params && params.profile) : null,
    path: filePath,
    exists: raw.exists,
    size: raw.size,
    content: raw.content,
    error: raw.error || '',
    entries
  };
}

function handlePatchSave(params) {
  const dshHome = resolveDshHome(params && params.dshHome);
  const scope = params && params.scope === 'global' ? 'global' : 'profile';
  const content = typeof (params && params.content) === 'string' ? params.content : null;
  if (content === null) throw new Error('Patch content must be a string.');
  const filePath = getPatchFilePath(dshHome, scope, params && params.profile);
  const written = writeTextWithBackup(filePath, content);
  const entries = parsePatchEntries(content);
  return {
    ok: true,
    scope,
    path: filePath,
    backupPath: written.backupPath,
    size: written.size,
    entries
  };
}

function handlePatchToggle(params) {
  const dshHome = resolveDshHome(params && params.dshHome);
  const scope = params && params.scope === 'global' ? 'global' : 'profile';
  const entryId = String((params && params.id) || '').trim();
  if (!entryId) throw new Error('Entry id is required.');
  const disabled = Boolean(params && params.disabled);
  const filePath = getPatchFilePath(dshHome, scope, params && params.profile);
  const raw = readTextSafe(filePath);
  if (!raw.exists) throw new Error('Patch file does not exist.');
  const updated = updateEntryDisabledInYaml(raw.content, entryId, disabled);
  if (!updated.found) throw new Error(`Entry "${entryId}" not found in patch file.`);
  const written = writeTextWithBackup(filePath, updated.text);
  return {
    ok: true,
    scope,
    path: filePath,
    backupPath: written.backupPath,
    content: updated.text,
    entries: parsePatchEntries(updated.text)
  };
}

async function dispatch(request) {
  const params = request.params && typeof request.params === 'object' ? request.params : {};
  switch (request.method) {
    case 'env/inspect':
      return inspectEnv(params);
    case 'env/install-node':
      return handleInstallNode(params);
    case 'env/install-node-archive':
      return handleInstallNodeArchive(params);
    case 'env/probe-node-size':
      return handleProbeNodeSize(params);
    case 'env/download-install-node':
      return handleDownloadAndInstallNode(params);
    case 'env/install-pnpm':
      return handleInstallPnpm(params);
    case 'env/bootstrap-market':
      return handleBootstrapMarket(params);
    case 'web/status':
      return handleWebStatus(params);
    case 'web/start':
      return handleWebStart(params);
    case 'web/stop':
      return handleWebStop(params);
    case 'plugins/list':
      return listPluginsForProfile(params);
    case 'market/install':
      return handleMarketInstall(params);
    case 'market/enable':
      return handleMarketEnable(params);
    case 'plugin/add':
      return handlePluginAdd(params);
    case 'plugin/remove':
      return handlePluginRemove(params);
    case 'patch/read':
      return handlePatchRead(params);
    case 'patch/save':
      return handlePatchSave(params);
    case 'patch/toggle':
      return handlePatchToggle(params);
    default: {
      const err = new Error('Method not found');
      err.rpcCode = -32601;
      throw err;
    }
  }
}

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  let request;
  try {
    request = JSON.parse(line);
  } catch {
    replyErr(null, -32700, 'Parse error');
    return;
  }
  if (!request || typeof request.method !== 'string') {
    replyErr(request ? request.id ?? null : null, -32600, 'Invalid Request');
    return;
  }
  try {
    const result = await dispatch(request);
    replyOk(request.id, result);
  } catch (err) {
    const code = (err && typeof err.rpcCode === 'number') ? err.rpcCode : -32000;
    replyErr(request.id, code, err && err.message ? err.message : String(err));
  }
});
