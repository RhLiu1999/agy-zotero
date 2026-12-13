import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const I18N = {
  zh: {
    title: 'Zotero 插件设置',
    subtitle: '零依赖 agy-node 驱动 · 本地 API / 只读 SQLite 快照 / Web API v3',
    statusTitle: '运行状态与文献库概览',
    testBtn: '测试连接',
    testing: '检测中...',
    modeRO: '只读模式 (Read-Only)',
    modeRW: '读写模式 (Read-Write)',
    backendLocal: 'Local API',
    backendSqlite: 'SQLite 快照',
    backendWeb: 'Web API',
    dataDirLabel: '检测到的 Zotero 数据目录',
    statItems: '文献条目',
    statCols: '分类合集',
    statTags: '标签数量',
    statNotes: '笔记数量',
    statAnns: 'PDF 批注',
    accessTitle: '访问模式与写权限控制',
    accessDesc: '默认开启只读模式。切换到读写模式后，Zotero 10+ 可通过本地授权直接纯本地写入，或回退到官方 Zotero Web API v3，绝不直接修改 zotero.sqlite。',
    rwWarning: '读写模式已启用：若你使用 Zotero 10+，点击下方「申请本地 Zotero 10 写授权」即可纯本地写入（无需云端 Key）；若使用 Zotero 7–9 或云端写入，请在下方配置 Web API Key。删除操作默认保持关闭。',
    writeBackend: '写入后端偏好',
    optWriteAuto: '自动（已授权 Zotero 10+ 本地写时优先本地，否则回退 Web API v3）',
    optWriteLocal: '仅 Zotero 10+ 本地 API',
    optWriteWeb: '仅 Zotero Web API v3',
    localAuthTitle: 'Zotero 10+ 本地写授权',
    localAuthAuthorized: '已授权（始终允许）',
    localAuthSingleUse: '已授权（仅单次有效）',
    localAuthUnauthorized: '未授权',
    localAuthSupported: '已检测到 Zotero {ver}，支持纯本地写入（弹窗中请选择「始终允许 / Always Allow」）',
    localAuthUnsupported: '需 Zotero 10+ 且正在运行（当前: {ver}）',
    localAuthBtn: '申请本地 Zotero 10 写授权',
    localAuthBusy: '请在 Zotero 桌面弹窗中选择「始终允许」...',
    localAuthRevoke: '清除本地授权',
    toastLocalAuthed: 'Zotero 10 本地写授权成功！（始终允许）',
    toastLocalSingleUse: '已获取单次本地写密钥（用完即失效；建议下次选择「始终允许」）',
    toastLocalCleared: '点击保存后将清除本地写授权密钥',
    permCreate: '允许新建与导入条目 (zotero_create_item / zotero_import_by_identifier)',
    permCreateSub: '手动添加文献或通过 DOI / arXiv / PMID / ISBN 一键导入',
    permEdit: '允许编辑元数据 (zotero_update_item)',
    permEditSub: '更新标题、DOI、年份、摘要、作者等字段',
    permNotes: '允许添加笔记 (zotero_add_note)',
    permNotesSub: '为指定文献或根库创建独立/子级笔记',
    permTags: '允许管理标签与合集',
    permTagsSub: '增删条目标签、加入/移出合集、新建合集',
    permDelete: '允许移入回收站 (zotero_trash_item)',
    permDeleteSub: '软删除条目到 Zotero 回收站（高风险，默认关闭）',
    sourceTitle: '读取数据源配置',
    sourceDesc: '控制检索、阅读笔记与全文时的优先级与缓存行为。',
    readBackend: '首选读取后端',
    optAuto: '自动（Zotero 运行时优先 Local API，否则回退只读 SQLite 快照）',
    optLocal: '仅 Zotero 7+ Local API',
    optSqlite: '仅本地只读 SQLite 快照',
    optWeb: '仅 Zotero Web API v3',
    localApiUrl: 'Local API 地址',
    dataDirInput: 'Zotero 数据目录（留空则自动检测）',
    dataDirHint: '自动检测路径：',
    snapshotTtl: 'SQLite 快照缓存时间（秒，3–300）',
    webApiTitle: 'Zotero Web API v3（读写模式 / 云端模式）',
    webApiDesc: '在此安全保存你的 Zotero API Key，模型永远无法直接读取密钥明文。',
    webApiKey: 'Zotero Web API Key',
    keyConfiguredPlaceholder: '已配置密钥 ({masked})，留空保持不变',
    keyEmptyPlaceholder: '输入 Zotero API Key',
    showKey: '显示',
    hideKey: '隐藏',
    clearKey: '清除',
    openKeyPage: '前往 Zotero 创建/查看 API Key',
    keyPageCopy: '创建地址: https://www.zotero.org/settings/keys/new',
    userId: 'User ID',
    verifyAutoFill: '验证并自动获取 ID',
    libraryType: '目标文献库类型',
    libUser: '个人文献库 (user)',
    libGroup: '群组文献库 (group)',
    groupId: 'Group ID',
    searchTitle: '检索、全文与引用格式',
    searchDesc: '控制返回条目数量、全文截断长度以及默认引用格式。',
    defaultLimit: '默认检索返回条数 (5–100)',
    maxChars: '单次全文读取最大字符数 (2000–100000)',
    citationFmt: '默认引用导出格式',
    includeAbstract: '检索结果默认附带摘要片段',
    includeLinks: '输出包含 zotero://select/... 可点击跳转链接',
    unsaved: '有未保存的更改',
    savedClean: '设置已同步',
    resetBtn: '恢复默认',
    saveBtn: '保存设置',
    saving: '保存中...',
    toastSaved: '设置已保存并立即生效',
    toastReset: '已恢复默认设置',
    toastClearedKey: '点击保存后将清除已存储的 API Key',
    diagOk: '可用',
    diagFail: '不可用',
    diagNotConfigured: '未配置',
    diagMissingKey: '未配置 API Key',
    loading: '正在加载 Zotero 设置...',
    retryBtn: '重试',
    notDetected: '未检测到',
    errNoPayload: 'zotero_app_get_settings 未返回有效设置数据。',
    errSaveFailed: '保存设置失败',
    errUnexpectedSave: '保存设置时返回了意外响应。',
    errLocalAuthFailed: 'Zotero 10 本地写授权失败',
    errInitPrefix: '初始化 Zotero 设置界面失败：',
    checkUpdateBtn: '检查更新',
    checkingUpdate: '检查中...',
    updateUpToDate: '当前已是最新版本 (v{ver})',
    updateAhead: '当前开发版本领先于远程发布 (v{ver} > v{latest})',
    updateAvailable: '发现新版本 v{latest}（当前 v{current}）',
    updateNotPublished: 'GitHub 仓库尚未发布正式 Release（当前开发版本 v{ver}）',
    updateError: '检查更新失败：{err}',
    updateOpenRelease: '前往 GitHub 查看 / 下载',
    updateOpenRepo: '打开 GitHub 仓库',
    updateHintText: '在仓库目录运行 git pull 后执行安装脚本（Windows: .\\install.ps1；macOS/Linux: bash ./install.sh）即可更新。',
  },
  en: {
    title: 'Zotero Plugin Settings',
    subtitle: 'Zero-dependency agy-node · Local API / Read-only SQLite Snapshot / Web API v3',
    statusTitle: 'Live Status & Library Overview',
    testBtn: 'Test Connection',
    testing: 'Testing...',
    modeRO: 'Read-Only',
    modeRW: 'Read-Write',
    backendLocal: 'Local API',
    backendSqlite: 'SQLite Snapshot',
    backendWeb: 'Web API',
    dataDirLabel: 'Detected Zotero Data Directory',
    statItems: 'Items',
    statCols: 'Collections',
    statTags: 'Tags',
    statNotes: 'Notes',
    statAnns: 'Annotations',
    accessTitle: 'Access Mode & Safety Permissions',
    accessDesc: 'Read-only by default. When Read-Write is enabled, Zotero 10+ supports direct offline local writes via desktop authorization, or cloud writes via Web API v3—never mutating zotero.sqlite directly.',
    rwWarning: 'Read-Write mode active: on Zotero 10+, click "Authorize Local Zotero 10" below for offline local writes (no cloud key needed), or configure a Web API Key for Zotero 7–9 / cloud writes.',
    writeBackend: 'Preferred Write Backend',
    optWriteAuto: 'Auto (Zotero 10+ Local API when authorized, else Web API v3)',
    optWriteLocal: 'Zotero 10+ Local API only',
    optWriteWeb: 'Zotero Web API v3 only',
    localAuthTitle: 'Zotero 10+ Local Write Authorization',
    localAuthAuthorized: 'Authorized (Always Allow)',
    localAuthSingleUse: 'Authorized (Single-Use)',
    localAuthUnauthorized: 'Not Authorized',
    localAuthSupported: 'Zotero {ver} detected — local writes supported (choose "Always Allow" in Zotero popup)',
    localAuthUnsupported: 'Requires running Zotero 10+ (detected: {ver})',
    localAuthBtn: 'Authorize Local Zotero 10',
    localAuthBusy: 'Choose "Always Allow" in Zotero popup...',
    localAuthRevoke: 'Revoke Local Key',
    toastLocalAuthed: 'Local Zotero 10 write access authorized (Always Allow)!',
    toastLocalSingleUse: 'Obtained single-use key (consumes after 1 write; choose "Always Allow" next time)',
    toastLocalCleared: 'Local write key will be cleared when you click Save',
    permCreate: 'Allow Creating & Importing Items (zotero_create_item / zotero_import_by_identifier)',
    permCreateSub: 'Add items manually or import by DOI / arXiv / PMID / ISBN.',
    permEdit: 'Allow Editing Metadata (zotero_update_item)',
    permEditSub: 'Update title, DOI, date, abstract, or creators',
    permNotes: 'Allow Adding Notes (zotero_add_note)',
    permNotesSub: 'Create child or standalone notes',
    permTags: 'Allow Managing Tags & Collections',
    permTagsSub: 'Add/remove tags, organize collections, create folders',
    permDelete: 'Allow Moving to Trash (zotero_trash_item)',
    permDeleteSub: 'Soft-delete items to Zotero Trash (high risk, off by default)',
    sourceTitle: 'Read Data Source',
    sourceDesc: 'Configure backend priority and read-only SQLite snapshot caching.',
    readBackend: 'Preferred Read Backend',
    optAuto: 'Auto (Local API when Zotero is open, else Read-Only SQLite Snapshot)',
    optLocal: 'Zotero 7+ Local API only',
    optSqlite: 'Read-Only SQLite Snapshot only',
    optWeb: 'Zotero Web API v3 only',
    localApiUrl: 'Local API URL',
    dataDirInput: 'Zotero Data Directory (blank = auto-detect)',
    dataDirHint: 'Auto-detected path: ',
    snapshotTtl: 'SQLite Snapshot Cache TTL (seconds, 3–300)',
    webApiTitle: 'Zotero Web API v3 (Read-Write / Cloud Fallback)',
    webApiDesc: 'Stored locally in plugin data. The API key is redacted from all model-visible tool outputs.',
    webApiKey: 'Zotero Web API Key',
    keyConfiguredPlaceholder: 'Configured ({masked}), leave blank to keep',
    keyEmptyPlaceholder: 'Enter Zotero API Key',
    showKey: 'Show',
    hideKey: 'Hide',
    clearKey: 'Clear',
    openKeyPage: 'Create / Manage API Key on zotero.org',
    keyPageCopy: 'Key URL: https://www.zotero.org/settings/keys/new',
    userId: 'User ID',
    verifyAutoFill: 'Verify & Auto-Detect ID',
    libraryType: 'Target Library Type',
    libUser: 'Personal Library (user)',
    libGroup: 'Group Library (group)',
    groupId: 'Group ID',
    searchTitle: 'Search, Full-Text & Citations',
    searchDesc: 'Tune query defaults, full-text truncation, and citation export formats.',
    defaultLimit: 'Default Search Limit (5–100)',
    maxChars: 'Max Full-Text Characters (2000–100000)',
    citationFmt: 'Default Citation Format',
    includeAbstract: 'Include abstract snippets in search results',
    includeLinks: 'Include clickable zotero://select/... links',
    unsaved: 'Unsaved changes',
    savedClean: 'Up to date',
    resetBtn: 'Reset Defaults',
    saveBtn: 'Save Settings',
    saving: 'Saving...',
    toastSaved: 'Settings saved and active immediately',
    toastReset: 'Settings reset to defaults',
    toastClearedKey: 'API key will be cleared when you click Save',
    diagOk: 'Available',
    diagFail: 'Unavailable',
    diagNotConfigured: 'Not configured',
    diagMissingKey: 'Missing API Key',
    loading: 'Loading Zotero Settings...',
    retryBtn: 'Retry',
    notDetected: 'Not detected',
    errNoPayload: 'No settings payload returned by zotero_app_get_settings.',
    errSaveFailed: 'Save failed',
    errUnexpectedSave: 'Unexpected response while saving settings.',
    errLocalAuthFailed: 'Local authorization failed',
    errInitPrefix: 'Failed to initialize Zotero Settings UI: ',
    checkUpdateBtn: 'Check Updates',
    checkingUpdate: 'Checking...',
    updateUpToDate: 'You are on the latest version (v{ver})',
    updateAhead: 'Current dev version is ahead of remote release (v{ver} > v{latest})',
    updateAvailable: 'Update available: v{latest} (current v{current})',
    updateNotPublished: 'No formal GitHub release published yet (current dev version v{ver})',
    updateError: 'Update check failed: {err}',
    updateOpenRelease: 'View / Download on GitHub',
    updateOpenRepo: 'Open GitHub Repository',
    updateHintText: 'Run git pull in your repo folder and execute .\\install.ps1 (Windows) or bash ./install.sh (macOS/Linux) to update.',
  },
};

