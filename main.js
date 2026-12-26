const CHANNEL_NAME = 'dsh-sidebar-manager-v1';
const channel = new BroadcastChannel(CHANNEL_NAME);

const CATALOG_URLS = [
  'https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json',
  'https://dshmarket.com/index.json'
];
const CATALOG_TTL_MS = 15 * 60 * 1000;
const NODE_DIST_INDEX_URL = 'https://nodejs.org/dist/index.json';
const NODE_DIST_BASE_URL = 'https://nodejs.org/dist/';

let lastDlProgressKey = '';

function emitLog(line, stream = 'info') {
  channel.postMessage({
    dir: 'bg->ui',
    type: 'node-notification',
    method: 'dsh/log',
    params: { stream, line: String(line || '').slice(0, 300) }
  });
}

function getNodeArchiveTarget(platform, arch) {
  let osPart = '';
  let ext = '';
  if (platform === 'win32') { osPart = 'win'; ext = 'zip'; }
  else if (platform === 'darwin') { osPart = 'darwin'; ext = 'tar.gz'; }
  else if (platform === 'linux') { osPart = 'linux'; ext = 'tar.gz'; }
  else return null;

  let cpuPart = '';
  if (arch === 'x64') cpuPart = 'x64';
  else if (arch === 'arm64') cpuPart = 'arm64';
  else return null;

  return { osPart, cpuPart, ext };
}

async function resolveNodeLtsArchive(platform, arch) {
  const target = getNodeArchiveTarget(platform, arch);
  if (!target) {
    throw new Error('Unsupported platform/arch for direct Node.js download: ' + platform + '/' + arch);
  }

  emitLog('正在从 nodejs.org 查询最新 Node.js LTS 版本…');
  const idxRes = await cindy.fetch({
    url: NODE_DIST_INDEX_URL,
    method: 'GET',
    headers: { Accept: 'application/json' },
    timeoutMs: 30_000,
    as: 'text'
  });
  if (!idxRes || !idxRes.ok || idxRes.status < 200 || idxRes.status >= 300) {
    throw new Error('Failed to fetch nodejs.org dist index: ' + ((idxRes && (idxRes.message || ('HTTP ' + idxRes.status))) || 'error'));
  }

  const list = JSON.parse(idxRes.body);
  const lts = Array.isArray(list) ? list.find((item) => item && item.lts && typeof item.version === 'string' && /^v\d+\.\d+\.\d+$/.test(item.version)) : null;
  if (!lts) {
    throw new Error('No Node.js LTS release found in nodejs.org dist index.');
  }

  const version = lts.version;
  const filename = `node-${version}-${target.osPart}-${target.cpuPart}.${target.ext}`;
  const url = `${NODE_DIST_BASE_URL}${version}/${filename}`;
  const shaUrl = `${NODE_DIST_BASE_URL}${version}/SHASUMS256.txt`;

  emitLog(`已锁定 ${version}（${filename}），正在获取 SHA-256 校验值…`);
  const shaRes = await cindy.fetch({
    url: shaUrl,
    method: 'GET',
    headers: { Accept: 'text/plain' },
    timeoutMs: 30_000,
    as: 'text'
  });
  if (!shaRes || !shaRes.ok || shaRes.status < 200 || shaRes.status >= 300) {
    throw new Error('Failed to fetch SHASUMS256.txt: ' + ((shaRes && (shaRes.message || ('HTTP ' + shaRes.status))) || 'error'));
  }

  let sha256 = '';
  for (const rawLine of String(shaRes.body || '').split(/\r?\n/)) {
    const match = rawLine.trim().match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
    if (match && match[2].trim() === filename) {
      sha256 = match[1].toLowerCase();
      break;
    }
  }
  if (!sha256) {
    throw new Error('SHA-256 checksum not found for ' + filename);
  }

  return { version, filename, url, sha256 };
}

