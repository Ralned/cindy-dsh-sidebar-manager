(function () {
  'use strict';

  const CHANNEL_NAME = 'dsh-sidebar-manager-v1';
  const channel = new BroadcastChannel(CHANNEL_NAME);
  const $ = (id) => document.getElementById(id);

  const I18N = {
    'zh-CN': {
      title: 'DSH 插件管理',
      tabMarket: '市场',
      tabPlugins: '已安装',
      tabSettings: '设置',
      setupTitlePrereq: '尚未就绪：安装前置与 dsh-market',
      setupTitleMarket: '尚未安装 dsh-market',
      setupTitleEnable: 'dsh-market 已禁用',
      setupDescPrereq: '当前设备尚未安装 pnpm 或 dsh-market，点击下方按钮即可自动安装前置 pnpm 并启用 dsh-market。',
      setupDescMarket: 'pnpm 已就绪，点击下方按钮即可为引擎（{profile}）下载并启用 dsh-market。',
      setupDescEnable: 'dsh-market 已安装在引擎中但在补丁里被禁用，点击即可重新启用。',
      setupDescNoNode: '未检测到 Node.js（运行 dsh 与安装插件的前置依赖），请先安装 Node.js LTS。',
      setupDescNoDsh: '未检测到 dsh 可执行文件，请先安装 dsh 或在「设置」中填写路径。',
      bootstrapNodeAndAll: '一键安装 Node.js 与前置',
      nodeDownloadLink: '下载 Node.js ↗',
      nodeMissing: '未安装',
      nodeInstallBtn: '安装 Node.js',
      nodeInstalling: '正在下载并安装 Node.js…',
      nodeInstallOk: 'Node.js 已安装。',
      nodeInstallOkDirect: '已从 nodejs.org 官方源安装 Node.js（{dir}），当前插件内可立即使用。',
      nodeManualHint: '未检测到可用的自动安装工具（brew / winget / choco / scoop / fnm / volta），请从官网安装 Node.js LTS。',
      bootstrapAll: '一键安装前置与 dsh-market',
      bootstrapMarketOnly: '下载并启用 dsh-market',
      bootstrapEnableOnly: '启用 dsh-market',
      bootstrapRunning: '正在安装…',
      bootstrapOk: '前置与 dsh-market 已就绪（新开 dsh 引擎会话生效）',
      searchPlaceholder: '搜索 9,000+ dsh 引擎插件…',
      allCategories: '全部分类',
      sortDownloads: '下载量',
      sortStars: 'Stars',
      sortRecent: '最近更新',
      catalogLoading: '正在加载市场目录…',
      catalogEmpty: '没有匹配的插件',
      catalogCount: '共 {total} 个（显示 {shown}）',
      catalogFailed: '市场目录加载失败：{msg}',
      loadMore: '加载更多',
      installBtn: '安装',
      installedBadge: '已安装',
      repoLink: '仓库 ↗',
      marketNote: '提示：安装后需新开/重启 Cindy 的 dsh 引擎会话才会生效；纯 Web UI 面板不会在 ACP 对话中渲染。',
      addTitle: '手动安装 dsh 引擎插件',
      addPlaceholder: '例如：dsh-plan-note 或 github:owner/repo',
      addBtn: '安装',
      addingBtn: '安装中…',
      installedTitle: '已安装插件',
      loading: '正在读取…',
      noPlugins: '当前引擎 Profile 下暂无已安装插件',
      acpNote: '提示：增删插件后需新开/重启 Cindy 的 dsh 引擎会话才会生效。',
      envTitle: '环境状态',
      envDsh: 'dsh',
      envHome: 'DSH_HOME',
      profileLabel: '引擎 Profile',
      marketDesc: '为本机 dsh 引擎（{profile}）下载并启用 dsh-market。',
      marketInstalledOn: '已安装并启用',
      marketInstalledOff: '已安装（已禁用）',
      marketNotInstalled: '未安装',
      marketChecking: '检测中',
      marketDownloadEnable: '下载并启用 dsh-market',
      marketEnable: '启用 dsh-market',
      marketUpdate: '更新',
      marketRemove: '移除',
      marketInstalling: '正在安装…',
      confirmRemoveMarket: '确认从引擎「{profile}」移除 dsh-market？',
      confirmYes: '确认',
      confirmNo: '取消',
      clearLog: '清除',
      removeBtn: '移除',
      removingBtn: '移除中…',
      busyRemove: '正在移除 {name}…',
      basicSettingsTitle: '路径与安装源',
      setDshPath: 'dsh 可执行文件路径（留空自动查找）',
      setDshHome: 'DSH_HOME 目录（留空默认 ~/.dsh）',
      setProfile: '引擎 Profile 名称（默认 acp）',
      setSource: 'dsh-market 安装源',
      saveSettings: '保存设置',
      resetSettings: '恢复默认',
      settingsSaved: '设置已保存并重新检测环境',
      patchSectionTitle: 'Cordis 补丁配置',
      scopeGlobal: '全局补丁',
      scopeProfile: '引擎补丁 ({profile})',
      patchExists: '已存在',
      patchMissing: '未创建',
      patchWarn: 'Cordis 补丁按 id 整条替换。编辑时请保留 WorkBuddy 的 llm-pi-ai 条目，保存前会自动生成 .bak 备份。',
      entriesTitle: '已解析条目',
      noEntries: '暂无 `- id:` 条目',
      rawTitle: '原始 YAML',
      save: '保存',
      enable: '启用',
      disable: '禁用',
      enabled: '启用',
      disabled: '已禁用',
      protected: '保护 · WorkBuddy/模型',
      marketTag: '市场',
      savedOk: '已保存',
      savedWithBackup: '已保存（备份已写入 .bak）',
      marketInstallOk: 'dsh-market 已安装并启用（新开 dsh 会话后生效）',
      marketEnableOk: 'dsh-market 已启用',
      removeOk: '已移除 {name}',
      addOk: '已安装 {spec}',
      actionFailed: '操作失败：{msg}',
      settingsNote: '受插件沙箱隔离限制，本插件不会读取 workbuddy-dsh 等其他插件的私有账号目录。若需管理独立 DSH_HOME，请在此手动填入路径。',
      dshMissing: '未检测到 dsh 可执行文件，请在「设置」里填写路径。',
      busyInstall: '正在安装 {spec}…',
      cliWarn: 'dsh plugin ls 执行异常，已展示 package.json 结果',
      pnpmMissing: '未安装',
      pnpmInstallBtn: '安装 pnpm',
      pnpmInstalling: '正在安装 pnpm…',
      pnpmInstallOk: 'pnpm 已安装，现在可以下载并启用 dsh-market 或其他插件了。',
      pnpmRequired: '缺少 pnpm：请先点击市场顶部「一键安装前置与 dsh-market」或「设置」里的「安装 pnpm」。',
      openWebBtn: 'Web UI',
      webCardTitle: 'Web UI 侧栏预览（dsh web）',
      webCardDesc: '在 Cindy 右侧栏内置浏览器中打开本机 dsh web，原样使用 dsh-context 等全部网页 UI 插件。',
      webOpenSettingsBtn: '启动并在右侧栏打开',
      webFocusSettingsBtn: '在右侧栏打开',
      webStopBtn: '停止',
      webRunning: '运行中',
      webExternal: '外部运行中',
      webStopped: '未启动',
      webStarting: '正在启动 dsh web…',
      webOpenedOk: '已在右侧栏打开 dsh web',
      webStoppedOk: '已停止托管的 dsh web',
      webExternalNoStop: '检测到外部启动的 dsh web，请在原终端关闭。',
      webOpenBrowserBtn: '在浏览器打开 ↗',
      webCopyUrlBtn: '复制地址',
      webUrlCopied: '已复制地址：{url}',
      webCopyFailed: '复制失败，请手动复制地址。',
      webNoActiveSessionToast: 'dsh web 已启动，但当前整页模式没有活跃会话可承载右侧栏预览。',
      webNoActiveSessionHint: 'dsh web 已就绪，当前无活跃会话承载右侧栏预览，可在浏览器打开或先打开一个对话。',
      setWebPort: 'Web UI 端口（默认 3080）',
      setSyncWeb: '安装插件时同步安装到 web profile（用于在右侧栏预览网页 UI 插件）'
    },
    en: {
      title: 'DSH Plugins',
      tabMarket: 'Market',
      tabPlugins: 'Installed',
      tabSettings: 'Settings',
      setupTitlePrereq: 'Setup needed: prerequisites & dsh-market',
      setupTitleMarket: 'dsh-market not installed',
      setupTitleEnable: 'dsh-market is disabled',
      setupDescPrereq: 'This device is missing pnpm or dsh-market. Click below to install prerequisites and enable dsh-market.',
      setupDescMarket: 'pnpm is ready. Click below to download and enable dsh-market for engine profile "{profile}".',
      setupDescEnable: 'dsh-market is installed but disabled in your Cordis patch. Click to re-enable.',
      setupDescNoNode: 'Node.js is missing (required by dsh and plugin installs). Install Node.js LTS first.',
      setupDescNoDsh: 'dsh executable not found. Install dsh or configure its path in Settings.',
      bootstrapNodeAndAll: 'Install Node.js & prerequisites',
      nodeDownloadLink: 'Download Node.js ↗',
      nodeMissing: 'Missing',
      nodeInstallBtn: 'Install Node.js',
      nodeInstalling: 'Downloading & installing Node.js…',
      nodeInstallOk: 'Node.js installed.',
      nodeInstallOkDirect: 'Installed Node.js LTS from nodejs.org ({dir}). Ready to use in this plugin.',
      nodeManualHint: 'No automatic installer found (brew / winget / choco / scoop / fnm / volta). Please install Node.js LTS from nodejs.org.',
      bootstrapAll: 'Install prerequisites & dsh-market',
      bootstrapMarketOnly: 'Download & Enable dsh-market',
      bootstrapEnableOnly: 'Enable dsh-market',
      bootstrapRunning: 'Installing…',
      bootstrapOk: 'Prerequisites and dsh-market are ready (start a new dsh session to apply).',
      searchPlaceholder: 'Search 9,000+ dsh engine plugins…',
      allCategories: 'All categories',
      sortDownloads: 'Downloads',
      sortStars: 'Stars',
      sortRecent: 'Recent',
      catalogLoading: 'Loading market catalog…',
      catalogEmpty: 'No matching plugins found',
      catalogCount: '{total} total (showing {shown})',
      catalogFailed: 'Failed to load catalog: {msg}',
      loadMore: 'Load more',
      installBtn: 'Install',
      installedBadge: 'Installed',
      repoLink: 'Repo ↗',
      marketNote: 'Note: Changes apply to newly started Cindy dsh engine sessions. Web-only UI panels are not rendered in ACP chat.',
      addTitle: 'Manually install a dsh engine plugin',
      addPlaceholder: 'e.g. dsh-plan-note or github:owner/repo',
      addBtn: 'Install',
      addingBtn: 'Installing…',
      installedTitle: 'Installed plugins',
      loading: 'Loading…',
      noPlugins: 'No plugins installed in this engine profile yet',
      acpNote: 'Note: Changes apply to newly started Cindy dsh engine sessions.',
      envTitle: 'Environment',
      envDsh: 'dsh',
      envHome: 'DSH_HOME',
      profileLabel: 'Engine profile',
      marketDesc: 'Download and enable dsh-market for your local dsh engine ({profile}).',
      marketInstalledOn: 'Installed & enabled',
      marketInstalledOff: 'Installed (disabled)',
      marketNotInstalled: 'Not installed',
      marketChecking: 'Checking',
      marketDownloadEnable: 'Download & Enable dsh-market',
      marketEnable: 'Enable dsh-market',
      marketUpdate: 'Update',
      marketRemove: 'Remove',
      marketInstalling: 'Installing…',
      confirmRemoveMarket: 'Remove dsh-market from engine "{profile}"?',
      confirmYes: 'Confirm',
      confirmNo: 'Cancel',
      clearLog: 'Clear',
      removeBtn: 'Remove',
      removingBtn: 'Removing…',
      busyRemove: 'Removing {name}…',
      basicSettingsTitle: 'Paths & source',
      setDshPath: 'dsh executable path (blank for auto-detect)',
      setDshHome: 'DSH_HOME directory (blank for ~/.dsh)',
      setProfile: 'Engine profile name (default acp)',
      setSource: 'dsh-market install source',
      saveSettings: 'Save settings',
      resetSettings: 'Reset defaults',
      settingsSaved: 'Settings saved and environment refreshed',
      patchSectionTitle: 'Cordis patch config',
      scopeGlobal: 'Global patch',
      scopeProfile: 'Engine patch ({profile})',
      patchExists: 'Exists',
      patchMissing: 'Not created',
      patchWarn: 'Cordis patches replace entries by id. Keep WorkBuddy llm-pi-ai entries intact. A .bak backup is created before saving.',
      entriesTitle: 'Parsed entries',
      noEntries: 'No `- id:` entries found',
      rawTitle: 'Raw YAML',
      save: 'Save',
      enable: 'Enable',
      disable: 'Disable',
      enabled: 'Enabled',
      disabled: 'Disabled',
      protected: 'Protected · Model',
      marketTag: 'Market',
      savedOk: 'Saved',
      savedWithBackup: 'Saved (.bak backup created)',
      marketInstallOk: 'dsh-market installed and enabled (restart dsh session to apply)',
      marketEnableOk: 'dsh-market enabled',
      removeOk: 'Removed {name}',
      addOk: 'Installed {spec}',
      actionFailed: 'Action failed: {msg}',
      settingsNote: 'Due to plugin sandbox isolation, this plugin does not read private account directories owned by other plugins (such as workbuddy-dsh). Set a custom DSH_HOME above if needed.',
      dshMissing: 'dsh executable not found. Configure the path in Settings.',
      busyInstall: 'Installing {spec}…',
      cliWarn: 'dsh plugin ls returned an error; showing package.json entries',
      pnpmMissing: 'Missing',
      pnpmInstallBtn: 'Install pnpm',
      pnpmInstalling: 'Installing pnpm…',
      pnpmInstallOk: 'pnpm installed. You can now install dsh-market and engine plugins.',
      pnpmRequired: 'pnpm is missing. Click "Install prerequisites & dsh-market" in Market or "Install pnpm" in Settings.',
      openWebBtn: 'Web UI',
      webCardTitle: 'Web UI sidebar preview (dsh web)',
      webCardDesc: 'Open local dsh web inside Cindy right-sidebar browser so web UI plugins like dsh-context work natively.',
      webOpenSettingsBtn: 'Start & open in sidebar',
      webFocusSettingsBtn: 'Open in sidebar',
      webStopBtn: 'Stop',
      webRunning: 'Running',
      webExternal: 'External',
      webStopped: 'Stopped',
      webStarting: 'Starting dsh web…',
      webOpenedOk: 'Opened dsh web in the right sidebar',
      webStoppedOk: 'Stopped managed dsh web',
      webExternalNoStop: 'This dsh web instance was started externally; stop it in its terminal.',
      webOpenBrowserBtn: 'Open in browser ↗',
      webCopyUrlBtn: 'Copy URL',
      webUrlCopied: 'Copied URL: {url}',
      webCopyFailed: 'Copy failed; please copy the URL manually.',
      webNoActiveSessionToast: 'dsh web is running, but there is no active session to host a sidebar preview tab.',
      webNoActiveSessionHint: 'dsh web is ready. Open it in your browser, or switch to a chat session to use the sidebar preview.',
      setWebPort: 'Web UI port (default 3080)',
      setSyncWeb: 'Sync installs to the web profile (to preview web UI plugins in sidebar)'
    }
  };

  const state = {
    lang: 'zh-CN',
    tab: 'market',
    patchScope: 'global',
    prefs: {
      dshPath: '',
      dshHome: '',
      defaultProfile: 'acp',
      marketSource: 'npm',
      webPort: 3080,
      syncWeb: true,
      syncWebDefaulted: true
    },
    profile: 'acp',
    env: null,
    webStatus: null,
    pluginData: null,
    patchData: null,
    busy: false,
    installingPkg: null,
    removingPkg: null,
    confirmRemoveMarket: false,
    pendingRemovePlugin: null,
    activeLogTarget: 'settings', // 'setup' | 'plugins' | 'settings'
    logLines: [],
    catalog: {
      query: '',
      category: '',
      sort: 'downloads',
      offset: 0,
      limit: 30,
      total: 0,
      hasMore: false,
      sourceUrl: '',
      categories: [],
      items: [],
      loading: false,
      error: ''
    }
  };

  const pendingRpcs = new Map();
  let rpcSeq = 0;
  let searchTimer = null;

  function t(key, vars) {
    const dict = I18N[state.lang] || I18N.en;
    let s = dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        s = s.replaceAll('{' + k + '}', String(v));
      }
    }
    return s;
  }

  function formatCompact(num) {
    const n = Number(num) || 0;
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
    return String(n);
  }

  function applyLocaleText() {
    document.documentElement.lang = state.lang;
    $('t-title').textContent = t('title');
    $('tab-market').textContent = t('tabMarket');
    $('tab-plugins').textContent = t('tabPlugins');
    $('tab-settings').textContent = t('tabSettings');
    $('catalog-search').placeholder = t('searchPlaceholder');
    const sortSel = $('catalog-sort');
    sortSel.options[0].textContent = t('sortDownloads');
    sortSel.options[1].textContent = t('sortStars');
    sortSel.options[2].textContent = t('sortRecent');
    $('btn-catalog-more').textContent = t('loadMore');
    $('t-market-note').textContent = t('marketNote');
    $('btn-setup-log-clear').textContent = t('clearLog');
    $('btn-plugin-log-clear').textContent = t('clearLog');
    $('btn-log-clear').textContent = t('clearLog');
    $('t-add-title').textContent = t('addTitle');
    $('add-spec').placeholder = t('addPlaceholder');
    $('btn-add-submit').textContent = t('addBtn');
    $('t-installed-title').textContent = t('installedTitle');
    $('t-acp-note').textContent = t('acpNote');
    $('t-env-title').textContent = t('envTitle');
    $('t-env-dsh').textContent = t('envDsh');
    $('t-env-home').textContent = t('envHome');
    $('btn-install-node').textContent = t('nodeInstallBtn');
    $('node-download-link').textContent = t('nodeDownloadLink');
    $('btn-install-pnpm').textContent = t('pnpmInstallBtn');
    $('t-profile-label').textContent = t('profileLabel');
    $('env-profile-badge').textContent = state.profile;
    $('plugins-profile-badge').textContent = state.profile;
    $('t-market-desc').textContent = t('marketDesc', { profile: state.profile });
    $('btn-market-update').textContent = t('marketUpdate');
    $('btn-market-remove').textContent = t('marketRemove');
    $('btn-market-confirm-yes').textContent = t('confirmYes');
    $('btn-market-confirm-no').textContent = t('confirmNo');
    $('t-basic-settings-title').textContent = t('basicSettingsTitle');
    $('t-open-web').textContent = t('openWebBtn');
    $('t-web-card-title').textContent = t('webCardTitle');
    $('t-web-card-desc').textContent = t('webCardDesc');
    $('btn-web-stop').textContent = t('webStopBtn');
    $('web-fallback-open').textContent = t('webOpenBrowserBtn');
    $('link-web-browser').textContent = t('webOpenBrowserBtn');
    $('btn-web-copy-url').textContent = t('webCopyUrlBtn');
    $('btn-web-copy-settings').textContent = t('webCopyUrlBtn');
    if (!$('web-fallback-bar').classList.contains('is-hidden')) {
      $('web-fallback-msg').textContent = t('webNoActiveSessionHint');
    }
    $('btn-web-log-clear').textContent = t('clearLog');
    $('t-set-web-port').textContent = t('setWebPort');
    $('t-set-sync-web').textContent = t('setSyncWeb');
    $('t-set-dsh-path').textContent = t('setDshPath');
    $('t-set-dsh-home').textContent = t('setDshHome');
    $('t-set-profile').textContent = t('setProfile');
    $('t-set-source').textContent = t('setSource');
    $('btn-settings-save').textContent = t('saveSettings');
    $('btn-settings-reset').textContent = t('resetSettings');
    $('t-patch-section-title').textContent = t('patchSectionTitle');
    $('scope-global').textContent = t('scopeGlobal');
    $('scope-profile').textContent = t('scopeProfile', { profile: state.profile });
    $('t-patch-warn').textContent = t('patchWarn');
    $('t-entries-title').textContent = t('entriesTitle');
    $('t-raw-title').textContent = t('rawTitle');
    $('btn-patch-save').textContent = t('save');
    $('t-settings-note').textContent = t('settingsNote');
    renderCategoryOptions();
    renderSetupCard();
    renderCatalog();
    renderMarket();
    renderWebStatus();
    renderPlugins();
    renderPatch();
  }

  async function loadHostContext() {
    try {
      const res = await fetch('/app-context');
      if (!res.ok) return;
      const data = await res.json();
      const raw = (data && data.context && (data.context.uiLocale || data.context.locale)) || 'en';
      state.lang = /^zh/i.test(raw) ? 'zh-CN' : 'en';
    } catch {
      state.lang = 'en';
    }
    applyLocaleText();
  }

  async function loadPrefs() {
    try {
      const res = await fetch('/kv');
      if (!res.ok) return;
      const kv = await res.json();
      if (kv && typeof kv === 'object') {
        const savedProfile = typeof kv.defaultProfile === 'string' && kv.defaultProfile.trim() && kv.defaultProfile.trim() !== 'web'
          ? kv.defaultProfile.trim()
          : 'acp';
        const needsSyncDefault = !kv.syncWebDefaulted;
        state.prefs = {
          dshPath: typeof kv.dshPath === 'string' ? kv.dshPath : '',
          dshHome: typeof kv.dshHome === 'string' ? kv.dshHome : '',
          defaultProfile: savedProfile,
          marketSource: kv.marketSource === 'github' ? 'github' : 'npm',
          webPort: (Number.isInteger(Number(kv.webPort)) && Number(kv.webPort) >= 1024 && Number(kv.webPort) <= 65535) ? Number(kv.webPort) : 3080,
          syncWeb: needsSyncDefault ? true : Boolean(kv.syncWeb),
          syncWebDefaulted: true
        };
        if (needsSyncDefault) {
          try { await savePrefs(); } catch { /* ignore */ }
        }
      }
    } catch {
      // ignore
    }
    state.profile = state.prefs.defaultProfile;
    syncSettingsForm();
  }

  async function savePrefs() {
    await fetch('/kv', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(state.prefs)
    });
  }

  function syncSettingsForm() {
    $('set-dsh-path').value = state.prefs.dshPath || '';
    $('set-dsh-home').value = state.prefs.dshHome || '';
    $('set-default-profile').value = state.prefs.defaultProfile || 'acp';
    $('set-market-source').value = state.prefs.marketSource === 'github' ? 'github' : 'npm';
    $('set-web-port').value = String(state.prefs.webPort || 3080);
    $('set-sync-web').checked = Boolean(state.prefs.syncWeb);
  }

  function showToast(text, tone) {
    const el = $('toast-banner');
    el.textContent = text;
    el.className = 'status-banner' + (tone ? ' is-' + tone : '');
    if (!text) el.classList.add('is-hidden');
  }

  function getLogElements(target) {
    if (target === 'setup') return { box: $('setup-log-box'), cmd: $('setup-log-command'), pre: $('setup-log-pre') };
    if (target === 'plugins') return { box: $('plugin-log-box'), cmd: $('plugin-log-command'), pre: $('plugin-log-pre') };
    return { box: $('log-box'), cmd: $('log-command'), pre: $('log-pre') };
  }

  function appendLog(line, command, target) {
    if (target) state.activeLogTarget = target;
    const els = getLogElements(state.activeLogTarget);
    els.box.classList.remove('is-hidden');
    if (command) els.cmd.textContent = command;
    if (line) {
      state.logLines.push(line);
      if (state.logLines.length > 200) state.logLines = state.logLines.slice(-200);
      els.pre.textContent = state.logLines.join('\n');
      els.pre.scrollTop = els.pre.scrollHeight;
    }
  }

  function setOutputLog(command, stdout, stderr, target) {
    if (target) state.activeLogTarget = target;
    const els = getLogElements(state.activeLogTarget);
    state.logLines = [];
    const parts = [];
    if (stdout && stdout.trim()) parts.push(stdout.trim());
    if (stderr && stderr.trim()) parts.push(stderr.trim());
    if (!command && !parts.length) {
      els.box.classList.add('is-hidden');
      return;
    }
    els.box.classList.remove('is-hidden');
    els.cmd.textContent = command || '';
    els.pre.textContent = parts.join('\n');
  }

  async function callBg(method, params, timeoutMs = 40_000) {
    try {
      await fetch('/wake');
    } catch {
      // continue
    }

    const reqId = `r_${Date.now()}_${++rpcSeq}`;
    const message = { dir: 'ui->bg', type: 'rpc-request', reqId, method, params: params || {} };

    return new Promise((resolve, reject) => {
      let retryTimer = null;
      let timeoutTimer = null;

      function cleanup() {
        if (retryTimer) clearInterval(retryTimer);
        if (timeoutTimer) clearTimeout(timeoutTimer);
        pendingRpcs.delete(reqId);
      }

      pendingRpcs.set(reqId, (msg) => {
        cleanup();
        if (msg.ok) resolve(msg.result);
        else reject(new Error(msg.error || 'Request failed'));
      });

      channel.postMessage(message);
      retryTimer = setInterval(() => {
        channel.postMessage(message);
      }, 450);

      timeoutTimer = setTimeout(() => {
        cleanup();
        reject(new Error('Request timed out'));
      }, timeoutMs);
    });
  }

  channel.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || msg.dir !== 'bg->ui') return;

    if (msg.type === 'rpc-response') {
      const cb = pendingRpcs.get(msg.reqId);
      if (cb) cb(msg);
      return;
    }
    if (msg.type === 'host-context-changed') {
      loadHostContext();
      return;
    }
    if (msg.type === 'node-notification' && msg.method === 'dsh/log') {
      const line = msg.params && msg.params.line;
      if (line) appendLog(line);
    }
  });

  function setBusy(busy) {
    state.busy = busy;
    $('btn-refresh').disabled = busy;
    $('btn-open-web').disabled = busy;
    $('btn-web-open-settings').disabled = busy;
    $('btn-web-stop').disabled = busy;
    $('btn-bootstrap-market').disabled = busy;
    $('btn-install-node').disabled = busy;
    $('btn-install-pnpm').disabled = busy;
    $('btn-market-primary').disabled = busy;
    $('btn-market-update').disabled = busy;
    $('btn-market-remove').disabled = busy;
    $('btn-market-confirm-yes').disabled = busy;
    $('btn-market-confirm-no').disabled = busy;
    $('btn-add-submit').disabled = busy;
    $('btn-patch-save').disabled = busy;
    $('btn-catalog-refresh').disabled = busy;
    for (const btn of document.querySelectorAll('#plugin-list button, #entry-list button')) {
      btn.disabled = busy;
    }
    renderCatalog();
  }

  function workerBaseParams() {
    return {
      dshPath: state.prefs.dshPath || undefined,
      dshHome: state.prefs.dshHome || undefined
    };
  }

  function getInstalledSet() {
    const set = new Set();
    const list = (state.pluginData && state.pluginData.plugins) || [];
    for (const p of list) {
      if (p && p.name) set.add(String(p.name).toLowerCase());
    }
    return set;
  }

  function renderProfileBadge() {
    $('env-profile-badge').textContent = state.profile;
    $('plugins-profile-badge').textContent = state.profile;
    $('t-market-desc').textContent = t('marketDesc', { profile: state.profile });
    $('scope-profile').textContent = t('scopeProfile', { profile: state.profile });
  }

  function renderEnv() {
    const env = state.env;
    renderProfileBadge();
    if (!env) {
      $('env-version').textContent = '…';
      $('env-dsh-path').textContent = '—';
      $('env-dsh-home').textContent = '—';
      return;
    }
    if (env.dsh && env.dsh.available) {
      $('env-version').textContent = env.dsh.version || 'OK';
      $('env-version').className = 'badge badge-ok';
      $('env-dsh-path').textContent = env.dsh.versionError
        ? `${env.dsh.command} (${env.dsh.versionError})`
        : (env.dsh.command || 'dsh');
    } else {
      $('env-version').textContent = 'missing';
      $('env-version').className = 'badge badge-danger';
      $('env-dsh-path').textContent = t('dshMissing');
    }
    const nodeBadge = $('env-node-badge');
    const nodeBtn = $('btn-install-node');
    if (env.node && env.node.available) {
      nodeBadge.textContent = env.node.version || 'OK';
      nodeBadge.className = 'badge badge-ok';
      nodeBtn.classList.add('is-hidden');
    } else {
      nodeBadge.textContent = t('nodeMissing');
      nodeBadge.className = 'badge badge-danger';
      nodeBtn.classList.remove('is-hidden');
    }
    const pnpmBadge = $('env-pnpm-badge');
    const pnpmBtn = $('btn-install-pnpm');
    if (env.pnpm && env.pnpm.available) {
      pnpmBadge.textContent = env.pnpm.version || 'OK';
      pnpmBadge.className = 'badge badge-ok';
      pnpmBtn.classList.add('is-hidden');
    } else {
      pnpmBadge.textContent = t('pnpmMissing');
      pnpmBadge.className = 'badge badge-warn';
      pnpmBtn.classList.remove('is-hidden');
    }
    $('env-dsh-home').textContent = env.dshHome || '—';
  }

  function renderSetupCard() {
    const card = $('market-setup-card');
    const env = state.env;
    const market = state.pluginData && state.pluginData.market;
    if (!env || !market) {
      card.classList.add('is-hidden');
      return;
    }

    const hasNode = Boolean(env.node && env.node.available);
    const hasDsh = Boolean(env.dsh && env.dsh.available);
    const hasPnpm = Boolean(env.pnpm && env.pnpm.available);
    const hasMarket = Boolean(market.installed);
    const marketEnabled = Boolean(market.enabled);
    const canAutoInstallNode = Boolean((env.nodeInstaller && env.nodeInstaller.available) || env.nodeDirectDownload);

    if (hasNode && hasDsh && hasPnpm && hasMarket && marketEnabled) {
      card.classList.add('is-hidden');
      return;
    }

    card.classList.remove('is-hidden');
    const nodeBadge = $('prereq-node');
    nodeBadge.textContent = 'Node.js ' + (hasNode ? '✓' : '✕');
    nodeBadge.className = 'badge ' + (hasNode ? 'badge-ok' : 'badge-danger');

    const dshBadge = $('prereq-dsh');
    dshBadge.textContent = 'dsh ' + (hasDsh ? '✓' : '✕');
    dshBadge.className = 'badge ' + (hasDsh ? 'badge-ok' : 'badge-danger');

    const pnpmBadge = $('prereq-pnpm');
    pnpmBadge.textContent = 'pnpm ' + (hasPnpm ? '✓' : '✕');
    pnpmBadge.className = 'badge ' + (hasPnpm ? 'badge-ok' : 'badge-warn');

    const marketBadge = $('prereq-market');
    marketBadge.textContent = 'dsh-market ' + (marketEnabled ? '✓' : (hasMarket ? '!' : '✕'));
    marketBadge.className = 'badge ' + (marketEnabled ? 'badge-ok' : (hasMarket ? 'badge-warn' : 'badge-muted'));

    const btn = $('btn-bootstrap-market');
    const dlLink = $('node-download-link');
    dlLink.classList.add('is-hidden');

    if (!hasNode) {
      $('t-setup-title').textContent = t('setupTitlePrereq');
      $('t-setup-desc').textContent = t('setupDescNoNode');
      if (canAutoInstallNode) {
        btn.textContent = state.busy ? t('bootstrapRunning') : (hasDsh ? t('bootstrapNodeAndAll') : t('nodeInstallBtn'));
        btn.classList.remove('is-hidden');
      } else {
        btn.classList.add('is-hidden');
      }
      dlLink.classList.remove('is-hidden');
    } else if (!hasDsh) {
      $('t-setup-title').textContent = t('setupTitlePrereq');
      $('t-setup-desc').textContent = t('setupDescNoDsh');
      btn.classList.add('is-hidden');
    } else if (!hasPnpm) {
      $('t-setup-title').textContent = t('setupTitlePrereq');
      $('t-setup-desc').textContent = t('setupDescPrereq');
      btn.textContent = state.busy ? t('bootstrapRunning') : t('bootstrapAll');
      btn.classList.remove('is-hidden');
    } else if (!hasMarket) {
      $('t-setup-title').textContent = t('setupTitleMarket');
      $('t-setup-desc').textContent = t('setupDescMarket', { profile: state.profile });
      btn.textContent = state.busy ? t('bootstrapRunning') : t('bootstrapMarketOnly');
      btn.classList.remove('is-hidden');
    } else {
      $('t-setup-title').textContent = t('setupTitleEnable');
      $('t-setup-desc').textContent = t('setupDescEnable');
      btn.textContent = state.busy ? t('bootstrapRunning') : t('bootstrapEnableOnly');
      btn.classList.remove('is-hidden');
    }
  }

  function renderCategoryOptions() {
    const sel = $('catalog-category');
    const prev = state.catalog.category;
    sel.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = t('allCategories');
    sel.appendChild(allOpt);
    for (const cat of state.catalog.categories || []) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = state.lang === 'zh-CN' ? (cat.zh || cat.en || cat.id) : (cat.en || cat.zh || cat.id);
      sel.appendChild(opt);
    }
    sel.value = prev;
  }

  function renderCatalog() {
    const listEl = $('catalog-list');
    const moreBtn = $('btn-catalog-more');
    const metaEl = $('catalog-meta');
    const srcEl = $('catalog-source');

    if (state.catalog.loading && !state.catalog.items.length) {
      listEl.innerHTML = '';
      const empty = document.createElement('div');
      empty.className = 'card empty-state';
      empty.textContent = t('catalogLoading');
      listEl.appendChild(empty);
      moreBtn.classList.add('is-hidden');
      metaEl.textContent = '…';
      return;
    }

    if (state.catalog.error && !state.catalog.items.length) {
      listEl.innerHTML = '';
      const empty = document.createElement('div');
      empty.className = 'card empty-state';
      empty.textContent = t('catalogFailed', { msg: state.catalog.error });
      listEl.appendChild(empty);
      moreBtn.classList.add('is-hidden');
      metaEl.textContent = '—';
      return;
    }

    const items = state.catalog.items || [];
    metaEl.textContent = t('catalogCount', { total: state.catalog.total, shown: items.length });
    srcEl.textContent = state.catalog.sourceUrl ? (state.catalog.sourceUrl.includes('jsdelivr') ? 'jsdelivr' : 'dshmarket.com') : '';

    listEl.innerHTML = '';
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'card empty-state';
      empty.textContent = t('catalogEmpty');
      listEl.appendChild(empty);
      moreBtn.classList.add('is-hidden');
      return;
    }

    const installedSet = getInstalledSet();
    const catMap = new Map();
    for (const c of state.catalog.categories || []) {
      catMap.set(c.id, state.lang === 'zh-CN' ? (c.zh || c.en || c.id) : (c.en || c.zh || c.id));
    }

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'catalog-item';

      const head = document.createElement('div');
      head.className = 'catalog-item-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'catalog-item-title-wrap';

      const nameEl = document.createElement('div');
      nameEl.className = 'catalog-item-name mono';
      nameEl.textContent = item.name;
      titleWrap.appendChild(nameEl);

      const isInstalled = installedSet.has(item.name.toLowerCase());
      const actionWrap = document.createElement('div');
      actionWrap.className = 'list-item-actions';

      if (isInstalled) {
        const badge = document.createElement('span');
        badge.className = 'badge badge-ok';
        badge.textContent = t('installedBadge');
        actionWrap.appendChild(badge);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary btn-sm';
        btn.textContent = state.installingPkg === item.name ? t('addingBtn') : t('installBtn');
        btn.disabled = state.busy;
        btn.addEventListener('click', () => handleCatalogInstall(item.name));
        actionWrap.appendChild(btn);
      }

      head.appendChild(titleWrap);
      head.appendChild(actionWrap);
      card.appendChild(head);

      const descText = state.lang === 'zh-CN' ? (item.descZh || item.descEn) : (item.descEn || item.descZh);
      if (descText) {
        const desc = document.createElement('p');
        desc.className = 'catalog-item-desc';
        desc.textContent = descText;
        card.appendChild(desc);
      }

      const foot = document.createElement('div');
      foot.className = 'catalog-item-foot';

      const stats = document.createElement('div');
      stats.className = 'catalog-stats';
      if (item.version) {
        const v = document.createElement('span');
        v.className = 'mono';
        v.textContent = 'v' + item.version;
        stats.appendChild(v);
      }
      if (item.category) {
        const cb = document.createElement('span');
        cb.className = 'badge badge-muted';
        cb.textContent = catMap.get(item.category) || item.category;
        stats.appendChild(cb);
      }
      if (item.stars > 0) {
        const st = document.createElement('span');
        st.textContent = '★ ' + formatCompact(item.stars);
        stats.appendChild(st);
      }
      if (item.downloads > 0) {
        const dl = document.createElement('span');
        dl.textContent = '↓ ' + formatCompact(item.downloads);
        stats.appendChild(dl);
      }
      foot.appendChild(stats);

      const url = item.repoUrl || item.homepage;
      if (url) {
        const a = document.createElement('a');
        a.className = 'ext-link';
        a.href = url;
        a.textContent = t('repoLink');
        foot.appendChild(a);
      }

      card.appendChild(foot);
      listEl.appendChild(card);
    }

    moreBtn.classList.toggle('is-hidden', !state.catalog.hasMore);
    moreBtn.disabled = state.catalog.loading;
  }

  function renderMarket() {
    const data = state.pluginData;
    const market = data && data.market;
    const badge = $('market-status-badge');
    const ver = $('market-version');
    const primaryBtn = $('btn-market-primary');
    const updateBtn = $('btn-market-update');
    const removeBtn = $('btn-market-remove');

    if (!market) {
      badge.textContent = t('marketChecking');
      badge.className = 'badge badge-muted';
      ver.textContent = '';
      primaryBtn.textContent = t('marketDownloadEnable');
      primaryBtn.classList.remove('is-hidden');
      updateBtn.classList.add('is-hidden');
      removeBtn.classList.add('is-hidden');
    } else if (market.enabled) {
      badge.textContent = t('marketInstalledOn');
      badge.className = 'badge badge-ok';
      ver.textContent = market.version ? market.version : '';
      primaryBtn.classList.add('is-hidden');
      updateBtn.classList.remove('is-hidden');
      removeBtn.classList.remove('is-hidden');
    } else if (market.installed && market.disabledInPatch) {
      badge.textContent = t('marketInstalledOff');
      badge.className = 'badge badge-warn';
      ver.textContent = market.version ? market.version : '';
      primaryBtn.textContent = t('marketEnable');
      primaryBtn.classList.remove('is-hidden');
      updateBtn.classList.remove('is-hidden');
      removeBtn.classList.remove('is-hidden');
    } else {
      badge.textContent = t('marketNotInstalled');
      badge.className = 'badge badge-muted';
      ver.textContent = '';
      primaryBtn.textContent = t('marketDownloadEnable');
      primaryBtn.classList.remove('is-hidden');
      updateBtn.classList.add('is-hidden');
      removeBtn.classList.add('is-hidden');
    }

    const confirmBar = $('market-confirm-bar');
    if (state.confirmRemoveMarket && market && market.installed) {
      $('market-confirm-text').textContent = t('confirmRemoveMarket', { profile: state.profile });
      confirmBar.classList.remove('is-hidden');
    } else {
      confirmBar.classList.add('is-hidden');
    }
  }

  function renderPlugins() {
    const listEl = $('plugin-list');
    const countEl = $('plugins-count');
    listEl.innerHTML = '';

    if (!state.pluginData) {
      countEl.textContent = '0';
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('loading');
      listEl.appendChild(empty);
      return;
    }

    const plugins = state.pluginData.plugins || [];
    countEl.textContent = String(plugins.length);

    if (!plugins.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('noPlugins');
      listEl.appendChild(empty);
      return;
    }

    for (const plugin of plugins) {
      const item = document.createElement('div');
      item.className = 'list-item';

      const main = document.createElement('div');
      main.className = 'list-item-main';

      const titleRow = document.createElement('div');
      titleRow.className = 'list-item-title-row';

      const name = document.createElement('span');
      name.className = 'list-item-name mono';
      name.textContent = plugin.name;
      titleRow.appendChild(name);

      if (plugin.isMarket) {
        const b = document.createElement('span');
        b.className = 'badge badge-ok';
        b.textContent = t('marketTag');
        titleRow.appendChild(b);
      }
      if (plugin.disabled) {
        const b = document.createElement('span');
        b.className = 'badge badge-warn';
        b.textContent = t('disabled');
        titleRow.appendChild(b);
      }

      const meta = document.createElement('div');
      meta.className = 'list-item-meta';
      const metaParts = [];
      if (plugin.version) metaParts.push(plugin.version);
      if (plugin.inBundles) metaParts.push('bundle');
      if (plugin.kind && plugin.kind !== 'cli' && plugin.kind !== 'dependency') metaParts.push(plugin.kind);
      meta.textContent = metaParts.join(' · ') || state.profile;

      main.appendChild(titleRow);
      main.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'list-item-actions';

      if (plugin.patchId) {
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'btn btn-secondary btn-sm';
        toggleBtn.textContent = plugin.disabled ? t('enable') : t('disable');
        toggleBtn.disabled = state.busy;
        toggleBtn.addEventListener('click', () => handleTogglePatchEntry(plugin.patchScope || state.patchScope, plugin.patchId, !plugin.disabled));
        actions.appendChild(toggleBtn);
      }

      if (state.pendingRemovePlugin === plugin.name) {
        const isRemoving = state.removingPkg === plugin.name;
        const yesBtn = document.createElement('button');
        yesBtn.type = 'button';
        yesBtn.className = 'btn btn-danger btn-sm';
        yesBtn.textContent = isRemoving ? t('removingBtn') : t('confirmYes');
        yesBtn.disabled = state.busy || isRemoving;
        yesBtn.addEventListener('click', () => handleRemovePlugin(plugin.name, 'plugins'));

        const noBtn = document.createElement('button');
        noBtn.type = 'button';
        noBtn.className = 'btn btn-secondary btn-sm';
        noBtn.textContent = t('confirmNo');
        noBtn.disabled = state.busy || isRemoving;
        noBtn.addEventListener('click', () => {
          state.pendingRemovePlugin = null;
          renderPlugins();
        });

        actions.appendChild(yesBtn);
        actions.appendChild(noBtn);
      } else {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'btn btn-danger-ghost btn-sm';
        rmBtn.textContent = t('removeBtn');
        rmBtn.disabled = state.busy;
        rmBtn.addEventListener('click', () => {
          state.pendingRemovePlugin = plugin.name;
          renderPlugins();
        });
        actions.appendChild(rmBtn);
      }

      item.appendChild(main);
      item.appendChild(actions);
      listEl.appendChild(item);
    }
  }

  function renderPatch() {
    $('scope-global').classList.toggle('is-active', state.patchScope === 'global');
    $('scope-profile').classList.toggle('is-active', state.patchScope === 'profile');

    const data = state.patchData;
    const entryList = $('entry-list');
    entryList.innerHTML = '';

    if (!data) {
      $('patch-path').textContent = '—';
      $('patch-exists-badge').textContent = '—';
      $('entries-count').textContent = '0';
      return;
    }

    $('patch-path').textContent = data.path;
    $('patch-exists-badge').textContent = data.exists ? t('patchExists') : t('patchMissing');
    $('patch-exists-badge').className = 'badge ' + (data.exists ? 'badge-ok' : 'badge-muted');
    $('patch-editor').value = data.content || '';

    const entries = data.entries || [];
    $('entries-count').textContent = String(entries.length);

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('noEntries');
      entryList.appendChild(empty);
      return;
    }

    for (const entry of entries) {
      const item = document.createElement('div');
      item.className = 'list-item';

      const main = document.createElement('div');
      main.className = 'list-item-main';

      const titleRow = document.createElement('div');
      titleRow.className = 'list-item-title-row';

      const idSpan = document.createElement('span');
      idSpan.className = 'list-item-name mono';
      idSpan.textContent = entry.id;
      titleRow.appendChild(idSpan);

      if (entry.isWorkBuddy) {
        const b = document.createElement('span');
        b.className = 'badge badge-warn';
        b.textContent = t('protected');
        titleRow.appendChild(b);
      }
      if (entry.isMarket) {
        const b = document.createElement('span');
        b.className = 'badge badge-ok';
        b.textContent = t('marketTag');
        titleRow.appendChild(b);
      }
      if (entry.disabled) {
        const b = document.createElement('span');
        b.className = 'badge badge-danger';
        b.textContent = t('disabled');
        titleRow.appendChild(b);
      }

      const meta = document.createElement('div');
      meta.className = 'list-item-meta mono';
      meta.textContent = entry.name || (entry.disabled ? t('disabled') : t('enabled'));

      main.appendChild(titleRow);
      main.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'list-item-actions';
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn btn-secondary btn-sm';
      toggleBtn.textContent = entry.disabled ? t('enable') : t('disable');
      toggleBtn.disabled = state.busy;
      toggleBtn.addEventListener('click', () => handleTogglePatchEntry(data.scope, entry.id, !entry.disabled));
      actions.appendChild(toggleBtn);

      item.appendChild(main);
      item.appendChild(actions);
      entryList.appendChild(item);
    }
  }

  async function queryCatalog(resetOffset, forceRefresh) {
    if (resetOffset) state.catalog.offset = 0;
    state.catalog.loading = true;
    state.catalog.error = '';
    renderCatalog();

    try {
      const res = await callBg('catalog/query', {
        query: state.catalog.query,
        category: state.catalog.category,
        sort: state.catalog.sort,
        offset: state.catalog.offset,
        limit: state.catalog.limit,
        forceRefresh: Boolean(forceRefresh)
      }, 45_000);

      state.catalog.categories = res.categories || [];
      state.catalog.total = Number(res.total) || 0;
      state.catalog.hasMore = Boolean(res.hasMore);
      state.catalog.sourceUrl = res.sourceUrl || '';
      state.catalog.items = resetOffset ? (res.items || []) : state.catalog.items.concat(res.items || []);
      state.catalog.offset = state.catalog.items.length;
      renderCategoryOptions();
    } catch (err) {
      state.catalog.error = err.message || 'error';
    } finally {
      state.catalog.loading = false;
      renderCatalog();
    }
  }

  function renderWebStatus() {
    const ws = state.webStatus;
    const port = state.prefs.webPort || 3080;
    const dot = $('web-top-dot');
    const badge = $('web-status-badge');
    const urlLabel = $('web-url-label');
    const openBtn = $('btn-web-open-settings');
    const browserLink = $('link-web-browser');
    const copyBtn = $('btn-web-copy-settings');
    const stopBtn = $('btn-web-stop');
    const logBox = $('web-log-box');
    const logPre = $('web-log-pre');
    const url = (ws && ws.url) || `http://127.0.0.1:${port}`;

    urlLabel.textContent = `127.0.0.1:${(ws && ws.port) || port}`;
    browserLink.href = url;
    if (ws && ws.running) {
      dot.className = 'chip-dot is-on';
      badge.textContent = ws.managed ? t('webRunning') : t('webExternal');
      badge.className = 'badge ' + (ws.managed ? 'badge-ok' : 'badge-warn');
      openBtn.textContent = t('webFocusSettingsBtn');
      browserLink.classList.remove('is-hidden');
      copyBtn.classList.remove('is-hidden');
      stopBtn.classList.toggle('is-hidden', !ws.managed);
    } else {
      dot.className = 'chip-dot';
      badge.textContent = t('webStopped');
      badge.className = 'badge badge-muted';
      openBtn.textContent = t('webOpenSettingsBtn');
      browserLink.classList.add('is-hidden');
      copyBtn.classList.add('is-hidden');
      stopBtn.classList.add('is-hidden');
    }

    if (ws && Array.isArray(ws.logs) && ws.logs.length) {
      logPre.textContent = ws.logs.join('\n');
      if (ws.lastError) logBox.classList.remove('is-hidden');
    }
  }

  async function refreshWebStatus() {
    try {
      state.webStatus = await callBg('web/status', { port: state.prefs.webPort || 3080 });
      renderWebStatus();
    } catch {
      // ignore
    }
  }

  function showWebFallback(url) {
    $('web-fallback-msg').textContent = t('webNoActiveSessionHint');
    $('web-fallback-url').textContent = url;
    $('web-fallback-open').href = url;
    $('web-fallback-bar').classList.remove('is-hidden');
  }

  function hideWebFallback() {
    $('web-fallback-bar').classList.add('is-hidden');
  }

  async function copyWebUrl() {
    const port = state.prefs.webPort || 3080;
    const url = (state.webStatus && state.webStatus.url) || `http://127.0.0.1:${port}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t('webUrlCopied', { url }), 'ok');
    } catch {
      try {
        const tmp = document.createElement('textarea');
        tmp.value = url;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(tmp);
        showToast(ok ? t('webUrlCopied', { url }) : t('webCopyFailed'), ok ? 'ok' : 'warn');
      } catch {
        showToast(t('webCopyFailed'), 'warn');
      }
    }
  }

  function isNoActiveSessionError(msg) {
    return /没有活跃会话|无活跃会话|no active session/i.test(String(msg || ''));
  }

  async function handleOpenWebUi() {
    if (state.busy) return;
    hideWebFallback();
    setBusy(true);
    showToast(t('webStarting'), '');
    let startedUrl = '';
    try {
      const startRes = await callBg('web/start', {
        ...workerBaseParams(),
        port: state.prefs.webPort || 3080
      }, 45_000);
      state.webStatus = startRes;
      renderWebStatus();
      if (startRes.logs && startRes.logs.length) {
        $('web-log-pre').textContent = startRes.logs.join('\n');
      }
      if (!startRes.ok) {
        $('web-log-box').classList.remove('is-hidden');
        showToast(t('actionFailed', { msg: startRes.error || 'dsh web start failed' }), 'err');
        return;
      }

      startedUrl = startRes.url;
      const openRes = await callBg('web/open-preview', { url: startRes.url }, 15_000);
      if (openRes && openRes.ok) {
        showToast(t('webOpenedOk'), 'ok');
      } else {
        const errMsg = (openRes && (openRes.error || openRes.message)) || 'preview failed';
        if (isNoActiveSessionError(errMsg)) {
          showWebFallback(startRes.url);
          showToast(t('webNoActiveSessionToast'), 'warn');
        } else {
          showToast(t('actionFailed', { msg: errMsg }), 'err');
        }
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      if (startedUrl && isNoActiveSessionError(msg)) {
        showWebFallback(startedUrl);
        showToast(t('webNoActiveSessionToast'), 'warn');
      } else {
        $('web-log-box').classList.remove('is-hidden');
        showToast(t('actionFailed', { msg }), 'err');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleStopWebUi() {
    if (state.busy) return;
    setBusy(true);
    try {
      const res = await callBg('web/stop', { port: state.prefs.webPort || 3080 }, 20_000);
      state.webStatus = res;
      renderWebStatus();
      if (res.external) {
        showToast(t('webExternalNoStop'), 'warn');
      } else {
        showToast(t('webStoppedOk'), 'ok');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function refreshAll() {
    setBusy(true);
    try {
      const env = await callBg('env/inspect', workerBaseParams());
      state.env = env;
      renderEnv();

      const pluginData = await callBg('plugins/list', {
        ...workerBaseParams(),
        profile: state.profile
      });
      state.pluginData = pluginData;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      renderCatalog();
      await refreshWebStatus();

      if (pluginData.cli && !pluginData.cli.ok && env.dsh && env.dsh.available) {
        setOutputLog(pluginData.cli.command, pluginData.cli.stdout, pluginData.cli.stderr, 'plugins');
        showToast(t('cliWarn'), 'warn');
      } else if (!env.dsh || !env.dsh.available) {
        showToast(t('dshMissing'), 'err');
      } else if (env.dsh.versionError) {
        showToast(env.dsh.versionError, 'warn');
      } else {
        showToast('', '');
      }

      if (state.tab === 'settings') {
        await loadPatch();
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function loadPatch() {
    try {
      state.patchData = await callBg('patch/read', {
        ...workerBaseParams(),
        scope: state.patchScope,
        profile: state.profile
      });
      renderPatch();
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    }
  }

  async function handleBootstrapMarket() {
    if (state.busy) return;
    const market = state.pluginData && state.pluginData.market;
    const hasPnpm = Boolean(state.env && state.env.pnpm && state.env.pnpm.available);
    if (hasPnpm && market && market.installed && market.disabledInPatch) {
      await handleEnableMarketOnly('setup');
      return;
    }

    state.logLines = [];
    appendLog(t('bootstrapRunning'), 'bootstrap pnpm + dsh-market', 'setup');
    setBusy(true);
    renderSetupCard();
    try {
      const res = await callBg('env/bootstrap-market', {
        ...workerBaseParams(),
        profile: state.profile,
        source: state.prefs.marketSource,
        syncWeb: Boolean(state.prefs.syncWeb)
      }, 480_000);
      setOutputLog(res.command, res.stdout, res.stderr, 'setup');
      if (res.env) state.env = res.env;
      if (res.state) state.pluginData = res.state;
      renderEnv();
      renderSetupCard();
      renderMarket();
      renderPlugins();
      renderCatalog();
      if (res.ok) {
        showToast(t('bootstrapOk'), 'ok');
      } else if (res.errorCode === 'NODE_INSTALL_MANUAL') {
        showToast(t('nodeManualHint'), 'warn');
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'error').trim().slice(0, 180) }), 'err');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
      renderSetupCard();
    }
  }

  async function handleEnableMarketOnly(logTarget) {
    setBusy(true);
    try {
      const res = await callBg('market/enable', {
        ...workerBaseParams(),
        profile: state.profile
      });
      state.pluginData = res.state;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      showToast(t('marketEnableOk'), 'ok');
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
      if (logTarget) appendLog(err.message, '', logTarget);
    } finally {
      setBusy(false);
    }
  }

  async function handleMarketPrimary() {
    if (state.busy) return;
    const market = state.pluginData && state.pluginData.market;
    if (market && market.installed && market.disabledInPatch) {
      await handleEnableMarketOnly('settings');
      return;
    }
    await runMarketInstall(false);
  }

  async function runMarketInstall(isUpdate = false) {
    if (state.busy) return;
    const spec = state.prefs.marketSource === 'github'
      ? 'github:dsh-market/dsh-market'
      : (isUpdate ? 'dshmarket@latest' : 'dshmarket');
    state.logLines = [];
    appendLog(t('busyInstall', { spec }), `dsh plugin --profile ${state.profile} add ${spec}`, 'settings');
    setBusy(true);
    $('btn-market-primary').textContent = t('marketInstalling');
    try {
      const res = await callBg('market/install', {
        ...workerBaseParams(),
        profile: state.profile,
        source: state.prefs.marketSource,
        update: isUpdate,
        syncWeb: Boolean(state.prefs.syncWeb)
      }, 210_000);
      setOutputLog(res.command, res.stdout, res.stderr, 'settings');
      state.pluginData = res.state;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      renderCatalog();
      if (res.ok) {
        showToast(t('marketInstallOk'), 'ok');
      } else if (res.errorCode === 'PNPM_NOT_FOUND') {
        showToast(t('pnpmRequired'), 'err');
        await refreshEnvOnly();
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'exit ' + res.code).trim().slice(0, 180) }), 'err');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
      renderMarket();
    }
  }

  async function handleCatalogInstall(pkgName) {
    if (state.busy) return;
    const hasPnpm = Boolean(state.env && state.env.pnpm && state.env.pnpm.available);
    if (!hasPnpm) {
      showToast(t('pnpmRequired'), 'warn');
      return;
    }
    state.installingPkg = pkgName;
    state.logLines = [];
    setBusy(true);
    try {
      const res = await callBg('plugin/add', {
        ...workerBaseParams(),
        profile: state.profile,
        spec: pkgName,
        syncWeb: Boolean(state.prefs.syncWeb)
      }, 210_000);
      setOutputLog(res.command, res.stdout, res.stderr, 'plugins');
      state.pluginData = res.state;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      if (res.ok) {
        showToast(t('addOk', { spec: pkgName }), 'ok');
      } else if (res.errorCode === 'PNPM_NOT_FOUND') {
        showToast(t('pnpmRequired'), 'err');
        await refreshEnvOnly();
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'exit ' + res.code).trim().slice(0, 180) }), 'err');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      state.installingPkg = null;
      setBusy(false);
      renderCatalog();
    }
  }

  async function handleAddPlugin(e) {
    e.preventDefault();
    if (state.busy) return;
    const spec = $('add-spec').value.trim();
    if (!spec) return;
    state.logLines = [];
    appendLog(t('busyInstall', { spec }), `dsh plugin --profile ${state.profile} add ${spec}`, 'plugins');
    setBusy(true);
    $('btn-add-submit').textContent = t('addingBtn');
    try {
      const res = await callBg('plugin/add', {
        ...workerBaseParams(),
        profile: state.profile,
        spec,
        syncWeb: Boolean(state.prefs.syncWeb)
      }, 210_000);
      setOutputLog(res.command, res.stdout, res.stderr, 'plugins');
      state.pluginData = res.state;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      renderCatalog();
      if (res.ok) {
        $('add-spec').value = '';
        showToast(t('addOk', { spec }), 'ok');
      } else if (res.errorCode === 'PNPM_NOT_FOUND') {
        showToast(t('pnpmRequired'), 'err');
        await refreshEnvOnly();
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'exit ' + res.code).trim().slice(0, 180) }), 'err');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
      $('btn-add-submit').textContent = t('addBtn');
    }
  }

  async function handleRemovePlugin(name, logTarget) {
    if (state.busy) return;
    const target = logTarget || 'settings';
    state.removingPkg = name;
    state.logLines = [];
    appendLog(t('busyRemove', { name }), `dsh plugin --profile ${state.profile} remove ${name}`, target);
    setBusy(true);
    renderPlugins();
    try {
      const res = await callBg('plugin/remove', {
        ...workerBaseParams(),
        profile: state.profile,
        name,
        syncWeb: Boolean(state.prefs.syncWeb)
      }, 150_000);
      setOutputLog(res.command, res.stdout, res.stderr, target);
      state.confirmRemoveMarket = false;
      state.pendingRemovePlugin = null;
      state.pluginData = res.state;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      renderCatalog();
      if (res.ok) {
        showToast(t('removeOk', { name }), 'ok');
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'exit ' + res.code).trim().slice(0, 180) }), 'err');
        const els = getLogElements(target);
        if (els && els.box) els.box.scrollIntoView({ block: 'nearest' });
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
      appendLog(err.message, '', target);
      const els = getLogElements(target);
      if (els && els.box) els.box.scrollIntoView({ block: 'nearest' });
    } finally {
      state.removingPkg = null;
      setBusy(false);
      renderPlugins();
    }
  }

  async function handleTogglePatchEntry(scope, entryId, disabled) {
    if (state.busy) return;
    setBusy(true);
    try {
      const res = await callBg('patch/toggle', {
        ...workerBaseParams(),
        scope,
        profile: state.profile,
        id: entryId,
        disabled
      });
      if (state.patchScope === scope) {
        state.patchData = { ...state.patchData, content: res.content, entries: res.entries, exists: true };
        renderPatch();
      }
      const pluginData = await callBg('plugins/list', {
        ...workerBaseParams(),
        profile: state.profile
      });
      state.pluginData = pluginData;
      renderSetupCard();
      renderMarket();
      renderPlugins();
      showToast(res.backupPath ? t('savedWithBackup') : t('savedOk'), 'ok');
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePatch() {
    if (state.busy) return;
    setBusy(true);
    try {
      const content = $('patch-editor').value;
      const res = await callBg('patch/save', {
        ...workerBaseParams(),
        scope: state.patchScope,
        profile: state.profile,
        content
      });
      state.patchData = {
        ...state.patchData,
        exists: true,
        content,
        entries: res.entries
      };
      renderPatch();
      showToast(res.backupPath ? t('savedWithBackup') : t('savedOk'), 'ok');
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function refreshEnvOnly() {
    try {
      const env = await callBg('env/inspect', workerBaseParams());
      state.env = env;
      renderEnv();
      renderSetupCard();
    } catch {
      // ignore
    }
  }

  async function handleInstallNode() {
    if (state.busy) return;
    state.logLines = [];
    appendLog(t('nodeInstalling'), 'install node', 'settings');
    setBusy(true);
    $('btn-install-node').textContent = t('nodeInstalling');
    try {
      const res = await callBg('env/install-node', workerBaseParams(), 480_000);
      setOutputLog(res.command, res.stdout, res.stderr, 'settings');
      if (res.env) {
        state.env = res.env;
        renderEnv();
        renderSetupCard();
      }
      if (res.ok) {
        showToast(res.tool === 'nodejs.org' && res.installDirLabel
          ? t('nodeInstallOkDirect', { dir: res.installDirLabel })
          : t('nodeInstallOk'), 'ok');
      } else if (res.errorCode === 'NODE_INSTALL_MANUAL') {
        showToast(t('nodeManualHint'), 'warn');
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'exit ' + res.code).trim().slice(0, 180) }), 'err');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
      $('btn-install-node').textContent = t('nodeInstallBtn');
    }
  }

  async function handleInstallPnpm() {
    if (state.busy) return;
    state.logLines = [];
    appendLog(t('pnpmInstalling'), 'npm install -g pnpm', 'settings');
    setBusy(true);
    $('btn-install-pnpm').textContent = t('pnpmInstalling');
    try {
      const res = await callBg('env/install-pnpm', workerBaseParams(), 210_000);
      setOutputLog(res.command, res.stdout, res.stderr, 'settings');
      if (res.env) {
        state.env = res.env;
        renderEnv();
        renderSetupCard();
      }
      if (res.ok) {
        showToast(t('pnpmInstallOk'), 'ok');
      } else {
        showToast(t('actionFailed', { msg: (res.stderr || res.stdout || 'exit ' + res.code).trim().slice(0, 180) }), 'err');
      }
    } catch (err) {
      showToast(t('actionFailed', { msg: err.message }), 'err');
    } finally {
      setBusy(false);
      $('btn-install-pnpm').textContent = t('pnpmInstallBtn');
    }
  }

  function switchTab(tab) {
    state.tab = tab;
    for (const name of ['market', 'plugins', 'settings']) {
      const active = name === tab;
      $('tab-' + name).classList.toggle('is-active', active);
      $('tab-' + name).setAttribute('aria-selected', active ? 'true' : 'false');
      $('panel-' + name).classList.toggle('is-hidden', !active);
    }
    if (tab === 'settings') {
      loadPatch();
    }
  }

  function bindEvents() {
    $('tab-market').addEventListener('click', () => switchTab('market'));
    $('tab-plugins').addEventListener('click', () => switchTab('plugins'));
    $('tab-settings').addEventListener('click', () => switchTab('settings'));
    $('btn-refresh').addEventListener('click', refreshAll);
    $('btn-open-web').addEventListener('click', handleOpenWebUi);
    $('btn-web-open-settings').addEventListener('click', handleOpenWebUi);
    $('btn-web-stop').addEventListener('click', handleStopWebUi);
    $('btn-web-copy-url').addEventListener('click', copyWebUrl);
    $('btn-web-copy-settings').addEventListener('click', copyWebUrl);
    $('btn-web-fallback-close').addEventListener('click', hideWebFallback);
    $('btn-web-log-clear').addEventListener('click', () => {
      $('web-log-box').classList.add('is-hidden');
    });

    $('btn-bootstrap-market').addEventListener('click', handleBootstrapMarket);
    $('btn-install-node').addEventListener('click', handleInstallNode);
    $('btn-install-pnpm').addEventListener('click', handleInstallPnpm);

    $('catalog-search').addEventListener('input', (e) => {
      state.catalog.query = e.target.value;
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(() => queryCatalog(true, false), 180);
    });
    $('catalog-category').addEventListener('change', (e) => {
      state.catalog.category = e.target.value;
      queryCatalog(true, false);
    });
    $('catalog-sort').addEventListener('change', (e) => {
      state.catalog.sort = e.target.value;
      queryCatalog(true, false);
    });
    $('btn-catalog-refresh').addEventListener('click', () => queryCatalog(true, true));
    $('btn-catalog-more').addEventListener('click', () => queryCatalog(false, false));

    $('btn-market-primary').addEventListener('click', handleMarketPrimary);
    $('btn-market-update').addEventListener('click', () => runMarketInstall(true));
    $('btn-market-remove').addEventListener('click', () => {
      state.confirmRemoveMarket = true;
      renderMarket();
    });
    $('btn-market-confirm-yes').addEventListener('click', () => {
      const market = state.pluginData && state.pluginData.market;
      handleRemovePlugin((market && market.packageName) || 'dshmarket', 'settings');
    });
    $('btn-market-confirm-no').addEventListener('click', () => {
      state.confirmRemoveMarket = false;
      renderMarket();
    });

    $('btn-setup-log-clear').addEventListener('click', () => {
      state.logLines = [];
      $('setup-log-box').classList.add('is-hidden');
    });
    $('btn-plugin-log-clear').addEventListener('click', () => {
      state.logLines = [];
      $('plugin-log-box').classList.add('is-hidden');
    });
    $('btn-log-clear').addEventListener('click', () => {
      state.logLines = [];
      $('log-box').classList.add('is-hidden');
    });

    $('add-form').addEventListener('submit', handleAddPlugin);

    $('scope-global').addEventListener('click', () => {
      state.patchScope = 'global';
      loadPatch();
    });
    $('scope-profile').addEventListener('click', () => {
      state.patchScope = 'profile';
      loadPatch();
    });
    $('btn-patch-save').addEventListener('click', handleSavePatch);

    $('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawPort = Number($('set-web-port').value);
      const validPort = (Number.isInteger(rawPort) && rawPort >= 1024 && rawPort <= 65535) ? rawPort : 3080;
      state.prefs = {
        dshPath: $('set-dsh-path').value.trim(),
        dshHome: $('set-dsh-home').value.trim(),
        defaultProfile: $('set-default-profile').value.trim() || 'acp',
        marketSource: $('set-market-source').value === 'github' ? 'github' : 'npm',
        webPort: validPort,
        syncWeb: $('set-sync-web').checked,
        syncWebDefaulted: true
      };
      state.profile = state.prefs.defaultProfile;
      renderProfileBadge();
      renderWebStatus();
      await savePrefs();
      showToast(t('settingsSaved'), 'ok');
      await refreshAll();
    });

    $('btn-settings-reset').addEventListener('click', async () => {
      state.prefs = { dshPath: '', dshHome: '', defaultProfile: 'acp', marketSource: 'npm', webPort: 3080, syncWeb: true, syncWebDefaulted: true };
      state.profile = 'acp';
      renderProfileBadge();
      renderWebStatus();
      syncSettingsForm();
      await savePrefs();
      showToast(t('settingsSaved'), 'ok');
      await refreshAll();
    });
  }

  async function init() {
    bindEvents();
    await loadHostContext();
    await loadPrefs();
    await Promise.all([refreshAll(), queryCatalog(true, false)]);
  }

  init();
})();