const app = new App({ name: 'Zotero Settings', version: '1.0.0' }, {});

let state = {
  lang: 'en',
  pluginVersion: '1.0.0',
  repoUrl: 'https://github.com/RhLiu1999/agy-zotero',
  loading: true,
  initError: null,
  saving: false,
  testing: false,
  checkingUpdate: false,
  updateInfo: null,
  authorizingLocal: false,
  dirty: false,
  showKey: false,
  pendingKeyInput: '',
  clearWebApiKey: false,
  hasWebApiKey: false,
  webApiKeyMasked: '',
  clearLocalApiKey: false,
  hasLocalApiKey: false,
  localApiKeyMasked: '',
  localApiKeyRemember: false,
  detectedDataDir: '',
  status: null,
  diagnostics: null,
  toast: null,
  form: null,
};

function resolveLang(uiLanguage, hostLocale) {
  if (uiLanguage === 'zh' || uiLanguage === 'en') return uiLanguage;
  return String(hostLocale || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function applyHostContext(ctx) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (!state.form || state.form.uiLanguage === 'auto') {
    state.lang = resolveLang('auto', ctx.locale);
  }
}

function escapeHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractPayload(res) {
  if (res?.structuredContent && typeof res.structuredContent === 'object') {
    return res.structuredContent;
  }
  const text = res?.content?.[0]?.text;
  if (typeof text === 'string' && text.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

function hydrateFromServerPayload(payload) {
  if (!payload || !payload.settings) return;
  const s = payload.settings;
  if (payload.pluginVersion) state.pluginVersion = payload.pluginVersion;
  if (payload.repoUrl) state.repoUrl = payload.repoUrl;
  state.form = {
    accessMode: s.accessMode || 'read_only',
    permissions: {
      allowCreateItems: s.permissions?.allowCreateItems ?? true,
      allowEditMetadata: s.permissions?.allowEditMetadata ?? true,
      allowManageNotes: s.permissions?.allowManageNotes ?? true,
      allowManageTagsAndCollections: s.permissions?.allowManageTagsAndCollections ?? true,
      allowDeleteItems: s.permissions?.allowDeleteItems ?? false,
    },
    readBackend: s.readBackend || 'auto',
    writeBackend: s.writeBackend || 'auto',
    localApiUrl: s.localApiUrl || 'http://127.0.0.1:23119/api/users/0',
    zoteroDataDir: s.zoteroDataDir || '',
    sqliteSnapshotTtlSeconds: s.sqliteSnapshotTtlSeconds ?? 15,
    webApiUserId: s.webApiUserId || '',
    libraryType: s.libraryType || 'user',
    groupId: s.groupId || '',
    defaultSearchLimit: s.defaultSearchLimit ?? 20,
    maxFulltextChars: s.maxFulltextChars ?? 12000,
    includeAbstractInSearch: Boolean(s.includeAbstractInSearch),
    includeZoteroLinks: s.includeZoteroLinks ?? true,
    defaultCitationFormat: s.defaultCitationFormat || 'bibtex',
    uiLanguage: s.uiLanguage || 'auto',
  };
  state.hasWebApiKey = Boolean(payload.hasWebApiKey ?? s.hasWebApiKey);
  if (payload.webApiKeyMasked !== undefined) {
    state.webApiKeyMasked = payload.webApiKeyMasked || '';
  }
  state.hasLocalApiKey = Boolean(payload.hasLocalApiKey ?? s.hasLocalApiKey);
  if (payload.localApiKeyMasked !== undefined) {
    state.localApiKeyMasked = payload.localApiKeyMasked || '';
  }
  state.localApiKeyRemember = Boolean(payload.localApiKeyRemember ?? s.localApiKeyRemember);
  if (payload.detectedDataDir !== undefined) {
    state.detectedDataDir = payload.detectedDataDir || '';
  }
  state.status = payload.status || null;
  state.pendingKeyInput = '';
  state.clearWebApiKey = false;
  state.clearLocalApiKey = false;
  state.dirty = false;
  state.initError = null;
  state.loading = false;
  const hostLocale = app.getHostContext()?.locale;
  state.lang = resolveLang(state.form.uiLanguage, hostLocale);
}

function showToast(kind, message) {
  state.toast = { kind, message };
  render();
  setTimeout(() => {
    if (state.toast?.message === message) {
      state.toast = null;
      render();
    }
  }, 4000);
}

async function loadSettings() {
  if (!state.form) {
    state.loading = true;
    state.initError = null;
    render();
  }
  try {
    const res = await app.callServerTool({ name: 'zotero_app_get_settings', arguments: {} });
    const payload = extractPayload(res);
    if (payload?.settings) {
      hydrateFromServerPayload(payload);
    } else if (!state.form) {
      state.initError = res?.content?.[0]?.text || (I18N[state.lang] || I18N.en).errNoPayload;
    }
  } catch (err) {
    const msg = String(err?.message || err);
    if (!state.form) {
      state.initError = msg;
    } else {
      showToast('danger', msg);
    }
  } finally {
    state.loading = false;
    render();
  }
}

async function saveSettings() {
  if (!state.form || state.saving) return;
  state.saving = true;
  render();
  try {
    const args = { ...state.form };
    if (state.pendingKeyInput.trim()) {
      args.webApiKey = state.pendingKeyInput.trim();
    } else if (state.clearWebApiKey) {
      args.clearWebApiKey = true;
    }
    if (state.clearLocalApiKey) {
      args.clearLocalApiKey = true;
    }
    const res = await app.callServerTool({ name: 'zotero_app_save_settings', arguments: args });
    const payload = extractPayload(res);
    if (res?.isError) {
      showToast('danger', res.content?.[0]?.text || I18N[state.lang].errSaveFailed);
    } else if (payload?.settings) {
      hydrateFromServerPayload(payload);
      showToast('success', I18N[state.lang].toastSaved);
    } else {
      showToast('danger', I18N[state.lang].errUnexpectedSave);
    }
  } catch (err) {
    showToast('danger', String(err?.message || err));
  } finally {
    state.saving = false;
    render();
  }
}

async function resetSettings() {
  if (state.saving) return;
  state.saving = true;
  render();
  try {
    const res = await app.callServerTool({ name: 'zotero_app_reset_settings', arguments: {} });
    const payload = extractPayload(res);
    if (payload?.settings) {
      hydrateFromServerPayload(payload);
      showToast('success', I18N[state.lang].toastReset);
    }
  } catch (err) {
    showToast('danger', String(err?.message || err));
  } finally {
    state.saving = false;
    render();
  }
}

async function authorizeLocal() {
  if (!state.form || state.authorizingLocal) return;
  state.authorizingLocal = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'zotero_app_authorize_local',
      arguments: { customUrl: state.form.localApiUrl },
    });
    const payload = extractPayload(res);
    if (res?.isError) {
      showToast('danger', res.content?.[0]?.text || I18N[state.lang].errLocalAuthFailed);
    } else if (payload?.settings) {
      hydrateFromServerPayload(payload);
      const remembered = payload.localAuthResult?.remember ?? payload.localApiKeyRemember;
      showToast(
        remembered ? 'success' : 'warning',
        remembered ? I18N[state.lang].toastLocalAuthed : I18N[state.lang].toastLocalSingleUse,
      );
    }
  } catch (err) {
    showToast('danger', String(err?.message || err));
  } finally {
    state.authorizingLocal = false;
    render();
  }
}