function canUseDownloads() {
  return Boolean(cindy.downloads && typeof cindy.downloads.start === 'function');
}

function attachDirectFlag(env) {
  if (!env || typeof env !== 'object') return env;
  return { ...env, nodeDirectDownload: true };
}

async function installNodeViaDirectDownload(baseParams, envInfo) {
  const info = await resolveNodeLtsArchive(envInfo.platform, envInfo.arch);
  let bytes = 0;
  try {
    const probeRes = await cindy.node.request({
      method: 'env/probe-node-size',
      params: { url: info.url },
      timeoutMs: 20_000
    });
    if (probeRes && probeRes.ok && probeRes.result && probeRes.result.ok && Number(probeRes.result.bytes) > 0) {
      bytes = Number(probeRes.result.bytes);
      emitLog(`安装包大小：${(bytes / 1048576).toFixed(1)} MB`);
    }
  } catch {
    // continue without pre-probed size
  }

  let dlFailureNote = '';
  if (canUseDownloads()) {
    lastDlProgressKey = '';
    emitLog(`开始下载 ${info.filename}（官方源 + SHA-256 校验）…`);
    const dlId = `node-lts-${Date.now()}`;
    const dlArgs = {
      id: dlId,
      url: info.url,
      sha256: info.sha256,
      ...(bytes > 0 ? { bytes } : {})
    };
    const dl = await cindy.downloads.start(dlArgs);
    if (dl && dl.ok && dl.token) {
      emitLog(`下载并校验完成${dl.fromCache ? '（命中缓存）' : ''}，正在解压安装 ${info.version}…`);
      const extractRes = await cindy.node.request({
        method: 'env/install-node-archive',
        params: {
          ...baseParams,
          version: info.version,
          filename: info.filename
        },
        downloadTokens: { archive: dl.token },
        timeoutMs: 120_000,
        maxTotalMs: 300_000
      });
      if (!extractRes || !extractRes.ok) {
        return {
          ok: false,
          code: -1,
          step: 'node',
          errorCode: 'NODE_EXTRACT_FAILED',
          command: info.filename,
          stdout: '',
          stderr: (extractRes && (extractRes.message || extractRes.error)) || 'Failed to extract Node.js archive.',
          env: attachDirectFlag(envInfo)
        };
      }
      const result = extractRes.result || {};
      return {
        ...result,
        env: attachDirectFlag(result.env || envInfo)
      };
    }

    dlFailureNote = [dl && dl.errorCode, dl && dl.message].filter(Boolean).join(': ') || 'unknown error';
    emitLog(`宿主下载通道未成功（${dlFailureNote}），切换为 Node 工作进程直连下载（同样校验 SHA-256）…`);
  }

  const workerDlRes = await cindy.node.request({
    method: 'env/download-install-node',
    params: {
      ...baseParams,
      url: info.url,
      filename: info.filename,
      version: info.version,
      sha256: info.sha256
    },
    timeoutMs: 90_000,
    maxTotalMs: 420_000
  });
  if (!workerDlRes || !workerDlRes.ok) {
    const errText = (workerDlRes && (workerDlRes.message || workerDlRes.error)) || 'Worker download failed.';
    return {
      ok: false,
      code: -1,
      step: 'node',
      errorCode: 'NODE_DOWNLOAD_FAILED',
      command: info.url,
      stdout: '',
      stderr: dlFailureNote ? `[cindy.downloads] ${dlFailureNote}\n[worker] ${errText}` : errText,
      env: attachDirectFlag(envInfo)
    };
  }

  const result = workerDlRes.result || {};
  if (!result.ok && dlFailureNote) {
    result.stderr = `[cindy.downloads] ${dlFailureNote}\n[worker] ${result.stderr || 'failed'}`;
  }
  return {
    ...result,
    env: attachDirectFlag(result.env || envInfo)
  };
}

