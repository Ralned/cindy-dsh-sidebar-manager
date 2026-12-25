const CHANNEL_NAME = 'dsh-sidebar-manager-v1';
const channel = new BroadcastChannel(CHANNEL_NAME);

const CATALOG_URLS = [
  'https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json',
  'https://dshmarket.com/index.json'
];
const CATALOG_TTL_MS = 15 * 60 * 1000;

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
      payload = {
        dir: 'bg->ui',
        type: 'rpc-response',
        reqId,
        ok: true,
        result: res.result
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
  }
});