async function testConnection() {
  if (!state.form || state.testing) return;
  state.testing = true;
  render();
  try {
    const args = {
      localApiUrl: state.form.localApiUrl,
      zoteroDataDir: state.form.zoteroDataDir,
    };
    if (state.pendingKeyInput.trim()) {
      args.webApiKey = state.pendingKeyInput.trim();
    }
    const res = await app.callServerTool({ name: 'zotero_app_test_connection', arguments: args });
    const sc = extractPayload(res);
    if (sc) {
      state.diagnostics = sc;
      if (sc.webApi?.valid && sc.webApi.userID && !state.form.webApiUserId) {
        state.form.webApiUserId = String(sc.webApi.userID);
        state.dirty = true;
      }
      if (sc.status) {
        state.status = sc.status;
      }
    }
  } catch (err) {
    showToast('danger', String(err?.message || err));
  } finally {
    state.testing = false;
    render();
  }
}

async function checkUpdate() {
  if (state.checkingUpdate) return;
  state.checkingUpdate = true;
  render();
  try {
    const res = await app.callServerTool({ name: 'zotero_app_check_update', arguments: { force: true } });
    const sc = extractPayload(res);
    if (sc) {
      state.updateInfo = sc;
    } else {
      state.updateInfo = {
        ok: false,
        status: 'error',
        error: res?.content?.[0]?.text || 'Empty response',
      };
    }
  } catch (err) {
    state.updateInfo = {
      ok: false,
      status: 'error',
      error: String(err?.message || err),
    };
  } finally {
    state.checkingUpdate = false;
    render();
  }
}