async function handleInstallNodeFlow(params) {
  const safeParams = params && typeof params === 'object' ? params : {};
  const inspectRes = await cindy.node.request({ method: 'env/inspect', params: safeParams, timeoutMs: 25_000 });
  if (!inspectRes || !inspectRes.ok) {
    return {
      ok: false,
      code: -1,
      command: '',
      stdout: '',
      stderr: (inspectRes && (inspectRes.message || inspectRes.error)) || 'env/inspect failed'
    };
  }
  const env = inspectRes.result;
  if (env.nodeInstaller && env.nodeInstaller.available) {
    const pkgRes = await cindy.node.request({
      method: 'env/install-node',
      params: safeParams,
      timeoutMs: 60_000,
      maxTotalMs: 240_000
    });
    if (pkgRes && pkgRes.ok && pkgRes.result) {
      return { ...pkgRes.result, env: attachDirectFlag(pkgRes.result.env || env) };
    }
  }
  return installNodeViaDirectDownload(safeParams, env);
}

async function handleBootstrapMarketFlow(params) {
  const safeParams = params && typeof params === 'object' ? params : {};
  const inspectRes = await cindy.node.request({ method: 'env/inspect', params: safeParams, timeoutMs: 25_000 });
  if (!inspectRes || !inspectRes.ok) {
    throw new Error((inspectRes && (inspectRes.message || inspectRes.error)) || 'env/inspect failed');
  }
  let env = inspectRes.result;
  let nodeInstalledNow = false;
  let nodeStdout = '';
  let nodeStderr = '';

  if (!(env.node && env.node.available) && !(env.nodeInstaller && env.nodeInstaller.available)) {
    const dlRes = await installNodeViaDirectDownload(safeParams, env);
    if (!dlRes.ok) {
      let state = null;
      try {
        const listRes = await cindy.node.request({
          method: 'plugins/list',
          params: { profile: safeParams.profile || 'acp', dshHome: safeParams.dshHome, dshPath: safeParams.dshPath },
          timeoutMs: 25_000
        });
        if (listRes && listRes.ok) state = listRes.result;
      } catch {
        // ignore
      }
      return { ...dlRes, step: 'node', state };
    }
    nodeInstalledNow = true;
    nodeStdout = dlRes.stdout || '';
    nodeStderr = dlRes.stderr || '';
    env = dlRes.env || env;
  }

  const bootRes = await cindy.node.request({
    method: 'env/bootstrap-market',
    params: safeParams,
    timeoutMs: 60_000,
    maxTotalMs: 240_000
  });
  if (!bootRes || !bootRes.ok) {
    throw new Error((bootRes && (bootRes.message || bootRes.error)) || 'Bootstrap failed');
  }
  const result = bootRes.result || {};
  return {
    ...result,
    nodeInstalledNow: Boolean(result.nodeInstalledNow || nodeInstalledNow),
    stdout: [nodeStdout, result.stdout].filter(Boolean).join('\n').trim(),
    stderr: [nodeStderr, result.stderr].filter(Boolean).join('\n').trim(),
    env: attachDirectFlag(result.env || env)
  };
}

const ALLOWED_NODE_METHODS = new Set([
  'env/inspect',
  'env/install-node',
  'env/install-pnpm',
  'env/bootstrap-market',
  'web/status',
  'web/start',
  'web/stop',
  'plugins/list',
  'plugin/add',
  'plugin/remove',
  'market/install',
  'market/enable',
  'patch/read',
  'patch/save',
  'patch/toggle'
]);

const LONG_METHODS = new Set([
  'env/install-node',
  'env/install-pnpm',
  'env/bootstrap-market',
  'web/start',
  'plugin/add',
  'plugin/remove',
  'market/install'
]);

const inFlight = new Map();
const recentResults = new Map();
const RECENT_TTL_MS = 60_000;
const MAX_RECENT = 64;

let catalogCache = null;
let catalogFetchPromise = null;

function rememberResult(reqId, payload) {
  const now = Date.now();
  for (const [key, entry] of recentResults) {
    if (now - entry.at > RECENT_TTL_MS) recentResults.delete(key);
  }
  while (recentResults.size >= MAX_RECENT) {
    const oldest = recentResults.keys().next().value;
    if (oldest === undefined) break;
    recentResults.delete(oldest);
  }
  recentResults.set(reqId, { at: now, payload });
}

function normalizeCatalog(raw, sourceUrl) {
  const metaCategories = (raw && raw.metadata && raw.metadata.categories) || {};
  const rawPlugins = (raw && Array.isArray(raw.plugins)) ? raw.plugins : [];

  const categories = Object.entries(metaCategories).map(([id, info]) => ({
    id,
    zh: (info && info.title && info.title.zh) || id,
    en: (info && info.title && info.title.en) || id
  }));

  const plugins = [];
  for (let i = 0; i < rawPlugins.length; i += 1) {
    const p = rawPlugins[i];
    if (!p || !p.name) continue;
    const desc = p.description && typeof p.description === 'object' ? p.description : {};
    const meta = p.metadata && typeof p.metadata === 'object' ? p.metadata : {};
    const sortKeys = meta.sortKeys && typeof meta.sortKeys === 'object' ? meta.sortKeys : {};
    const versions = Array.isArray(p.versions) ? p.versions : [];
    const latest = versions[0] || {};
    const repoUrl = p.repository && typeof p.repository.url === 'string' ? p.repository.url : '';
    const homepage = typeof p.homepage === 'string' ? p.homepage : '';
    const keywords = Array.isArray(meta.keywords) ? meta.keywords.map((k) => String(k)) : [];

    const name = String(p.name);
    const title = String(p.title || name);
    const descZh = String(desc.zh || '');
    const descEn = String(desc.en || (typeof p.description === 'string' ? p.description : ''));
    const category = String(meta.category || '');
    const safeRepo = /^https:\/\//i.test(repoUrl) ? repoUrl : '';
    const safeHome = /^https:\/\//i.test(homepage) ? homepage : '';

    plugins.push({
      name,
      title,
      descZh,
      descEn,
      category,
      version: String(latest.version || ''),
      publishTimestamp: Number(latest.publishTimestamp) || 0,
      sourceType: (latest.source && latest.source.type) || 'npm',
      stars: Number(sortKeys.github_stars) || 0,
      downloads: Number(sortKeys.downloads_30d) || 0,
      repoUrl: safeRepo,
      homepage: safeHome,
      search: (name + ' ' + title + ' ' + descZh + ' ' + descEn + ' ' + category + ' ' + keywords.join(' ')).toLowerCase()
    });
  }

  return {
    fetchedAt: Date.now(),
    sourceUrl,
    categories,
    plugins
  };
}

async function fetchCatalogFromHost(forceRefresh) {
  if (!forceRefresh && catalogCache && (Date.now() - catalogCache.fetchedAt < CATALOG_TTL_MS)) {
    return catalogCache;
  }
  if (catalogFetchPromise) return catalogFetchPromise;

  catalogFetchPromise = (async () => {
    const errors = [];
    for (const url of CATALOG_URLS) {
      try {
        const res = await cindy.fetch({
          url,
          method: 'GET',
          headers: { Accept: 'application/json' },
          timeoutMs: 30_000,
          as: 'text'
        });
        if (!res || !res.ok) {
          errors.push(url + ': ' + ((res && res.message) || 'fetch failed'));
          continue;
        }
        if (res.status < 200 || res.status >= 300) {
          errors.push(url + ': HTTP ' + res.status);
          continue;
        }
        const parsed = JSON.parse(res.body);
        const normalized = normalizeCatalog(parsed, url);
        if (!normalized.plugins.length) {
          errors.push(url + ': empty catalog');
          continue;
        }
        catalogCache = normalized;
        return normalized;
      } catch (err) {
        errors.push(url + ': ' + String(err && err.message ? err.message : err));
      }
    }
    if (catalogCache) return catalogCache;
    throw new Error('Failed to load dsh plugin catalog: ' + errors.join(' | '));
  })();

  try {
    return await catalogFetchPromise;
  } finally {
    catalogFetchPromise = null;
  }
}