function renderUpdateBanner(t, canOpenLinks) {
  const u = state.updateInfo;
  if (!u) return '';
  let cls = 'alert-info';
  let text = '';
  const targetUrl = u.release_url || u.repo_url || state.repoUrl;
  const ver = u.current_version || state.pluginVersion;

  if (u.status === 'update_available') {
    cls = 'alert-warning';
    text = t.updateAvailable
      .replace('{latest}', u.latest_version || '?')
      .replace('{current}', ver);
  } else if (u.status === 'up_to_date') {
    cls = 'alert-success';
    text = t.updateUpToDate.replace('{ver}', ver);
  } else if (u.status === 'ahead_of_remote') {
    cls = 'alert-info';
    text = t.updateAhead
      .replace('{ver}', ver)
      .replace('{latest}', u.latest_version || '?');
  } else if (u.status === 'not_published') {
    cls = 'alert-info';
    text = t.updateNotPublished.replace('{ver}', ver);
  } else {
    cls = 'alert-danger';
    text = t.updateError.replace('{err}', u.error || t.diagFail);
  }

  const linkLabel = u.status === 'update_available' ? t.updateOpenRelease : t.updateOpenRepo;
  const linkEl = canOpenLinks
    ? `<button type="button" class="btn-link" id="btn-open-update-url" data-url="${escapeHtml(targetUrl)}">${escapeHtml(linkLabel)}</button>`
    : `<span class="mono">${escapeHtml(targetUrl)}</span>`;

  return `
    <div class="alert ${cls}" style="display:flex;flex-direction:column;gap:4px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span>${escapeHtml(text)}</span>
        ${linkEl}
      </div>
      ${u.status === 'update_available' ? `<div style="font-size:11.5px;opacity:0.9;">${escapeHtml(t.updateHintText)}</div>` : ''}
      ${u.status === 'update_available' && u.release_notes ? `<div style="font-size:11.5px;white-space:pre-wrap;opacity:0.9;">${escapeHtml(u.release_notes)}</div>` : ''}
    </div>
  `;
}