async function handleCatalogQuery(params) {
  const forceRefresh = Boolean(params && params.forceRefresh);
  const query = String((params && params.query) || '').trim().toLowerCase();
  const category = String((params && params.category) || '').trim();
  const sort = String((params && params.sort) || 'downloads');
  const offset = Math.max(0, Number(params && params.offset) || 0);
  const limit = Math.min(60, Math.max(10, Number(params && params.limit) || 30));

  const catalog = await fetchCatalogFromHost(forceRefresh);
  const terms = query ? query.split(/\s+/).filter(Boolean) : [];

  const filtered = [];
  for (let i = 0; i < catalog.plugins.length; i += 1) {
    const item = catalog.plugins[i];
    if (category && item.category !== category) continue;
    if (terms.length) {
      let ok = true;
      for (let j = 0; j < terms.length; j += 1) {
        if (!item.search.includes(terms[j])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }
    filtered.push(item);
  }

  filtered.sort((a, b) => {
    if (sort === 'stars') return (b.stars - a.stars) || (b.downloads - a.downloads);
    if (sort === 'recent') return (b.publishTimestamp - a.publishTimestamp) || (b.downloads - a.downloads);
    return (b.downloads - a.downloads) || (b.stars - a.stars);
  });

  const slice = filtered.slice(offset, offset + limit).map(({ search, ...rest }) => rest);

  return {
    total: filtered.length,
    catalogTotal: catalog.plugins.length,
    offset,
    limit,
    hasMore: offset + slice.length < filtered.length,
    sourceUrl: catalog.sourceUrl,
    fetchedAt: catalog.fetchedAt,
    categories: catalog.categories,
    items: slice
  };
}

async function handleUiRequest(msg) {
  const reqId = typeof msg.reqId === 'string' ? msg.reqId : '';
  const method = typeof msg.method === 'string' ? msg.method : '';
  if (!reqId || !method) return;

  const cached = recentResults.get(reqId);
  if (cached) {
    channel.postMessage(cached.payload);
    return;
  }
  if (inFlight.has(reqId)) {
    return;
  }

  if (method === 'web/open-preview') {
    const rawUrl = String((msg.params && msg.params.url) || '').trim();
    let payload;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' || (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') || parsed.username || parsed.password) {
        throw new Error('Preview URL must be http://127.0.0.1 or http://localhost');
      }
      const opened = await cindy.preview({ url: parsed.toString(), reuseExisting: true });
      if (opened && opened.ok) {
        payload = { dir: 'bg->ui', type: 'rpc-response', reqId, ok: true, result: { ok: true, url: parsed.toString() } };
      } else {
        payload = {
          dir: 'bg->ui',
          type: 'rpc-response',
          reqId,
          ok: false,
          errorCode: opened && opened.errorCode,
          error: (opened && opened.message) || 'Failed to open sidebar preview'
        };
      }
    } catch (err) {
      payload = {
        dir: 'bg->ui',
        type: 'rpc-response',
        reqId,
        ok: false,
        error: String(err && err.message ? err.message : err)
      };
    }
    rememberResult(reqId, payload);
    channel.postMessage(payload);
    return;
  }

  if (method === 'catalog/query') {
    const promise = handleCatalogQuery(msg.params && typeof msg.params === 'object' ? msg.params : {});
    inFlight.set(reqId, promise);
    let payload;
    try {
      const result = await promise;
      payload = { dir: 'bg->ui', type: 'rpc-response', reqId, ok: true, result };
    } catch (err) {
      payload = {
        dir: 'bg->ui',
        type: 'rpc-response',
        reqId,
        ok: false,
        error: String(err && err.message ? err.message : err)
      };
    } finally {
      inFlight.delete(reqId);
    }
    rememberResult(reqId, payload);
    channel.postMessage(payload);
    return;
  }

  if (!ALLOWED_NODE_METHODS.has(method)) {
    const payload = {
      dir: 'bg->ui',
      type: 'rpc-response',
      reqId,
      ok: false,
      error: 'Unsupported method: ' + method
    };
    rememberResult(reqId, payload);
    channel.postMessage(payload);
    return;
  }

  if (method === 'env/install-node' || method === 'env/bootstrap-market') {
    const fn = method === 'env/install-node' ? handleInstallNodeFlow : handleBootstrapMarketFlow;
    const promise = fn(msg.params && typeof msg.params === 'object' ? msg.params : {});
    inFlight.set(reqId, promise);
    let payload;
    try {
      const result = await promise;
      payload = { dir: 'bg->ui', type: 'rpc-response', reqId, ok: true, result };
    } catch (err) {
      payload = {
        dir: 'bg->ui',
        type: 'rpc-response',
        reqId,
        ok: false,
        error: String(err && err.message ? err.message : err)
      };
    } finally {
      inFlight.delete(reqId);
    }
    rememberResult(reqId, payload);
    channel.postMessage(payload);
    return;
  }

  const isLong = LONG_METHODS.has(method);
  const promise = cindy.node.request({
    method,
    params: msg.params && typeof msg.params === 'object' ? msg.params : {},
    timeoutMs: isLong ? 60_000 : 25_000,
    ...(isLong ? { maxTotalMs: 240_000 } : {})
  });
  inFlight.set(reqId, promise);

  let payload;
  try {
    const res = await promise;
    if (res && res.ok) {
      const finalResult = method === 'env/inspect' ? attachDirectFlag(res.result) : res.result;
      payload = {
        dir: 'bg->ui',
        type: 'rpc-response',
        reqId,
        ok: true,
        result: finalResult
      };
    } else {
      payload = {
        dir: 'bg->ui',
        type: 'rpc-response',
        reqId,
        ok: false,
        error: (res && (res.message || res.error)) || 'Worker request failed',
        errorCode: (res && res.errorCode) || undefined
      };
    }
  } catch (err) {
    payload = {
      dir: 'bg->ui',
      type: 'rpc-response',
      reqId,
      ok: false,
      error: String(err && err.message ? err.message : err)
    };
  } finally {
    inFlight.delete(reqId);
  }

  rememberResult(reqId, payload);
  channel.postMessage(payload);
}