function render() {
  const root = document.getElementById('root');
  if (!root) return;
  const t = I18N[state.lang] || I18N.en;
  document.documentElement.lang = state.lang;
  document.title = t.title;

  if (state.initError && !state.form) {
    root.innerHTML = `
      <div class="card">
        <div class="alert alert-danger">${escapeHtml(state.initError)}</div>
        <div><button type="button" class="btn btn-primary" id="btn-retry-init">${escapeHtml(t.retryBtn)}</button></div>
      </div>
    `;
    document.getElementById('btn-retry-init')?.addEventListener('click', loadSettings);
    return;
  }

  if (state.loading || !state.form) {
    root.innerHTML = `<div class="card"><div style="padding:18px;text-align:center;color:var(--text-secondary);">${escapeHtml(t.loading)}</div></div>`;
    return;
  }

  const f = state.form;
  const st = state.status || {};
  const counts = st.counts || {};
  const isRW = f.accessMode === 'read_write';
  const isLocalAuthed = Boolean(state.hasLocalApiKey && !state.clearLocalApiKey);
  const backendLabel =
    st.backend === 'local_api' ? t.backendLocal :
    st.backend === 'web_api' ? t.backendWeb : t.backendSqlite;
  const canOpenLinks = Boolean(app.getHostCapabilities()?.openLinks);
  const keyPlaceholder = (state.hasWebApiKey && !state.clearWebApiKey)
    ? t.keyConfiguredPlaceholder.replace('{masked}', state.webApiKeyMasked || '****')
    : t.keyEmptyPlaceholder;

  root.innerHTML = `
    <div class="topbar">
      <div class="brand">
        <div class="brand-icon">Z</div>
        <div>
          <h1 class="brand-title">${escapeHtml(t.title)}</h1>
          <p class="brand-sub">${escapeHtml(t.subtitle)}</p>
        </div>
      </div>
      <div class="lang-toggle">
        <button type="button" class="lang-btn ${state.lang === 'zh' ? 'active' : ''}" data-action="lang" data-val="zh">中文</button>
        <button type="button" class="lang-btn ${state.lang === 'en' ? 'active' : ''}" data-action="lang" data-val="en">EN</button>
      </div>
    </div>

    ${state.toast ? `<div class="alert alert-${escapeHtml(state.toast.kind)}">${escapeHtml(state.toast.message)}</div>` : ''}

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t.statusTitle)}</h2>
          <p class="card-desc">${escapeHtml(t.dataDirLabel)}: <span class="mono">${escapeHtml(st.data_dir || state.detectedDataDir || '-')}</span></p>
        </div>
        <div class="badges">
          <span class="badge badge-neutral">v${escapeHtml(state.pluginVersion)}</span>
          <span class="badge badge-info">${escapeHtml(backendLabel)}</span>
          ${st.zotero_version ? `<span class="badge badge-neutral">Zotero ${escapeHtml(st.zotero_version)}</span>` : ''}
          <span class="badge ${isRW ? 'badge-warning' : 'badge-success'}">${escapeHtml(isRW ? t.modeRW : t.modeRO)}</span>
          ${st.local_api_supports_write ? `<span class="badge ${isLocalAuthed ? (state.localApiKeyRemember ? 'badge-success' : 'badge-warning') : 'badge-neutral'}">${escapeHtml(isLocalAuthed ? (state.localApiKeyRemember ? t.localAuthAuthorized : t.localAuthSingleUse) : t.localAuthUnauthorized)}</span>` : ''}
          <button type="button" class="btn" id="btn-test" ${state.testing ? 'disabled' : ''}>${escapeHtml(state.testing ? t.testing : t.testBtn)}</button>
          <button type="button" class="btn" id="btn-check-update" ${state.checkingUpdate ? 'disabled' : ''}>${escapeHtml(state.checkingUpdate ? t.checkingUpdate : t.checkUpdateBtn)}</button>
        </div>
      </div>

      ${renderUpdateBanner(t, canOpenLinks)}

      <div class="stats-grid">
        <div class="stat-box"><div class="stat-value">${counts.top_level_items ?? '-'}</div><div class="stat-label">${escapeHtml(t.statItems)}</div></div>
        <div class="stat-box"><div class="stat-value">${counts.collections ?? '-'}</div><div class="stat-label">${escapeHtml(t.statCols)}</div></div>
        <div class="stat-box"><div class="stat-value">${counts.tags ?? '-'}</div><div class="stat-label">${escapeHtml(t.statTags)}</div></div>
        <div class="stat-box"><div class="stat-value">${counts.notes ?? '-'}</div><div class="stat-label">${escapeHtml(t.statNotes)}</div></div>
        <div class="stat-box"><div class="stat-value">${counts.annotations ?? '-'}</div><div class="stat-label">${escapeHtml(t.statAnns)}</div></div>
      </div>

      ${state.diagnostics ? `
        <div class="diag-list">
          <div class="diag-item">
            <strong>Local API:</strong>
            <span class="badge ${state.diagnostics.localApi?.available ? 'badge-success' : 'badge-neutral'}">${escapeHtml(state.diagnostics.localApi?.available ? t.diagOk : t.diagFail)}</span>
            ${state.diagnostics.localApi?.version ? `<span class="badge badge-info" style="margin-left:4px;">v${escapeHtml(state.diagnostics.localApi.version)}</span>` : ''}
            ${state.diagnostics.localApi?.supportsWrite ? `<span class="badge ${state.diagnostics.localApi?.authorized ? 'badge-success' : 'badge-warning'}" style="margin-left:4px;">${escapeHtml(state.diagnostics.localApi?.authorized ? t.localAuthAuthorized : t.localAuthUnauthorized)}</span>` : ''}
            <div class="mono" style="margin-top:4px;color:var(--text-secondary);">${escapeHtml(state.diagnostics.localApi?.url || '')}</div>
          </div>
          <div class="diag-item">
            <strong>${escapeHtml(t.backendSqlite)}:</strong>
            <span class="badge ${state.diagnostics.sqlite?.available ? 'badge-success' : 'badge-danger'}">${escapeHtml(state.diagnostics.sqlite?.available ? t.diagOk : t.diagFail)}</span>
            <div class="mono" style="margin-top:4px;color:var(--text-secondary);">${escapeHtml(state.diagnostics.sqlite?.dataDir || '')}</div>
          </div>
          <div class="diag-item">
            <strong>Web API v3:</strong>
            <span class="badge ${state.diagnostics.webApi?.valid ? 'badge-success' : 'badge-neutral'}">${escapeHtml(
              state.diagnostics.webApi?.valid
                ? `${t.diagOk} (${state.diagnostics.webApi.username || state.diagnostics.webApi.userID})`
                : state.diagnostics.webApi?.reasonCode === 'not_configured'
                  ? t.diagNotConfigured
                  : state.diagnostics.webApi?.reasonCode === 'missing_key'
                    ? t.diagMissingKey
                    : state.diagnostics.webApi?.reason || t.diagFail,
            )}</span>
          </div>
        </div>
      ` : ''}
    </div>

    <div class="card">
      <div>
        <h2 class="card-title">${escapeHtml(t.accessTitle)}</h2>
        <p class="card-desc">${escapeHtml(t.accessDesc)}</p>
      </div>
      <div class="segmented">
        <button type="button" class="seg-btn ${!isRW ? 'active-ro' : ''}" data-action="mode" data-val="read_only">${escapeHtml(t.modeRO)}</button>
        <button type="button" class="seg-btn ${isRW ? 'active-rw' : ''}" data-action="mode" data-val="read_write">${escapeHtml(t.modeRW)}</button>
      </div>
      ${isRW ? `
        <div class="alert alert-warning">${escapeHtml(t.rwWarning)}</div>
        <div class="form-grid">
          <div class="field field-full">
            <label for="writeBackend">${escapeHtml(t.writeBackend)}</label>
            <select id="writeBackend" data-field="writeBackend">
              <option value="auto" ${f.writeBackend === 'auto' ? 'selected' : ''}>${escapeHtml(t.optWriteAuto)}</option>
              <option value="local_api" ${f.writeBackend === 'local_api' ? 'selected' : ''}>${escapeHtml(t.optWriteLocal)}</option>
              <option value="web_api" ${f.writeBackend === 'web_api' ? 'selected' : ''}>${escapeHtml(t.optWriteWeb)}</option>
            </select>
          </div>
        </div>
        <div class="diag-item" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <strong>${escapeHtml(t.localAuthTitle)}</strong>
            <span class="badge ${isLocalAuthed ? (state.localApiKeyRemember ? 'badge-success' : 'badge-warning') : 'badge-neutral'}" style="margin-left:6px;">
              ${escapeHtml(isLocalAuthed ? `${state.localApiKeyRemember ? t.localAuthAuthorized : t.localAuthSingleUse}${state.localApiKeyMasked ? ` (${state.localApiKeyMasked})` : ''}` : t.localAuthUnauthorized)}
            </span>
            <div class="field-hint" style="margin-top:3px;">
              ${escapeHtml(
                st.local_api_supports_write
                  ? t.localAuthSupported.replace('{ver}', st.zotero_version || '10+')
                  : t.localAuthUnsupported.replace('{ver}', st.zotero_version || t.notDetected)
              )}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="btn-auth-local" ${state.authorizingLocal || !st.local_api_supports_write || isLocalAuthed ? 'disabled' : ''}>
              ${escapeHtml(state.authorizingLocal ? t.localAuthBusy : t.localAuthBtn)}
            </button>
            <button type="button" class="btn" id="btn-clear-local-key" ${!isLocalAuthed || state.authorizingLocal ? 'disabled' : ''}>${escapeHtml(t.localAuthRevoke)}</button>
          </div>
        </div>
        <div class="perm-list">
          <label class="check-row">
            <input type="checkbox" data-perm="allowCreateItems" ${f.permissions.allowCreateItems ? 'checked' : ''} />
            <span><span class="check-title">${escapeHtml(t.permCreate)}</span><span class="check-sub">${escapeHtml(t.permCreateSub)}</span></span>
          </label>
          <label class="check-row">
            <input type="checkbox" data-perm="allowEditMetadata" ${f.permissions.allowEditMetadata ? 'checked' : ''} />
            <span><span class="check-title">${escapeHtml(t.permEdit)}</span><span class="check-sub">${escapeHtml(t.permEditSub)}</span></span>
          </label>
          <label class="check-row">
            <input type="checkbox" data-perm="allowManageNotes" ${f.permissions.allowManageNotes ? 'checked' : ''} />
            <span><span class="check-title">${escapeHtml(t.permNotes)}</span><span class="check-sub">${escapeHtml(t.permNotesSub)}</span></span>
          </label>
          <label class="check-row">
            <input type="checkbox" data-perm="allowManageTagsAndCollections" ${f.permissions.allowManageTagsAndCollections ? 'checked' : ''} />
            <span><span class="check-title">${escapeHtml(t.permTags)}</span><span class="check-sub">${escapeHtml(t.permTagsSub)}</span></span>
          </label>
          <label class="check-row">
            <input type="checkbox" data-perm="allowDeleteItems" ${f.permissions.allowDeleteItems ? 'checked' : ''} />
            <span><span class="check-title">${escapeHtml(t.permDelete)}</span><span class="check-sub">${escapeHtml(t.permDeleteSub)}</span></span>
          </label>
        </div>
      ` : ''}
    </div>

    <div class="card">
      <div>
        <h2 class="card-title">${escapeHtml(t.sourceTitle)}</h2>
        <p class="card-desc">${escapeHtml(t.sourceDesc)}</p>
      </div>
      <div class="form-grid">
        <div class="field field-full">
          <label for="readBackend">${escapeHtml(t.readBackend)}</label>
          <select id="readBackend" data-field="readBackend">
            <option value="auto" ${f.readBackend === 'auto' ? 'selected' : ''}>${escapeHtml(t.optAuto)}</option>
            <option value="local_api" ${f.readBackend === 'local_api' ? 'selected' : ''}>${escapeHtml(t.optLocal)}</option>
            <option value="sqlite" ${f.readBackend === 'sqlite' ? 'selected' : ''}>${escapeHtml(t.optSqlite)}</option>
            <option value="web_api" ${f.readBackend === 'web_api' ? 'selected' : ''}>${escapeHtml(t.optWeb)}</option>
          </select>
        </div>
        <div class="field">
          <label for="localApiUrl">${escapeHtml(t.localApiUrl)}</label>
          <input id="localApiUrl" type="text" data-field="localApiUrl" value="${escapeHtml(f.localApiUrl)}" />
        </div>
        <div class="field">
          <label for="sqliteSnapshotTtlSeconds">${escapeHtml(t.snapshotTtl)}</label>
          <input id="sqliteSnapshotTtlSeconds" type="number" min="3" max="300" data-field="sqliteSnapshotTtlSeconds" value="${escapeHtml(f.sqliteSnapshotTtlSeconds)}" />
        </div>
        <div class="field field-full">
          <label for="zoteroDataDir">${escapeHtml(t.dataDirInput)}</label>
          <input id="zoteroDataDir" type="text" data-field="zoteroDataDir" value="${escapeHtml(f.zoteroDataDir)}" placeholder="${escapeHtml(state.detectedDataDir || '')}" />
          <span class="field-hint">${escapeHtml(t.dataDirHint)}<span class="mono">${escapeHtml(state.detectedDataDir || '-')}</span></span>
        </div>
      </div>
    </div>

    <div class="card">
      <div>
        <h2 class="card-title">${escapeHtml(t.webApiTitle)}</h2>
        <p class="card-desc">${escapeHtml(t.webApiDesc)}</p>
      </div>
      <div class="form-grid">
        <div class="field field-full">
          <label for="webApiKey">${escapeHtml(t.webApiKey)}</label>
          <div class="input-group">
            <input id="webApiKey" type="${state.showKey ? 'text' : 'password'}" value="${escapeHtml(state.pendingKeyInput)}" placeholder="${escapeHtml(keyPlaceholder)}" />
            <button type="button" class="btn" id="btn-toggle-key">${escapeHtml(state.showKey ? t.hideKey : t.showKey)}</button>
            ${state.hasWebApiKey && !state.clearWebApiKey ? `<button type="button" class="btn" id="btn-clear-key">${escapeHtml(t.clearKey)}</button>` : ''}
          </div>
          <span class="field-hint">
            ${canOpenLinks
              ? `<button type="button" class="btn-link" id="btn-open-zotero-keys">${escapeHtml(t.openKeyPage)}</button>`
              : `<span class="mono">${escapeHtml(t.keyPageCopy)}</span>`}
          </span>
        </div>
        <div class="field">
          <label for="webApiUserId">${escapeHtml(t.userId)}</label>
          <div class="input-group">
            <input id="webApiUserId" type="text" data-field="webApiUserId" value="${escapeHtml(f.webApiUserId)}" placeholder="1234567" />
            <button type="button" class="btn" id="btn-verify-id" ${state.testing ? 'disabled' : ''}>${escapeHtml(t.verifyAutoFill)}</button>
          </div>
        </div>
        <div class="field">
          <label for="libraryType">${escapeHtml(t.libraryType)}</label>
          <select id="libraryType" data-field="libraryType">
            <option value="user" ${f.libraryType === 'user' ? 'selected' : ''}>${escapeHtml(t.libUser)}</option>
            <option value="group" ${f.libraryType === 'group' ? 'selected' : ''}>${escapeHtml(t.libGroup)}</option>
          </select>
        </div>
        <div class="field ${f.libraryType === 'group' ? '' : 'hidden'}">
          <label for="groupId">${escapeHtml(t.groupId)}</label>
          <input id="groupId" type="text" data-field="groupId" value="${escapeHtml(f.groupId)}" placeholder="12345" />
        </div>
      </div>
    </div>

    <div class="card">
      <div>
        <h2 class="card-title">${escapeHtml(t.searchTitle)}</h2>
        <p class="card-desc">${escapeHtml(t.searchDesc)}</p>
      </div>
      <div class="form-grid">
        <div class="field">
          <label for="defaultSearchLimit">${escapeHtml(t.defaultLimit)}</label>
          <input id="defaultSearchLimit" type="number" min="5" max="100" data-field="defaultSearchLimit" value="${escapeHtml(f.defaultSearchLimit)}" />
        </div>
        <div class="field">
          <label for="maxFulltextChars">${escapeHtml(t.maxChars)}</label>
          <input id="maxFulltextChars" type="number" min="2000" max="100000" step="1000" data-field="maxFulltextChars" value="${escapeHtml(f.maxFulltextChars)}" />
        </div>
        <div class="field">
          <label for="defaultCitationFormat">${escapeHtml(t.citationFmt)}</label>
          <select id="defaultCitationFormat" data-field="defaultCitationFormat">
            <option value="bibtex" ${f.defaultCitationFormat === 'bibtex' ? 'selected' : ''}>BibTeX</option>
            <option value="apa" ${f.defaultCitationFormat === 'apa' ? 'selected' : ''}>APA 7th</option>
            <option value="ieee" ${f.defaultCitationFormat === 'ieee' ? 'selected' : ''}>IEEE</option>
            <option value="gbt7714" ${f.defaultCitationFormat === 'gbt7714' ? 'selected' : ''}>GB/T 7714-2015</option>
          </select>
        </div>
      </div>
      <div class="perm-list">
        <label class="check-row">
          <input type="checkbox" data-bool="includeAbstractInSearch" ${f.includeAbstractInSearch ? 'checked' : ''} />
          <span class="check-title">${escapeHtml(t.includeAbstract)}</span>
        </label>
        <label class="check-row">
          <input type="checkbox" data-bool="includeZoteroLinks" ${f.includeZoteroLinks ? 'checked' : ''} />
          <span class="check-title">${escapeHtml(t.includeLinks)}</span>
        </label>
      </div>
    </div>

    <div class="footer-bar">
      <div class="footer-inner">
        <span class="badge ${state.dirty ? 'badge-warning' : 'badge-neutral'}">${escapeHtml(state.dirty ? t.unsaved : t.savedClean)}</span>
        <div class="footer-actions">
          <button type="button" class="btn" id="btn-reset" ${state.saving ? 'disabled' : ''}>${escapeHtml(t.resetBtn)}</button>
          <button type="button" class="btn btn-primary" id="btn-save" ${state.saving ? 'disabled' : ''}>${escapeHtml(state.saving ? t.saving : t.saveBtn)}</button>
        </div>
      </div>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  const root = document.getElementById('root');
  if (!root || !state.form) return;

  root.querySelectorAll('[data-action="lang"]').forEach((el) => {
    el.addEventListener('click', () => {
      const val = el.getAttribute('data-val');
      state.lang = val;
      state.form.uiLanguage = val;
      state.dirty = true;
      render();
    });
  });

  root.querySelectorAll('[data-action="mode"]').forEach((el) => {
    el.addEventListener('click', () => {
      const val = el.getAttribute('data-val');
      if (state.form.accessMode !== val) {
        state.form.accessMode = val;
        state.dirty = true;
        render();
      }
    });
  });

  root.querySelectorAll('[data-perm]').forEach((el) => {
    el.addEventListener('change', () => {
      const key = el.getAttribute('data-perm');
      state.form.permissions[key] = Boolean(el.checked);
      state.dirty = true;
      render();
    });
  });

  root.querySelectorAll('[data-bool]').forEach((el) => {
    el.addEventListener('change', () => {
      const key = el.getAttribute('data-bool');
      state.form[key] = Boolean(el.checked);
      state.dirty = true;
      render();
    });
  });

  root.querySelectorAll('[data-field]').forEach((el) => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const key = el.getAttribute('data-field');
      state.form[key] = el.type === 'number' ? Number(el.value) : el.value;
      state.dirty = true;
      if (key === 'libraryType') {
        render();
      } else {
        const badge = root.querySelector('.footer-bar .badge');
        if (badge) {
          badge.className = 'badge badge-warning';
          badge.textContent = I18N[state.lang].unsaved;
        }
      }
    });
  });

  const keyInput = document.getElementById('webApiKey');
  keyInput?.addEventListener('input', () => {
    state.pendingKeyInput = keyInput.value;
    state.clearWebApiKey = false;
    state.dirty = true;
    const badge = root.querySelector('.footer-bar .badge');
    if (badge) {
      badge.className = 'badge badge-warning';
      badge.textContent = I18N[state.lang].unsaved;
    }
  });

  document.getElementById('btn-toggle-key')?.addEventListener('click', () => {
    state.showKey = !state.showKey;
    render();
  });

  document.getElementById('btn-clear-key')?.addEventListener('click', () => {
    state.pendingKeyInput = '';
    state.clearWebApiKey = true;
    state.dirty = true;
    showToast('info', I18N[state.lang].toastClearedKey);
  });

  document.getElementById('btn-open-zotero-keys')?.addEventListener('click', async () => {
    try {
      await app.openLink({ url: 'https://www.zotero.org/settings/keys/new' });
    } catch {
      // Ignored if host blocks external links
    }
  });

  document.getElementById('btn-auth-local')?.addEventListener('click', authorizeLocal);
  document.getElementById('btn-clear-local-key')?.addEventListener('click', () => {
    state.clearLocalApiKey = true;
    state.dirty = true;
    showToast('info', I18N[state.lang].toastLocalCleared);
  });
  document.getElementById('btn-test')?.addEventListener('click', testConnection);
  document.getElementById('btn-check-update')?.addEventListener('click', checkUpdate);
  document.getElementById('btn-open-update-url')?.addEventListener('click', async (ev) => {
    const url = ev.currentTarget?.getAttribute('data-url') || state.repoUrl;
    try {
      await app.openLink({ url });
    } catch {}
  });
  document.getElementById('btn-verify-id')?.addEventListener('click', testConnection);
  document.getElementById('btn-save')?.addEventListener('click', saveSettings);
  document.getElementById('btn-reset')?.addEventListener('click', resetSettings);
}

// Register handlers BEFORE connect()
app.ontoolinput = () => {
  if (!state.form) render();
};
app.ontoolresult = (result) => {
  const payload = extractPayload(result);
  if (payload?.settings) {
    hydrateFromServerPayload(payload);
    render();
  }
};
app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx);
  render();
};

(async () => {
  await app.connect();
  applyHostContext(app.getHostContext());
  await loadSettings();
})().catch((err) => {
  const root = document.getElementById('root');
  if (root) {
    const t = I18N[state.lang] || I18N.en;
    root.innerHTML = `<div class="alert alert-danger">${escapeHtml(t.errInitPrefix)}${escapeHtml(err?.message || err)}</div>`;
  }
});