channel.addEventListener('message', function (event) {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.dir === 'ui->bg' && msg.type === 'rpc-request') {
    handleUiRequest(msg);
  }
});

cindy.onHostMessage(function (msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'host-context-changed') {
    channel.postMessage({ dir: 'bg->ui', type: 'host-context-changed' });
    return;
  }
  if (msg.type === 'event' && msg.name === 'node-notification') {
    channel.postMessage({
      dir: 'bg->ui',
      type: 'node-notification',
      method: msg.method,
      params: msg.params
    });
    return;
  }
  if (msg.type === 'event' && msg.name === 'download-progress' && msg.data) {
    const d = msg.data;
    const phase = String(d.phase || '');
    const loaded = Number(d.loaded) || 0;
    const total = Number(d.total) || 0;
    const pct = total > 0 ? Math.floor((loaded / total) * 10) * 10 : -1;
    const key = `${d.id || ''}:${phase}:${pct}`;
    if (key !== lastDlProgressKey) {
      lastDlProgressKey = key;
      const detail = total > 0
        ? `${pct}% (${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB)`
        : (loaded > 0 ? `${(loaded / 1048576).toFixed(1)} MB` : '');
      emitLog(`[download] ${phase}${detail ? ' · ' + detail : ''}`);
    }
  }
});
