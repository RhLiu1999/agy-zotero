#!/usr/bin/env node
/**
 * Zero-dependency Zotero MCP Server for Antigravity (requires agy-node / Node >= 22.5 with node:sqlite).
 *
 * Backends:
 * 1. Zotero 7+ Local API (http://127.0.0.1:23119/api/users/0/...)
 * 2. Read-only temporary SQLite snapshot (never locks or modifies live zotero.sqlite)
 * 3. Zotero Web API v3 (https://api.zotero.org) for optional cloud reads and safe Read-Write mode
 */

import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const SETTINGS_HTML_PATH = path.join(PLUGIN_ROOT, 'ui', 'settings.html');
const PDF_EXTRACTOR_PATH = path.join(__dirname, 'pdf_extractor.mjs');
const PLUGIN_JSON_PATH = path.join(PLUGIN_ROOT, 'plugin.json');

function loadPluginVersion() {
  try {
    if (fs.existsSync(PLUGIN_JSON_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PLUGIN_JSON_PATH, 'utf8'));
      if (typeof parsed?.version === 'string' && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {}
  return '1.0.0';
}

const SERVER_NAME = 'zotero_local';
const SERVER_VERSION = loadPluginVersion();
const PROTOCOL_VERSION = '2024-11-05';
const SETTINGS_UI_URI = 'ui://zotero/settings.html';
const WEB_API_ORIGIN = 'https://api.zotero.org';
const GITHUB_REPO = 'RhLiu1999/agy-zotero';
const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;

const DEFAULT_SETTINGS = {
  accessMode: 'read_only',
  permissions: {
    allowCreateItems: true,
    allowEditMetadata: true,
    allowManageNotes: true,
    allowManageTagsAndCollections: true,
    allowDeleteItems: false,
  },
  readBackend: 'auto',
  writeBackend: 'auto',
  localApiUrl: 'http://127.0.0.1:23119/api/users/0',
  localApiKey: '',
  localApiKeyRemember: false,
  localServerId: '',
  zoteroDataDir: '',
  sqliteSnapshotTtlSeconds: 15,
  webApiKey: '',
  webApiUserId: '',
  libraryType: 'user',
  groupId: '',
  defaultSearchLimit: 20,
  maxFulltextChars: 12000,
  includeAbstractInSearch: false,
  includeZoteroLinks: true,
  defaultCitationFormat: 'bibtex',
  uiLanguage: 'auto',
};

function parseDataDirArg() {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--data-dir=')) {
      const val = arg.slice('--data-dir='.length).trim();
      if (val && !val.includes('${PLUGIN_DATA}')) {
        return path.resolve(val);
      }
    }
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'zotero');
}

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const perms = src.permissions && typeof src.permissions === 'object' ? src.permissions : {};
  const accessMode = src.accessMode === 'read_write' ? 'read_write' : 'read_only';
  const readBackend = ['auto', 'local_api', 'sqlite', 'web_api'].includes(src.readBackend)
    ? src.readBackend
    : 'auto';
  const writeBackend = ['auto', 'local_api', 'web_api'].includes(src.writeBackend)
    ? src.writeBackend
    : 'auto';
  const libraryType = src.libraryType === 'group' ? 'group' : 'user';
  const defaultCitationFormat = ['bibtex', 'apa', 'ieee', 'gbt7714'].includes(src.defaultCitationFormat)
    ? src.defaultCitationFormat
    : 'bibtex';
  const uiLanguage = ['auto', 'zh', 'en'].includes(src.uiLanguage) ? src.uiLanguage : 'auto';

  return {
    accessMode,
    permissions: {
      allowCreateItems: perms.allowCreateItems ?? DEFAULT_SETTINGS.permissions.allowCreateItems,
      allowEditMetadata: perms.allowEditMetadata ?? DEFAULT_SETTINGS.permissions.allowEditMetadata,
      allowManageNotes: perms.allowManageNotes ?? DEFAULT_SETTINGS.permissions.allowManageNotes,
      allowManageTagsAndCollections:
        perms.allowManageTagsAndCollections ?? DEFAULT_SETTINGS.permissions.allowManageTagsAndCollections,
      allowDeleteItems: perms.allowDeleteItems ?? DEFAULT_SETTINGS.permissions.allowDeleteItems,
    },
    readBackend,
    writeBackend,
    localApiUrl:
      typeof src.localApiUrl === 'string' && src.localApiUrl.trim()
        ? src.localApiUrl.trim().replace(/\/+$/, '')
        : DEFAULT_SETTINGS.localApiUrl,
    localApiKey: typeof src.localApiKey === 'string' ? src.localApiKey.trim() : '',
    localApiKeyRemember: Boolean(src.localApiKeyRemember),
    localServerId: typeof src.localServerId === 'string' ? src.localServerId.trim() : '',
    zoteroDataDir: typeof src.zoteroDataDir === 'string' ? src.zoteroDataDir.trim() : '',
    sqliteSnapshotTtlSeconds: clampInt(
      src.sqliteSnapshotTtlSeconds,
      3,
      300,
      DEFAULT_SETTINGS.sqliteSnapshotTtlSeconds,
    ),
    webApiKey: typeof src.webApiKey === 'string' ? src.webApiKey.trim() : '',
    webApiUserId: typeof src.webApiUserId === 'string' ? src.webApiUserId.trim() : String(src.webApiUserId || '').trim(),
    libraryType,
    groupId: typeof src.groupId === 'string' ? src.groupId.trim() : String(src.groupId || '').trim(),
    defaultSearchLimit: clampInt(src.defaultSearchLimit, 5, 100, DEFAULT_SETTINGS.defaultSearchLimit),
    maxFulltextChars: clampInt(src.maxFulltextChars, 2000, 100000, DEFAULT_SETTINGS.maxFulltextChars),
    includeAbstractInSearch: Boolean(src.includeAbstractInSearch),
    includeZoteroLinks: src.includeZoteroLinks ?? true,
    defaultCitationFormat,
    uiLanguage,
  };
}

function maskSecret(secret) {
  if (!secret) return '';
  if (secret.length <= 6) return '****';
  return `${'*'.repeat(Math.min(8, secret.length - 4))}${secret.slice(-4)}`;
}

function redactSettingsForModel(settings) {
  const { webApiKey, localApiKey, ...rest } = settings;
  return {
    ...rest,
    hasWebApiKey: Boolean(webApiKey),
    hasLocalApiKey: Boolean(localApiKey),
  };
}

class SettingsStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.settingsPath = path.join(dataDir, 'settings.json');
    this.current = normalizeSettings({});
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.settingsPath)) {
        const raw = fs.readFileSync(this.settingsPath, 'utf8');
        this.current = normalizeSettings(JSON.parse(raw));
      }
    } catch {
      this.current = normalizeSettings({});
    }
    return this.current;
  }

  save(nextSettings) {
    const normalized = normalizeSettings(nextSettings);
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmp = `${this.settingsPath}.tmp.${process.pid}.${Date.now()}`;
    const body = JSON.stringify(normalized, null, 2) + '\n';
    fs.writeFileSync(tmp, body, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.settingsPath);
    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(this.settingsPath, 0o600);
      } catch {}
    }
    this.current = normalized;
    return this.current;
  }

  update(patch) {
    const p = patch && typeof patch === 'object' ? patch : {};
    const merged = {
      ...this.current,
      ...p,
      permissions: {
        ...this.current.permissions,
        ...(p.permissions && typeof p.permissions === 'object' ? p.permissions : {}),
      },
    };
    if (p.clearWebApiKey === true) {
      merged.webApiKey = '';
    } else if (typeof p.webApiKey !== 'string' || !p.webApiKey.trim()) {
      merged.webApiKey = this.current.webApiKey;
    }
    delete merged.clearWebApiKey;

    if (p.clearLocalApiKey === true) {
      merged.localApiKey = '';
      merged.localApiKeyRemember = false;
    } else if (typeof p.localApiKey !== 'string' || !p.localApiKey.trim()) {
      merged.localApiKey = this.current.localApiKey;
      if (p.localApiKeyRemember === undefined) {
        merged.localApiKeyRemember = this.current.localApiKeyRemember;
      }
    }
    delete merged.clearLocalApiKey;

    return this.save(merged);
  }

  reset() {
    return this.save(structuredClone(DEFAULT_SETTINGS));
  }
}

function stripHtml(text) {
  if (!text) return '';
  const withNewlines = String(text)
    .replace(/<(br|p|div|li|h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  const decoded = withNewlines
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return decoded.replace(/\n{3,}/g, '\n\n').trim();
}

function readZoteroPrefs() {
  const profileRoots = [];
  if (process.env.APPDATA) {
    profileRoots.push(path.join(process.env.APPDATA, 'Zotero', 'Zotero', 'Profiles'));
  }
  const home = os.homedir();
  profileRoots.push(path.join(home, 'Library', 'Application Support', 'Zotero', 'Profiles'));
  profileRoots.push(path.join(home, '.zotero', 'zotero'));

  const dataDirRegex = /user_pref\("extensions\.zotero\.dataDir",\s*"([^"]+)"\);/;
  const baseAttachRegex = /user_pref\("extensions\.zotero\.baseAttachmentPath",\s*"([^"]+)"\);/;
  const result = { dataDir: '', baseAttachmentPath: '' };

  for (const root of profileRoots) {
    if (!fs.existsSync(root)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const prefsPath = path.join(root, ent.name, 'prefs.js');
      if (!fs.existsSync(prefsPath)) continue;
      try {
        const content = fs.readFileSync(prefsPath, 'utf8');
        if (!result.dataDir) {
          const m1 = dataDirRegex.exec(content);
          if (m1) {
            const candidate = m1[1].replace(/\\\\/g, '\\');
            if (fs.existsSync(path.join(candidate, 'zotero.sqlite'))) {
              result.dataDir = candidate;
            }
          }
        }
        if (!result.baseAttachmentPath) {
          const m2 = baseAttachRegex.exec(content);
          if (m2) {
            result.baseAttachmentPath = m2[1].replace(/\\\\/g, '\\');
          }
        }
        if (result.dataDir && result.baseAttachmentPath) return result;
      } catch {
        // Ignore unreadable prefs
      }
    }
  }
  return result;
}

function detectZoteroDataDir(overrideDir = '') {
  if (overrideDir) {
    const p = path.resolve(overrideDir);
    if (fs.existsSync(path.join(p, 'zotero.sqlite'))) return p;
  }
  if (process.env.ZOTERO_DATA_DIR) {
    const p = path.resolve(process.env.ZOTERO_DATA_DIR);
    if (fs.existsSync(path.join(p, 'zotero.sqlite'))) return p;
  }
  const prefs = readZoteroPrefs();
  if (prefs.dataDir) return prefs.dataDir;
  return path.join(os.homedir(), 'Zotero');
}

function detectZoteroBaseAttachmentPath() {
  if (process.env.ZOTERO_BASE_ATTACHMENT_PATH) {
    return path.resolve(process.env.ZOTERO_BASE_ATTACHMENT_PATH);
  }
  return readZoteroPrefs().baseAttachmentPath || '';
}

class SQLiteSnapshotManager {
  constructor() {
    this.tmpDir = null;
    this.copiedAt = 0;
    this.srcMtime = 0;
    this.lastDataDir = '';
  }

  _sourceMtime(dataDir) {
    let maxMtime = 0;
    for (const fn of ['zotero.sqlite', 'zotero.sqlite-wal']) {
      const p = path.join(dataDir, fn);
      try {
        if (fs.existsSync(p)) {
          const m = fs.statSync(p).mtimeMs;
          if (m > maxMtime) maxMtime = m;
        }
      } catch {}
    }
    return maxMtime;
  }

  ensureSnapshot(dataDir, ttlSeconds) {
    const srcDb = path.join(dataDir, 'zotero.sqlite');
    if (!fs.existsSync(srcDb)) {
      throw new Error(`zotero.sqlite not found in ${dataDir}`);
    }
    const now = Date.now();
    const curMtime = this._sourceMtime(dataDir);
    if (
      this.tmpDir &&
      this.lastDataDir === dataDir &&
      fs.existsSync(path.join(this.tmpDir, 'zotero.sqlite')) &&
      now - this.copiedAt < ttlSeconds * 1000 &&
      curMtime === this.srcMtime
    ) {
      return path.join(this.tmpDir, 'zotero.sqlite');
    }

    this.cleanup();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-zotero-ro-'));
    for (const fn of ['zotero.sqlite', 'zotero.sqlite-wal', 'zotero.sqlite-shm']) {
      const src = path.join(dataDir, fn);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(tmp, fn));
      }
    }
    this.tmpDir = tmp;
    this.lastDataDir = dataDir;
    this.copiedAt = now;
    this.srcMtime = curMtime;
    return path.join(tmp, 'zotero.sqlite');
  }

  withDb(dataDir, ttlSeconds, fn) {
    const dbPath = this.ensureSnapshot(dataDir, ttlSeconds);
    const db = new DatabaseSync(dbPath);
    try {
      return fn(db);
    } finally {
      try {
        db.close();
      } catch {}
    }
  }

  cleanup() {
    if (this.tmpDir && fs.existsSync(this.tmpDir)) {
      try {
        fs.rmSync(this.tmpDir, { recursive: true, force: true });
      } catch {}
    }
    this.tmpDir = null;
  }
}

async function fetchJson(url, { headers = {}, method = 'GET', body = undefined, timeoutMs = 4000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    return { ok: res.ok, status: res.status, headers: res.headers, json, text };
  } finally {
    clearTimeout(timer);
  }
}

async function verifyWebApiKey(apiKey) {
  if (!apiKey) {
    return { valid: false, reasonCode: 'missing_key', reason: 'Missing Web API Key' };
  }
  try {
    const res = await fetchJson(`${WEB_API_ORIGIN}/keys/current`, {
      headers: {
        'Zotero-API-Version': '3',
        'Zotero-API-Key': apiKey,
        Accept: 'application/json',
      },
      timeoutMs: 6000,
    });
    if (!res.ok || !res.json) {
      return { valid: false, reasonCode: 'http_error', reason: `HTTP ${res.status}` };
    }
    return {
      valid: true,
      userID: res.json.userID,
      username: res.json.username || '',
      access: res.json.access || {},
    };
  } catch (err) {
    return { valid: false, reasonCode: 'network_error', reason: String(err?.message || err) };
  }
}

function parseSemver(versionStr) {
  const m = String(versionStr || '')
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] || '',
  };
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  for (const k of ['major', 'minor', 'patch']) {
    if (pa[k] !== pb[k]) return pa[k] > pb[k] ? 1 : -1;
  }
  if (!pa.pre && !pb.pre) return 0;
  if (!pa.pre) return 1;
  if (!pb.pre) return -1;
  return pa.pre === pb.pre ? 0 : pa.pre > pb.pre ? 1 : -1;
}

function parseIdentifier(raw) {
  const input = String(raw || '').trim();
  if (!input) {
    throw new Error('Empty identifier');
  }

  // arXiv URL or prefix
  const arxivUrlMatch = input.match(
    /(?:https?:\/\/(?:export\.)?arxiv\.org\/(?:abs|pdf|html)\/|arxiv:\s*)((?:[a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?)(?:\.pdf)?(?:[?#].*)?$/i,
  );
  if (arxivUrlMatch) {
    const id = arxivUrlMatch[1];
    return { type: 'arxiv', value: id, baseId: id.replace(/v\d+$/i, ''), raw: input };
  }

  // arXiv DOI alias: 10.48550/arXiv.<id>
  const arxivDoiMatch = input.match(
    /(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?10\.48550\/arxiv\.((?:[a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?)/i,
  );
  if (arxivDoiMatch) {
    const id = arxivDoiMatch[1];
    return { type: 'arxiv', value: id, baseId: id.replace(/v\d+$/i, ''), raw: input, doi: `10.48550/arXiv.${id}` };
  }

  // Bare arXiv ID (new YYMM.NNNNN or old cat/NNNNNNN)
  const bareArxiv = input.match(/^(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)$/i);
  if (bareArxiv) {
    const id = bareArxiv[1];
    return { type: 'arxiv', value: id, baseId: id.replace(/v\d+$/i, ''), raw: input };
  }

  // DOI (URL, doi: prefix, or bare 10.xxxx/...)
  const doiMatch = input.match(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/[^\s]+)$/i);
  if (doiMatch) {
    const doi = doiMatch[1].replace(/[.,;)\]]+$/, '');
    return { type: 'doi', value: doi, raw: input };
  }

  // PMCID
  const pmcMatch = input.match(/^(?:https?:\/\/(?:pmc\.ncbi\.nlm\.nih\.gov|www\.ncbi\.nlm\.nih\.gov\/pmc)\/articles\/|pmcid:\s*)?(PMC\d+)\/?$/i);
  if (pmcMatch) {
    return { type: 'pmcid', value: pmcMatch[1].toUpperCase(), raw: input };
  }

  // PMID (explicit prefix, pubmed URL, or 5-9 digit number)
  const pmidExplicit = input.match(/^(?:https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/|pmid:\s*)(\d{1,10})\/?$/i);
  if (pmidExplicit) {
    return { type: 'pmid', value: pmidExplicit[1], raw: input };
  }

  // ISBN (explicit prefix or valid 10 / 13-digit ISBN pattern)
  const isbnPrefix = input.match(/^isbn(?:-1[03])?:\s*([0-9Xx\-\s]+)$/i);
  const compactDigits = (isbnPrefix ? isbnPrefix[1] : input).replace(/[\s-]/g, '').toUpperCase();
  if (/^(?:97[89]\d{10}|\d{9}[\dX])$/.test(compactDigits)) {
    if (isbnPrefix || compactDigits.length === 13 || /X$/.test(compactDigits) || input.includes('-')) {
      return { type: 'isbn', value: compactDigits, raw: input };
    }
  }

  // Pure numeric fallback 5-9 digits -> PMID
  if (/^\d{5,9}$/.test(input)) {
    return { type: 'pmid', value: input, raw: input };
  }

  throw new Error(
    `Unsupported identifier format: "${input}". Supported formats: DOI (10.xxxx/...), arXiv ID (e.g. 2401.12345), PMID, PMCID (PMC...), or ISBN.`,
  );
}

function reconstructOpenAlexAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const words = [];
  for (const [token, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      words[pos] = token;
    }
  }
  return words.filter(Boolean).join(' ').trim();
}

function extractXmlTag(xml, tagName) {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = re.exec(xml);
  return m ? stripHtml(m[1]).replace(/\s+/g, ' ').trim() : '';
}

function extractAllXmlTags(xml, tagName) {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(xml)) !== null) {
    out.push(m[1]);
  }
  return out;
}

async function fetchMetadataByDoi(doi) {
  let meta = null;
  try {
    const cr = await fetchJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
      headers: { Accept: 'application/json', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
      timeoutMs: 8000,
    });
    if (cr.ok && cr.json?.message) {
      const m = cr.json.message;
      const typeMap = {
        'journal-article': 'journalArticle',
        'proceedings-article': 'conferencePaper',
        'posted-content': 'preprint',
        'book-chapter': 'bookSection',
        book: 'book',
        monograph: 'book',
        report: 'report',
        dissertation: 'thesis',
      };
      const itemType = typeMap[m.type] || 'journalArticle';
      const title = (Array.isArray(m.title) ? m.title[0] : m.title) || '';
      const creators = (m.author || [])
        .map((a) => {
          if (a.name) return { creatorType: 'author', name: a.name };
          if (a.family || a.given) {
            return { creatorType: 'author', firstName: a.given || '', lastName: a.family || '' };
          }
          return null;
        })
        .filter(Boolean);
      const dateParts =
        m.published?.['date-parts']?.[0] ||
        m['published-print']?.['date-parts']?.[0] ||
        m['published-online']?.['date-parts']?.[0] ||
        m.issued?.['date-parts']?.[0] ||
        [];
      const venue = (Array.isArray(m['container-title']) ? m['container-title'][0] : m['container-title']) || '';
      const abstractNote = m.abstract ? stripHtml(m.abstract) : '';
      meta = {
        source: 'crossref',
        itemType,
        title: stripHtml(title),
        creators,
        date: dateParts.length ? [String(dateParts[0]), ...dateParts.slice(1).map((p) => String(p).padStart(2, '0'))].join('-') : '',
        ...(itemType === 'conferencePaper'
          ? { proceedingsTitle: venue }
          : itemType === 'bookSection'
            ? { bookTitle: venue }
            : itemType === 'preprint'
              ? { repository: venue || m.publisher || '' }
              : { publicationTitle: venue }),
        volume: m.volume || '',
        issue: m.issue || '',
        pages: m.page || '',
        ISSN: Array.isArray(m.ISSN) ? m.ISSN[0] || '' : '',
        ISBN: Array.isArray(m.ISBN) ? m.ISBN[0] || '' : '',
        publisher: m.publisher || '',
        DOI: m.DOI || doi,
        url: m.URL || `https://doi.org/${m.DOI || doi}`,
        abstractNote,
      };
    }
  } catch {}

  if (!meta || !meta.abstractNote) {
    try {
      const oa = await fetchJson(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`, {
        headers: { Accept: 'application/json', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
        timeoutMs: 8000,
      });
      if (oa.ok && oa.json) {
        const w = oa.json;
        const oaAbstract = reconstructOpenAlexAbstract(w.abstract_inverted_index);
        if (!meta) {
          const itemType = w.type === 'preprint' ? 'preprint' : w.type === 'book' ? 'book' : 'journalArticle';
          const venue = w.primary_location?.source?.display_name || '';
          meta = {
            source: 'openalex',
            itemType,
            title: w.title || w.display_name || '',
            creators: (w.authorships || [])
              .map((au) => {
                const name = au.author?.display_name || '';
                if (!name) return null;
                const parts = name.trim().split(/\s+/);
                const lastName = parts.pop() || name;
                const firstName = parts.join(' ');
                return { creatorType: 'author', firstName, lastName };
              })
              .filter(Boolean),
            date: w.publication_date || (w.publication_year ? String(w.publication_year) : ''),
            ...(itemType === 'preprint' ? { repository: venue } : { publicationTitle: venue }),
            volume: w.biblio?.volume || '',
            issue: w.biblio?.issue || '',
            pages: [w.biblio?.first_page, w.biblio?.last_page].filter(Boolean).join('-'),
            DOI: (w.doi || '').replace(/^https?:\/\/doi\.org\//i, '') || doi,
            url: w.primary_location?.landing_page_url || `https://doi.org/${doi}`,
            abstractNote: oaAbstract,
          };
        } else if (oaAbstract) {
          meta.abstractNote = oaAbstract;
        }
      }
    } catch {}
  }

  if (!meta || !meta.title) {
    throw new Error(`Could not resolve metadata for DOI "${doi}" from Crossref or OpenAlex.`);
  }
  return meta;
}

async function fetchMetadataByArxiv(arxivId, explicitDoi = '') {
  const url = `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`;
  const res = await fetchJson(url, {
    headers: { Accept: 'application/atom+xml', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
    timeoutMs: 10000,
  });
  if (!res.ok || !res.text) {
    throw new Error(`arXiv API request failed (${res.status}) for "${arxivId}".`);
  }
  const entryMatch = /<entry>([\s\S]*?)<\/entry>/i.exec(res.text);
  if (!entryMatch) {
    throw new Error(`No arXiv entry found for "${arxivId}".`);
  }
  const entry = entryMatch[1];
  const title = extractXmlTag(entry, 'title');
  if (!title || /^Error$/i.test(title)) {
    throw new Error(`arXiv entry not found for "${arxivId}".`);
  }
  const summary = extractXmlTag(entry, 'summary');
  const published = extractXmlTag(entry, 'published');
  const idUrl = extractXmlTag(entry, 'id');
  const doiTag = extractXmlTag(entry, 'arxiv:doi');
  const cleanId = idUrl.replace(/^https?:\/\/arxiv\.org\/abs\//i, '') || arxivId;
  const baseId = cleanId.replace(/v\d+$/i, '');

  const creators = extractAllXmlTags(entry, 'author')
    .map((block) => extractXmlTag(block, 'name'))
    .filter(Boolean)
    .map((fullName) => {
      const parts = fullName.trim().split(/\s+/);
      const lastName = parts.pop() || fullName;
      const firstName = parts.join(' ');
      return { creatorType: 'author', firstName, lastName };
    });

  return {
    source: 'arxiv',
    itemType: 'preprint',
    title,
    creators,
    date: published ? published.slice(0, 10) : '',
    repository: 'arXiv',
    archiveID: `arXiv:${cleanId}`,
    DOI: doiTag || explicitDoi || `10.48550/arXiv.${baseId}`,
    url: idUrl || `https://arxiv.org/abs/${cleanId}`,
    abstractNote: summary,
    extra: `arXiv:${cleanId}`,
  };
}

async function fetchMetadataByPmid(pmid) {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${encodeURIComponent(pmid)}&retmode=xml`;
  const res = await fetchJson(url, {
    headers: { Accept: 'application/xml', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
    timeoutMs: 10000,
  });
  if (!res.ok || !res.text) {
    throw new Error(`PubMed API request failed (${res.status}) for PMID "${pmid}".`);
  }
  const articleMatch = /<PubmedArticle>([\s\S]*?)<\/PubmedArticle>/i.exec(res.text);
  if (!articleMatch) {
    throw new Error(`No PubMed record found for PMID "${pmid}".`);
  }
  const xml = articleMatch[1];
  const title = extractXmlTag(xml, 'ArticleTitle').replace(/\.$/, '');
  if (!title) {
    throw new Error(`PubMed record missing title for PMID "${pmid}".`);
  }

  const abstractParts = extractAllXmlTags(xml, 'AbstractText').map((part) => stripHtml(part).replace(/\s+/g, ' ').trim());
  const abstractNote = abstractParts.filter(Boolean).join('\n\n');

  const creators = extractAllXmlTags(xml, 'Author')
    .map((block) => {
      const collective = extractXmlTag(block, 'CollectiveName');
      if (collective) return { creatorType: 'author', name: collective };
      const lastName = extractXmlTag(block, 'LastName');
      const firstName = extractXmlTag(block, 'ForeName');
      if (!lastName && !firstName) return null;
      return { creatorType: 'author', firstName, lastName };
    })
    .filter(Boolean);

  const journalBlock = /<Journal>([\s\S]*?)<\/Journal>/i.exec(xml)?.[1] || '';
  const publicationTitle = extractXmlTag(journalBlock, 'Title') || extractXmlTag(xml, 'MedlineTA');
  const volume = extractXmlTag(journalBlock, 'Volume');
  const issue = extractXmlTag(journalBlock, 'Issue');
  const issn = extractXmlTag(journalBlock, 'ISSN');
  const pubDateBlock = /<PubDate>([\s\S]*?)<\/PubDate>/i.exec(journalBlock)?.[1] || '';
  const year = extractXmlTag(pubDateBlock, 'Year');
  const month = extractXmlTag(pubDateBlock, 'Month');
  const day = extractXmlTag(pubDateBlock, 'Day');
  const date = [year, month, day].filter(Boolean).join(' ');
  const pages = extractXmlTag(xml, 'MedlinePgn');

  const doiMatch = /<ArticleId\s+IdType="doi">([\s\S]*?)<\/ArticleId>/i.exec(xml);
  const pmcMatch = /<ArticleId\s+IdType="pmc">([\s\S]*?)<\/ArticleId>/i.exec(xml);
  const doi = doiMatch ? stripHtml(doiMatch[1]).trim() : '';
  const pmcid = pmcMatch ? stripHtml(pmcMatch[1]).trim() : '';
  const extraParts = [`PMID: ${pmid}`];
  if (pmcid) extraParts.push(`PMCID: ${pmcid}`);

  return {
    source: 'pubmed',
    itemType: 'journalArticle',
    title,
    creators,
    date,
    publicationTitle,
    volume,
    issue,
    pages,
    ISSN: issn,
    DOI: doi,
    url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    abstractNote,
    extra: extraParts.join('\n'),
  };
}

async function fetchMetadataByPmcid(pmcid) {
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(`${pmcid}[pmc]`)}&retmode=json`;
  const res = await fetchJson(searchUrl, {
    headers: { Accept: 'application/json', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
    timeoutMs: 8000,
  });
  const pmid = res.json?.esearchresult?.idlist?.[0];
  if (!pmid) {
    throw new Error(`Could not resolve PubMed ID for PMCID "${pmcid}".`);
  }
  const meta = await fetchMetadataByPmid(pmid);
  if (!meta.extra.includes(pmcid)) {
    meta.extra = [meta.extra, `PMCID: ${pmcid}`].filter(Boolean).join('\n');
  }
  return meta;
}

async function fetchMetadataByIsbn(isbn) {
  const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`;
  const res = await fetchJson(url, {
    headers: { Accept: 'application/json', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
    timeoutMs: 8000,
  });
  const record = res.ok && res.json ? res.json[`ISBN:${isbn}`] : null;
  if (record && record.title) {
    const creators = (record.authors || [])
      .map((a) => {
        const name = a.name || '';
        if (!name) return null;
        const parts = name.trim().split(/\s+/);
        const lastName = parts.pop() || name;
        const firstName = parts.join(' ');
        return { creatorType: 'author', firstName, lastName };
      })
      .filter(Boolean);
    return {
      source: 'openlibrary',
      itemType: 'book',
      title: record.title + (record.subtitle ? `: ${record.subtitle}` : ''),
      creators,
      date: record.publish_date || '',
      publisher: (record.publishers || []).map((p) => p.name).filter(Boolean).join(', '),
      place: (record.publish_places || []).map((p) => p.name).filter(Boolean).join(', '),
      ISBN: isbn,
      numPages: record.number_of_pages ? String(record.number_of_pages) : '',
      url: record.url || `https://openlibrary.org/isbn/${isbn}`,
    };
  }
  throw new Error(`Could not resolve metadata for ISBN "${isbn}" from Open Library.`);
}

async function resolveIdentifierMetadata(parsed) {
  switch (parsed.type) {
    case 'doi':
      return await fetchMetadataByDoi(parsed.value);
    case 'arxiv':
      return await fetchMetadataByArxiv(parsed.value, parsed.doi || '');
    case 'pmid':
      return await fetchMetadataByPmid(parsed.value);
    case 'pmcid':
      return await fetchMetadataByPmcid(parsed.value);
    case 'isbn':
      return await fetchMetadataByIsbn(parsed.value);
    default:
      throw new Error(`Unsupported identifier type: ${parsed.type}`);
  }
}

let _pdftotextAvailable = null;

function hasPdftotext() {
  if (process.env.AGY_ZOTERO_DISABLE_PDFTOTEXT === '1') return false;
  if (_pdftotextAvailable !== null) return _pdftotextAvailable;
  try {
    execFileSync('pdftotext', ['-v'], { stdio: 'ignore', timeout: 3000 });
    _pdftotextAvailable = true;
  } catch (err) {
    _pdftotextAvailable = err?.code !== 'ENOENT';
  }
  return _pdftotextAvailable;
}

function extractPdfWithPdftotext(pdfPath) {
  const text = execFileSync('pdftotext', ['-enc', 'UTF-8', pdfPath, '-'], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    timeout: 20000,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const pages = text.split('\f').map((p) => p.trim());
  if (pages.length > 1 && pages[pages.length - 1] === '') {
    pages.pop();
  }
  return { totalPages: pages.length, pages, extractor: 'pdftotext' };
}

async function extractPdfWithBuiltin(pdfPath) {
  if (!fs.existsSync(PDF_EXTRACTOR_PATH)) {
    throw new Error(`Bundled PDF extractor not found at ${PDF_EXTRACTOR_PATH}`);
  }
  const mod = await import(pathToFileURL(PDF_EXTRACTOR_PATH).href);
  const res = await mod.extractPdfPages(pdfPath);
  return {
    totalPages: res.totalPages || (res.pages ? res.pages.length : 0),
    pages: Array.isArray(res.pages) ? res.pages : [],
    extractor: 'builtin_pdfjs',
  };
}

class ZoteroService {
  constructor(settingsStore) {
    this.settingsStore = settingsStore;
    this.snapshot = new SQLiteSnapshotManager();
  }

  getDataDir(override = '') {
    const s = this.settingsStore.current;
    return detectZoteroDataDir(override || s.zoteroDataDir);
  }

  async localApiRequest(subPath, params = null, timeoutMs = 4000) {
    const base = this.settingsStore.current.localApiUrl;
    const url = new URL(`${base}${subPath}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }
    try {
      const res = await fetchJson(url.toString(), {
        headers: { 'Zotero-API-Version': '3', Accept: 'application/json' },
        timeoutMs,
      });
      return res.ok ? res.json : null;
    } catch {
      return null;
    }
  }

  localApiRoot(customUrl = '') {
    const base = (customUrl || this.settingsStore.current.localApiUrl).replace(/\/+$/, '');
    return base.replace(/\/(users|groups)\/[^/]+$/i, '');
  }

  async probeLocalApi(customUrl = '') {
    const base = (customUrl || this.settingsStore.current.localApiUrl).replace(/\/+$/, '');
    try {
      const res = await fetchJson(`${base}/items?limit=1`, {
        headers: { 'Zotero-API-Version': '3', Accept: 'application/json' },
        timeoutMs: 1500,
      });
      if (!res.ok || !Array.isArray(res.json)) {
        return { available: false, url: base, version: '', majorVersion: 0, supportsWrite: false, serverId: '' };
      }
      const version = res.headers.get('x-zotero-version') || '';
      const majorMatch = String(version).match(/^(\d+)/);
      const majorVersion = majorMatch ? parseInt(majorMatch[1], 10) : 0;
      const serverId = res.headers.get('zotero-server-id') || '';
      return {
        available: true,
        url: base,
        version,
        majorVersion,
        supportsWrite: majorVersion >= 10,
        serverId,
      };
    } catch {
      return { available: false, url: base, version: '', majorVersion: 0, supportsWrite: false, serverId: '' };
    }
  }

  async isLocalApiAvailable(customUrl = '') {
    const probe = await this.probeLocalApi(customUrl);
    return probe.available;
  }

  async authorizeLocalApi({ appName = 'Antigravity Zotero Plugin', customUrl = '' } = {}) {
    const probe = await this.probeLocalApi(customUrl);
    if (!probe.available) {
      throw new Error('Zotero desktop is not reachable. Start Zotero and enable Local API in Settings -> Advanced.');
    }
    if (!probe.supportsWrite) {
      throw new Error(
        `Local API write authorization requires Zotero 10+ (detected: ${probe.version || 'unknown'}). Use Web API v3 instead.`,
      );
    }
    if (!probe.serverId) {
      throw new Error('Zotero did not return a Zotero-Server-ID header.');
    }
    const apiRoot = this.localApiRoot(customUrl);
    const res = await fetchJson(`${apiRoot}/local/authorize`, {
      method: 'POST',
      headers: {
        'Zotero-API-Version': '3',
        'Zotero-Server-ID': probe.serverId,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: { appName },
      timeoutMs: 65000,
    });
    if (!res.ok || !res.json?.key) {
      throw new Error(
        `Local authorization failed (${res.status}): ${res.text || 'User denied or request timed out.'}`,
      );
    }
    this.settingsStore.update({
      localApiKey: String(res.json.key),
      localApiKeyRemember: Boolean(res.json.remember),
      localServerId: probe.serverId,
    });
    return {
      ok: true,
      remember: Boolean(res.json.remember),
      serverId: probe.serverId,
      zoteroVersion: probe.version,
    };
  }

  async localApiWriteRequest(subPath, { method = 'GET', params = null, body = undefined, headers = {}, timeoutMs = 10000 } = {}) {
    const s = this.settingsStore.current;
    const probe = await this.probeLocalApi();
    if (!probe.available) {
      throw new Error('Zotero Local API is not reachable.');
    }
    if (!probe.supportsWrite) {
      throw new Error(`Local API writes require Zotero 10+ (detected: ${probe.version || 'unknown'}).`);
    }
    if (!s.localApiKey) {
      throw new Error('Local Zotero 10 API Key is not authorized yet. Click "Authorize Local Zotero 10" in Zotero Settings.');
    }
    const serverId = probe.serverId || s.localServerId;
    if (!serverId) {
      throw new Error('Missing Zotero-Server-ID from local Zotero instance.');
    }
    const url = new URL(`${s.localApiUrl}${subPath}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }
    const upperMethod = String(method || 'GET').toUpperCase();
    const isMutating = upperMethod !== 'GET' && upperMethod !== 'HEAD';
    const res = await fetchJson(url.toString(), {
      method: upperMethod,
      body,
      headers: {
        'Zotero-API-Version': '3',
        'Zotero-Server-ID': serverId,
        ...(isMutating ? { 'Zotero-API-Key': s.localApiKey } : {}),
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      timeoutMs,
    });
    if (res.status === 401) {
      this.settingsStore.update({ clearLocalApiKey: true });
      throw new Error(
        'Zotero Local API rejected or expired the local key (401). Note: choosing "Allow" (instead of "Always Allow") in Zotero 10 grants a single-use key. The expired key has been cleared—open Zotero Settings (zotero_open_settings), click "Authorize Local Zotero 10", and choose "Always Allow".',
      );
    }
    if (res.status === 403) {
      throw new Error(
        'Zotero Local API denied write access (403). Open Zotero Settings (zotero_open_settings) and re-authorize Local Zotero 10.',
      );
    }
    if (!res.ok) {
      throw new Error(`Zotero Local API write error (${res.status}): ${res.text || 'Request failed'}`);
    }
    return res;
  }

  webApiPrefix() {
    const s = this.settingsStore.current;
    if (s.libraryType === 'group') {
      if (!s.groupId) throw new Error('Group ID is required when libraryType is "group".');
      return `/groups/${encodeURIComponent(s.groupId)}`;
    }
    if (!s.webApiUserId) throw new Error('Zotero Web API User ID is not configured.');
    return `/users/${encodeURIComponent(s.webApiUserId)}`;
  }

  async webApiRequest(subPath, { method = 'GET', params = null, body = undefined, headers = {}, timeoutMs = 10000 } = {}) {
    const s = this.settingsStore.current;
    if (!s.webApiKey) {
      throw new Error('Zotero Web API Key is not configured.');
    }
    const url = new URL(`${WEB_API_ORIGIN}${this.webApiPrefix()}${subPath}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }
    const res = await fetchJson(url.toString(), {
      method,
      body,
      headers: {
        'Zotero-API-Version': '3',
        'Zotero-API-Key': s.webApiKey,
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      timeoutMs,
    });
    if (!res.ok) {
      throw new Error(`Zotero Web API error (${res.status}): ${res.text || 'Request failed'}`);
    }
    return res;
  }

  async resolveReadBackend() {
    const pref = this.settingsStore.current.readBackend;
    if (pref === 'local_api') {
      if (!(await this.isLocalApiAvailable())) {
        throw new Error('Preferred backend is local_api, but Zotero Local API is unreachable.');
      }
      return 'local_api';
    }
    if (pref === 'sqlite') {
      return 'sqlite';
    }
    if (pref === 'web_api') {
      if (!this.settingsStore.current.webApiKey || !this.settingsStore.current.webApiUserId) {
        throw new Error('Preferred backend is web_api, but Web API Key / User ID are not configured.');
      }
      return 'web_api';
    }
    // auto
    if (await this.isLocalApiAvailable()) return 'local_api';
    const dataDir = this.getDataDir();
    if (fs.existsSync(path.join(dataDir, 'zotero.sqlite'))) return 'sqlite';
    if (this.settingsStore.current.webApiKey && this.settingsStore.current.webApiUserId) return 'web_api';
    return 'sqlite';
  }

  formatApiItem(item, includeAbstract = false) {
    const data = item.data || item;
    const key = data.key || item.key || '';
    const creators = [];
    for (const c of data.creators || []) {
      const name = c.name || [c.firstName || '', c.lastName || ''].filter(Boolean).join(' ').trim();
      if (name) {
        creators.push({ name, creatorType: c.creatorType || 'author' });
      }
    }
    const out = {
      key,
      itemType: data.itemType || '',
      title: data.title || '',
      creators,
      date: data.date || '',
      publicationTitle: data.publicationTitle || data.bookTitle || data.proceedingsTitle || '',
      DOI: data.DOI || '',
      url: data.url || '',
      tags: (data.tags || []).map((t) => t.tag).filter(Boolean),
      dateAdded: data.dateAdded || '',
      dateModified: data.dateModified || '',
    };
    if (includeAbstract && data.abstractNote) {
      out.abstractSnippet = String(data.abstractNote).slice(0, 320);
    }
    if (this.settingsStore.current.includeZoteroLinks && key) {
      out.zotero_uri = `zotero://select/library/items/${key}`;
    }
    return out;
  }

  sqliteLoadItems(db, itemIds, { includeDetails = false, includeAbstract = false } = {}) {
    if (!itemIds.length) return [];
    const placeholders = itemIds.map(() => '?').join(',');
    const rows = db
      .prepare(
        `
        SELECT i.itemID, i.key, it.typeName AS itemType, i.dateAdded, i.dateModified
        FROM items i
        JOIN itemTypes it ON i.itemTypeID = it.itemTypeID
        WHERE i.itemID IN (${placeholders})
        `,
      )
      .all(...itemIds);

    const byId = new Map();
    for (const r of rows) {
      byId.set(r.itemID, {
        itemID: r.itemID,
        key: r.key,
        itemType: r.itemType,
        title: '',
        creators: [],
        date: '',
        publicationTitle: '',
        DOI: '',
        url: '',
        tags: [],
        dateAdded: r.dateAdded,
        dateModified: r.dateModified,
        ...(this.settingsStore.current.includeZoteroLinks
          ? { zotero_uri: `zotero://select/library/items/${r.key}` }
          : {}),
        _fields: {},
      });
    }

    const frows = db
      .prepare(
        `
        SELECT id.itemID, f.fieldName, idv.value
        FROM itemData id
        JOIN fields f ON id.fieldID = f.fieldID
        JOIN itemDataValues idv ON id.valueID = idv.valueID
        WHERE id.itemID IN (${placeholders})
        `,
      )
      .all(...itemIds);
    for (const r of frows) {
      const it = byId.get(r.itemID);
      if (!it) continue;
      it._fields[r.fieldName] = r.value;
      if (r.fieldName === 'title') it.title = r.value;
      else if (r.fieldName === 'date') it.date = r.value;
      else if (['publicationTitle', 'bookTitle', 'proceedingsTitle'].includes(r.fieldName) && !it.publicationTitle) {
        it.publicationTitle = r.value;
      } else if (r.fieldName === 'DOI') it.DOI = r.value;
      else if (r.fieldName === 'url') it.url = r.value;
    }

    const crows = db
      .prepare(
        `
        SELECT ic.itemID, c.firstName, c.lastName, ct.creatorType
        FROM itemCreators ic
        JOIN creators c ON ic.creatorID = c.creatorID
        JOIN creatorTypes ct ON ic.creatorTypeID = ct.creatorTypeID
        WHERE ic.itemID IN (${placeholders})
        ORDER BY ic.itemID, ic.orderIndex
        `,
      )
      .all(...itemIds);
    for (const r of crows) {
      const it = byId.get(r.itemID);
      if (!it) continue;
      const name = [r.firstName || '', r.lastName || ''].filter(Boolean).join(' ').trim();
      if (name) it.creators.push({ name, creatorType: r.creatorType });
    }

    const trows = db
      .prepare(
        `
        SELECT itg.itemID, t.name
        FROM itemTags itg
        JOIN tags t ON itg.tagID = t.tagID
        WHERE itg.itemID IN (${placeholders})
        ORDER BY t.name
        `,
      )
      .all(...itemIds);
    for (const r of trows) {
      const it = byId.get(r.itemID);
      if (it) it.tags.push(r.name);
    }

    const out = [];
    for (const iid of itemIds) {
      const it = byId.get(iid);
      if (!it) continue;
      const fields = it._fields;
      delete it._fields;
      delete it.itemID;
      if (includeAbstract && fields.abstractNote) {
        it.abstractSnippet = String(fields.abstractNote).slice(0, 320);
      }
      if (includeDetails) {
        it.fields = fields;
      }
      out.push(it);
    }
    return out;
  }

  resolveAttachmentPath(dataDir, attachmentKey, rawPath) {
    if (rawPath) {
      if (rawPath.startsWith('storage:')) {
        const fname = rawPath.slice('storage:'.length);
        return path.join(dataDir, 'storage', attachmentKey, fname);
      }
      if (rawPath.startsWith('attachments:')) {
        const baseAttach = detectZoteroBaseAttachmentPath();
        const rel = rawPath.slice('attachments:'.length).replace(/^[/\\]+/, '');
        if (baseAttach) {
          return path.resolve(baseAttach, rel);
        }
        return path.resolve(dataDir, rel);
      }
      if (rawPath.startsWith('file://')) {
        try {
          return fileURLToPath(rawPath);
        } catch {}
      }
      if (path.isAbsolute(rawPath)) return rawPath;
    }
    const folder = path.join(dataDir, 'storage', attachmentKey);
    if (fs.existsSync(folder)) {
      try {
        const files = fs.readdirSync(folder);
        const pdf = files.find((f) => f.toLowerCase().endsWith('.pdf'));
        if (pdf) return path.join(folder, pdf);
        const doc = files.find((f) => /\.(html?|txt|md|epub)$/i.test(f));
        if (doc) return path.join(folder, doc);
      } catch {}
    }
    return null;
  }

  async status() {
    const s = this.settingsStore.current;
    const dataDir = this.getDataDir();
    const sqliteExists = fs.existsSync(path.join(dataDir, 'zotero.sqlite'));
    const probe = await this.probeLocalApi();
    const localApiAvailable = probe.available;
    let backend = 'sqlite_fallback';
    if (s.readBackend === 'local_api' || (s.readBackend === 'auto' && localApiAvailable)) {
      backend = localApiAvailable ? 'local_api' : 'sqlite_fallback';
    } else if (s.readBackend === 'web_api') {
      backend = 'web_api';
    }

    const webApiConfigured = Boolean(s.webApiKey && (s.libraryType === 'group' ? s.groupId : s.webApiUserId));
    const localWriteReady = Boolean(localApiAvailable && probe.supportsWrite && s.localApiKey);
    const effectiveWriteReady =
      s.writeBackend === 'local_api'
        ? localWriteReady
        : s.writeBackend === 'web_api'
          ? webApiConfigured
          : localWriteReady || webApiConfigured;

    const out = {
      plugin_version: SERVER_VERSION,
      repo_url: GITHUB_REPO_URL,
      backend,
      accessMode: s.accessMode,
      permissions: s.permissions,
      readBackendPreference: s.readBackend,
      writeBackendPreference: s.writeBackend,
      local_api_url: s.localApiUrl,
      local_api_available: localApiAvailable,
      zotero_version: probe.version || null,
      local_api_supports_write: probe.supportsWrite,
      local_server_id: probe.serverId || s.localServerId || null,
      has_local_api_key: Boolean(s.localApiKey),
      local_api_key_remember: Boolean(s.localApiKey && s.localApiKeyRemember),
      data_dir: dataDir,
      sqlite_exists: sqliteExists,
      has_web_api_key: Boolean(s.webApiKey),
      web_api_configured: webApiConfigured,
      effective_write_ready: effectiveWriteReady,
    };

    if (sqliteExists) {
      try {
        this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
          out.counts = {
            total_items: db
              .prepare('SELECT count(*) AS c FROM items WHERE itemID NOT IN (SELECT itemID FROM deletedItems)')
              .get().c,
            top_level_items: db
              .prepare(
                `SELECT count(*) AS c FROM items i
                 JOIN itemTypes it ON i.itemTypeID = it.itemTypeID
                 WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
                   AND it.typeName NOT IN ('attachment', 'note', 'annotation')`,
              )
              .get().c,
            collections: db
              .prepare(
                'SELECT count(*) AS c FROM collections WHERE collectionID NOT IN (SELECT collectionID FROM deletedCollections)',
              )
              .get().c,
            tags: db.prepare('SELECT count(*) AS c FROM tags').get().c,
            notes: db.prepare('SELECT count(*) AS c FROM itemNotes').get().c,
            annotations: db.prepare('SELECT count(*) AS c FROM itemAnnotations').get().c,
            attachments: db.prepare('SELECT count(*) AS c FROM itemAttachments').get().c,
          };
        });
      } catch (err) {
        out.sqlite_error = String(err?.message || err);
      }
    }
    return out;
  }

  async search({ query = '', item_type = '', tag = '', collection_key = '', limit } = {}) {
    const s = this.settingsStore.current;
    const lim = clampInt(limit ?? s.defaultSearchLimit, 1, 100, s.defaultSearchLimit);
    const backend = await this.resolveReadBackend();

    if (backend === 'local_api' || backend === 'web_api') {
      const subPath = collection_key
        ? `/collections/${encodeURIComponent(collection_key)}/items/top`
        : '/items/top';
      const params = { limit: lim };
      if (query) {
        params.q = query;
        params.qmode = 'everything';
      }
      if (item_type) params.itemType = item_type;
      if (tag) params.tag = tag;

      const data =
        backend === 'local_api'
          ? await this.localApiRequest(subPath, params, 5000)
          : (await this.webApiRequest(subPath, { params })).json;
      if (Array.isArray(data)) {
        return {
          backend,
          count: data.length,
          items: data.map((x) => this.formatApiItem(x, s.includeAbstractInSearch)),
        };
      }
    }

    const dataDir = this.getDataDir();
    return this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
      let sql = `
        SELECT DISTINCT i.itemID, i.dateModified
        FROM items i
        JOIN itemTypes it ON i.itemTypeID = it.itemTypeID
        WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
          AND it.typeName NOT IN ('attachment', 'note', 'annotation')
      `;
      const args = [];
      if (item_type) {
        sql += ' AND it.typeName = ?';
        args.push(item_type);
      }
      if (collection_key) {
        sql += `
          AND i.itemID IN (
            SELECT ci.itemID FROM collectionItems ci
            JOIN collections c ON ci.collectionID = c.collectionID
            WHERE c.key = ?
          )
        `;
        args.push(collection_key);
      }
      if (tag) {
        sql += `
          AND i.itemID IN (
            SELECT itg.itemID FROM itemTags itg
            JOIN tags t ON itg.tagID = t.tagID
            WHERE lower(t.name) LIKE lower(?)
          )
        `;
        args.push(`%${tag}%`);
      }
      if (query) {
        const like = `%${query}%`;
        sql += `
          AND (
            i.itemID IN (
              SELECT id.itemID FROM itemData id
              JOIN itemDataValues idv ON id.valueID = idv.valueID
              WHERE lower(idv.value) LIKE lower(?)
            )
            OR i.itemID IN (
              SELECT ic.itemID FROM itemCreators ic
              JOIN creators c ON ic.creatorID = c.creatorID
              WHERE lower(coalesce(c.firstName, '') || ' ' || coalesce(c.lastName, '')) LIKE lower(?)
            )
            OR i.itemID IN (
              SELECT itg.itemID FROM itemTags itg
              JOIN tags t ON itg.tagID = t.tagID
              WHERE lower(t.name) LIKE lower(?)
            )
          )
        `;
        args.push(like, like, like);
      }
      sql += ' ORDER BY i.dateModified DESC LIMIT ?';
      args.push(lim);
      const ids = db.prepare(sql).all(...args).map((r) => r.itemID);
      const items = this.sqliteLoadItems(db, ids, { includeAbstract: s.includeAbstractInSearch });
      return { backend: 'sqlite_fallback', count: items.length, items };
    });
  }

  async recentItems({ sort = 'dateAdded', limit = 15 } = {}) {
    const s = this.settingsStore.current;
    const lim = clampInt(limit, 1, 100, 15);
    const sortCol = sort === 'dateModified' ? 'dateModified' : 'dateAdded';
    const backend = await this.resolveReadBackend();

    if (backend === 'local_api' || backend === 'web_api') {
      const params = { sort: sortCol, direction: 'desc', limit: lim };
      const data =
        backend === 'local_api'
          ? await this.localApiRequest('/items/top', params, 5000)
          : (await this.webApiRequest('/items/top', { params })).json;
      if (Array.isArray(data)) {
        return {
          backend,
          sort: sortCol,
          count: data.length,
          items: data.map((x) => this.formatApiItem(x, s.includeAbstractInSearch)),
        };
      }
    }

    const dataDir = this.getDataDir();
    return this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
      const rows = db
        .prepare(
          `
          SELECT i.itemID
          FROM items i
          JOIN itemTypes it ON i.itemTypeID = it.itemTypeID
          WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
            AND it.typeName NOT IN ('attachment', 'note', 'annotation')
          ORDER BY i.${sortCol} DESC
          LIMIT ?
          `,
        )
        .all(lim);
      const items = this.sqliteLoadItems(
        db,
        rows.map((r) => r.itemID),
        { includeAbstract: s.includeAbstractInSearch },
      );
      return { backend: 'sqlite_fallback', sort: sortCol, count: items.length, items };
    });
  }

  async getItem(itemKey) {
    const s = this.settingsStore.current;
    const dataDir = this.getDataDir();
    const backend = await this.resolveReadBackend();

    if (backend === 'local_api' || backend === 'web_api') {
      const fetchOne = async (p) =>
        backend === 'local_api'
          ? await this.localApiRequest(p, null, 5000)
          : (await this.webApiRequest(p)).json;

      const item = await fetchOne(`/items/${encodeURIComponent(itemKey)}`);
      if (item && item.data) {
        const children = (await fetchOne(`/items/${encodeURIComponent(itemKey)}/children`)) || [];
        const notes = [];
        const attachments = [];
        const annotations = [];
        for (const ch of children) {
          const cdata = ch.data || {};
          const ckey = cdata.key || '';
          if (cdata.itemType === 'note') {
            notes.push({ key: ckey, text: stripHtml(cdata.note || '') });
          } else if (cdata.itemType === 'attachment') {
            const localPath = this.resolveAttachmentPath(dataDir, ckey, cdata.path || cdata.filename);
            attachments.push({
              key: ckey,
              title: cdata.title || '',
              contentType: cdata.contentType || '',
              local_path: localPath,
              file_exists: Boolean(localPath && fs.existsSync(localPath)),
            });
            const attChildren = (await fetchOne(`/items/${encodeURIComponent(ckey)}/children`)) || [];
            for (const ac of attChildren) {
              const acdata = ac.data || {};
              if (acdata.itemType === 'annotation') {
                annotations.push({
                  key: acdata.key || '',
                  type: acdata.annotationType || '',
                  color: acdata.annotationColor || '',
                  pageLabel: acdata.annotationPageLabel || '',
                  text: acdata.annotationText || '',
                  comment: acdata.annotationComment || '',
                });
              }
            }
          }
        }
        const out = this.formatApiItem(item, false);
        out.version = item.version ?? item.data.version;
        out.fields = item.data;
        out.notes = notes;
        out.attachments = attachments;
        out.annotations = annotations;
        out.backend = backend;
        return out;
      }
    }

    return this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
      const row = db
        .prepare('SELECT itemID FROM items WHERE key = ? AND itemID NOT IN (SELECT itemID FROM deletedItems)')
        .get(itemKey);
      if (!row) return { error: `Item not found: ${itemKey}` };
      const iid = row.itemID;
      const item = this.sqliteLoadItems(db, [iid], { includeDetails: true })[0];

      const cols = db
        .prepare(
          `SELECT c.key, c.collectionName
           FROM collectionItems ci
           JOIN collections c ON ci.collectionID = c.collectionID
           WHERE ci.itemID = ?`,
        )
        .all(iid);
      item.collections = cols.map((c) => ({ key: c.key, name: c.collectionName }));

      const nrows = db
        .prepare(
          `SELECT i.key, n.note
           FROM itemNotes n
           JOIN items i ON n.itemID = i.itemID
           WHERE n.parentItemID = ? AND i.itemID NOT IN (SELECT itemID FROM deletedItems)`,
        )
        .all(iid);
      item.notes = nrows.map((n) => ({ key: n.key, text: stripHtml(n.note) }));

      const arows = db
        .prepare(
          `SELECT i.itemID, i.key, a.contentType, a.path
           FROM itemAttachments a
           JOIN items i ON a.itemID = i.itemID
           WHERE a.parentItemID = ? AND i.itemID NOT IN (SELECT itemID FROM deletedItems)`,
        )
        .all(iid);
      const attachments = [];
      const annotations = [];
      for (const a of arows) {
        const localPath = this.resolveAttachmentPath(dataDir, a.key, a.path);
        attachments.push({
          key: a.key,
          contentType: a.contentType || '',
          local_path: localPath,
          file_exists: Boolean(localPath && fs.existsSync(localPath)),
        });
        const annRows = db
          .prepare(
            `SELECT i.key, an.type, an.text, an.comment, an.color, an.pageLabel
             FROM itemAnnotations an
             JOIN items i ON an.itemID = i.itemID
             WHERE an.parentItemID = ? AND i.itemID NOT IN (SELECT itemID FROM deletedItems)
             ORDER BY an.sortIndex`,
          )
          .all(a.itemID);
        for (const an of annRows) {
          annotations.push({
            key: an.key,
            attachment_key: a.key,
            type: an.type,
            color: an.color || '',
            pageLabel: an.pageLabel || '',
            text: an.text || '',
            comment: an.comment || '',
          });
        }
      }
      item.attachments = attachments;
      item.annotations = annotations;
      item.backend = 'sqlite_fallback';
      return item;
    });
  }

  async listCollections() {
    const s = this.settingsStore.current;
    const backend = await this.resolveReadBackend();

    if (backend === 'local_api' || backend === 'web_api') {
      const data =
        backend === 'local_api'
          ? await this.localApiRequest('/collections', { limit: 500 }, 5000)
          : (await this.webApiRequest('/collections', { params: { limit: 500 } })).json;
      if (Array.isArray(data)) {
        const collections = data.map((c) => ({
          key: c.data?.key || '',
          name: c.data?.name || '',
          parentCollection: c.data?.parentCollection || null,
          numItems: c.meta?.numItems ?? 0,
        }));
        return { backend, count: collections.length, collections };
      }
    }

    const dataDir = this.getDataDir();
    return this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
      const rows = db
        .prepare(
          `
          SELECT c.key, c.collectionName, pc.key AS parentKey,
                 (SELECT count(*) FROM collectionItems ci
                  WHERE ci.collectionID = c.collectionID
                    AND ci.itemID NOT IN (SELECT itemID FROM deletedItems)) AS numItems
          FROM collections c
          LEFT JOIN collections pc ON c.parentCollectionID = pc.collectionID
          WHERE c.collectionID NOT IN (SELECT collectionID FROM deletedCollections)
          ORDER BY c.collectionName
          `,
        )
        .all();
      const collections = rows.map((r) => ({
        key: r.key,
        name: r.collectionName,
        parentCollection: r.parentKey || null,
        numItems: r.numItems,
      }));
      return { backend: 'sqlite_fallback', count: collections.length, collections };
    });
  }

  async getCollectionItems({ collection_key = '', collection_name = '', limit = 30 } = {}) {
    let targetKey = collection_key;
    if (!targetKey && collection_name) {
      const cols = (await this.listCollections()).collections || [];
      const low = collection_name.toLowerCase();
      const exact = cols.filter((c) => c.name.toLowerCase() === low);
      const matches = exact.length ? exact : cols.filter((c) => c.name.toLowerCase().includes(low));
      if (!matches.length) {
        return { error: `No collection matching name: ${collection_name}` };
      }
      targetKey = matches[0].key;
    }
    if (!targetKey) {
      return { error: 'Provide either collection_key or collection_name' };
    }
    return this.search({ collection_key: targetKey, limit });
  }

  async listTags({ query = '', limit = 50 } = {}) {
    const s = this.settingsStore.current;
    const lim = clampInt(limit, 1, 200, 50);
    const dataDir = this.getDataDir();
    if (!fs.existsSync(path.join(dataDir, 'zotero.sqlite')) && s.readBackend === 'web_api') {
      const data = (await this.webApiRequest('/tags', { params: { limit: lim, q: query || undefined } })).json || [];
      return {
        backend: 'web_api',
        count: data.length,
        tags: data.map((t) => ({ tag: t.tag, itemCount: t.meta?.numItems ?? 0 })),
      };
    }

    return this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
      let sql = `
        SELECT t.name, count(itg.itemID) AS itemCount
        FROM tags t
        LEFT JOIN itemTags itg ON t.tagID = itg.tagID
          AND itg.itemID NOT IN (SELECT itemID FROM deletedItems)
      `;
      const args = [];
      if (query) {
        sql += ' WHERE lower(t.name) LIKE lower(?)';
        args.push(`%${query}%`);
      }
      sql += ' GROUP BY t.tagID ORDER BY itemCount DESC, t.name ASC LIMIT ?';
      args.push(lim);
      const rows = db.prepare(sql).all(...args);
      return {
        backend: 'sqlite_fallback',
        count: rows.length,
        tags: rows.map((r) => ({ tag: r.name, itemCount: r.itemCount })),
      };
    });
  }

  async getNotesAndAnnotations({ item_key = '', query = '', limit = 30 } = {}) {
    if (item_key) {
      const detail = await this.getItem(item_key);
      if (detail.error) return detail;
      return {
        backend: detail.backend,
        item_key,
        title: detail.title || '',
        notes: detail.notes || [],
        annotations: detail.annotations || [],
      };
    }

    const s = this.settingsStore.current;
    const lim = clampInt(limit, 1, 100, 30);
    const dataDir = this.getDataDir();
    return this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
      const like = query ? `%${query}%` : '%';
      const notesRows = db
        .prepare(
          `
          SELECT i.key AS noteKey, pi.key AS parentKey, n.note
          FROM itemNotes n
          JOIN items i ON n.itemID = i.itemID
          LEFT JOIN items pi ON n.parentItemID = pi.itemID
          WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
            AND lower(coalesce(n.note, '')) LIKE lower(?)
          ORDER BY i.dateModified DESC
          LIMIT ?
          `,
        )
        .all(like, lim);
      const annRows = db
        .prepare(
          `
          SELECT i.key AS annKey, pa.key AS attachmentKey, pi.key AS parentKey,
                 an.text, an.comment, an.color, an.pageLabel
          FROM itemAnnotations an
          JOIN items i ON an.itemID = i.itemID
          LEFT JOIN itemAttachments a ON an.parentItemID = a.itemID
          LEFT JOIN items pa ON a.itemID = pa.itemID
          LEFT JOIN items pi ON a.parentItemID = pi.itemID
          WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
            AND (lower(coalesce(an.text, '')) LIKE lower(?) OR lower(coalesce(an.comment, '')) LIKE lower(?))
          ORDER BY i.dateModified DESC
          LIMIT ?
          `,
        )
        .all(like, like, lim);

      return {
        backend: 'sqlite_fallback',
        query: query || '',
        notes: notesRows.map((r) => ({
          key: r.noteKey,
          parent_key: r.parentKey,
          text: stripHtml(r.note),
        })),
        annotations: annRows.map((r) => ({
          key: r.annKey,
          parent_key: r.parentKey,
          attachment_key: r.attachmentKey,
          pageLabel: r.pageLabel || '',
          color: r.color || '',
          text: r.text || '',
          comment: r.comment || '',
        })),
      };
    });
  }

  async _extractPdfCached(pdfPath) {
    const stat = fs.statSync(pdfPath);
    const cacheDir = path.join(this.settingsStore.dataDir, 'pdf_cache');
    const hash = crypto.createHash('sha256').update(pdfPath).digest('hex').slice(0, 24);
    const cachePath = path.join(cacheDir, `${hash}.json`);

    try {
      if (fs.existsSync(cachePath)) {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        if (
          cached &&
          cached.path === pdfPath &&
          cached.mtimeMs === stat.mtimeMs &&
          cached.size === stat.size &&
          Array.isArray(cached.pages)
        ) {
          return { ...cached, cacheHit: true };
        }
      }
    } catch {}

    let extracted = null;
    if (hasPdftotext()) {
      try {
        extracted = extractPdfWithPdftotext(pdfPath);
      } catch {
        extracted = null;
      }
    }
    if (!extracted) {
      extracted = await extractPdfWithBuiltin(pdfPath);
    }

    const record = {
      path: pdfPath,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      totalPages: extracted.totalPages,
      pages: extracted.pages,
      extractor: extracted.extractor,
    };

    try {
      fs.mkdirSync(cacheDir, { recursive: true });
      const tmp = `${cachePath}.tmp.${process.pid}.${Date.now()}`;
      fs.writeFileSync(tmp, JSON.stringify(record), 'utf8');
      fs.renameSync(tmp, cachePath);
    } catch {}

    return { ...record, cacheHit: false };
  }

  _resolveAttachmentCandidates(itemKey, detail, dataDir) {
    const attachments = [];
    if (detail && !detail.error) {
      if (detail.itemType === 'attachment') {
        const rawPath = detail.fields?.path || detail.fields?.filename || '';
        const localPath = this.resolveAttachmentPath(dataDir, itemKey, rawPath);
        attachments.push({
          key: itemKey,
          contentType: detail.fields?.contentType || '',
          local_path: localPath,
          file_exists: Boolean(localPath && fs.existsSync(localPath)),
        });
      }
      for (const att of detail.attachments || []) {
        attachments.push(att);
      }
    }

    if (!attachments.length && fs.existsSync(path.join(dataDir, 'zotero.sqlite'))) {
      try {
        this.snapshot.withDb(dataDir, this.settingsStore.current.sqliteSnapshotTtlSeconds, (db) => {
          const selfAtt = db
            .prepare(
              `SELECT i.key, a.contentType, a.path
               FROM itemAttachments a
               JOIN items i ON a.itemID = i.itemID
               WHERE i.key = ? AND i.itemID NOT IN (SELECT itemID FROM deletedItems)`,
            )
            .get(itemKey);
          if (selfAtt) {
            const localPath = this.resolveAttachmentPath(dataDir, selfAtt.key, selfAtt.path);
            attachments.push({
              key: selfAtt.key,
              contentType: selfAtt.contentType || '',
              local_path: localPath,
              file_exists: Boolean(localPath && fs.existsSync(localPath)),
            });
          }
        });
      } catch {}
    }

    const primaryPdf =
      attachments.find(
        (a) =>
          a.file_exists &&
          (a.contentType === 'application/pdf' || String(a.local_path || '').toLowerCase().endsWith('.pdf')),
      ) ||
      attachments.find(
        (a) =>
          a.contentType === 'application/pdf' || String(a.local_path || '').toLowerCase().endsWith('.pdf'),
      ) ||
      attachments[0] ||
      null;

    return { attachments, primaryPdf };
  }

  _paginateText(fullText, { offset = 0, limit }) {
    const totalChars = fullText.length;
    const safeOffset = Math.max(0, Math.min(totalChars, Math.trunc(Number(offset) || 0)));
    const sliced = fullText.slice(safeOffset, safeOffset + limit);
    const nextOffset = safeOffset + sliced.length;
    const hasMore = nextOffset < totalChars;
    return {
      offset: safeOffset,
      returned_chars: sliced.length,
      total_chars: totalChars,
      truncated: safeOffset > 0 || hasMore,
      has_more: hasMore,
      next_offset: hasMore ? nextOffset : null,
      content: sliced,
    };
  }

  async getFulltext(itemKey, optionsOrMaxChars = {}) {
    const opts =
      typeof optionsOrMaxChars === 'number' || optionsOrMaxChars === undefined
        ? { max_chars: optionsOrMaxChars }
        : optionsOrMaxChars || {};
    const s = this.settingsStore.current;
    const lim = clampInt(opts.max_chars ?? s.maxFulltextChars, 500, 100000, s.maxFulltextChars);
    const offset = clampInt(opts.offset ?? 0, 0, 10_000_000, 0);
    const startPage = opts.start_page ? clampInt(opts.start_page, 1, 100000, 1) : null;
    const endPage = opts.end_page ? clampInt(opts.end_page, 1, 100000, 1) : null;
    const preferPdf = Boolean(opts.prefer_pdf_extraction || startPage || endPage);

    const dataDir = this.getDataDir();
    const backend = await this.resolveReadBackend();

    let detail = null;
    try {
      detail = await this.getItem(itemKey);
    } catch {}
    const { attachments, primaryPdf } = this._resolveAttachmentCandidates(itemKey, detail, dataDir);
    const pdfPath = primaryPdf?.local_path || null;
    const fileExists = Boolean(pdfPath && fs.existsSync(pdfPath));

    // Tier 1: Zotero indexed fulltext (Local/Web API or .zotero-ft-cache) unless page-mode / forced extraction
    if (!preferPdf) {
      if (backend === 'local_api' || backend === 'web_api') {
        const fetchOne = async (p) =>
          backend === 'local_api'
            ? await this.localApiRequest(p, null, 5000)
            : (await this.webApiRequest(p).catch(() => ({ json: null }))).json;

        const ft = await fetchOne(`/items/${encodeURIComponent(itemKey)}/fulltext`);
        if (ft && ft.content) {
          return {
            backend,
            source: 'zotero_indexed_api',
            item_key: itemKey,
            attachment_key: primaryPdf?.key || null,
            pdf_path: pdfPath,
            file_exists: fileExists,
            ...this._paginateText(ft.content, { offset, limit: lim }),
          };
        }
        const children = (await fetchOne(`/items/${encodeURIComponent(itemKey)}/children`)) || [];
        for (const ch of children) {
          if (ch.data?.itemType === 'attachment' && ch.data?.key) {
            const attFt = await fetchOne(`/items/${encodeURIComponent(ch.data.key)}/fulltext`);
            if (attFt && attFt.content) {
              const attInfo = attachments.find((a) => a.key === ch.data.key);
              const attPath = attInfo?.local_path || pdfPath;
              return {
                backend,
                source: 'zotero_indexed_api',
                item_key: itemKey,
                attachment_key: ch.data.key,
                pdf_path: attPath,
                file_exists: Boolean(attPath && fs.existsSync(attPath)),
                ...this._paginateText(attFt.content, { offset, limit: lim }),
              };
            }
          }
        }
      }

      const candidateKeys = [itemKey, ...attachments.map((a) => a.key).filter(Boolean)];
      for (const k of candidateKeys) {
        const cacheFile = path.join(dataDir, 'storage', k, '.zotero-ft-cache');
        if (fs.existsSync(cacheFile)) {
          const text = fs.readFileSync(cacheFile, 'utf8');
          if (text.trim()) {
            const attInfo = attachments.find((a) => a.key === k);
            const attPath = attInfo?.local_path || pdfPath;
            return {
              backend: backend === 'local_api' ? 'local_api' : 'sqlite_fallback',
              source: 'zotero_ft_cache',
              item_key: itemKey,
              attachment_key: k,
              pdf_path: attPath,
              file_exists: Boolean(attPath && fs.existsSync(attPath)),
              ...this._paginateText(text, { offset, limit: lim }),
            };
          }
        }
      }
    }

    // Tier 2: Direct local PDF extraction (pdftotext or pre-bundled pdfjs) + local disk cache
    if (fileExists && pdfPath.toLowerCase().endsWith('.pdf')) {
      try {
        const pdfData = await this._extractPdfCached(pdfPath);
        const totalPages = pdfData.totalPages || pdfData.pages.length;
        const nonWsChars = pdfData.pages.join('').replace(/\s+/g, '').length;

        if (nonWsChars < 40) {
          return {
            backend,
            source: 'scanned_pdf_fallback',
            is_scanned_pdf: true,
            item_key: itemKey,
            attachment_key: primaryPdf?.key || null,
            pdf_path: pdfPath,
            file_exists: true,
            total_pages: totalPages,
            hint: 'This PDF appears to be scanned or image-only with no extractable text layer. Use read_file on pdf_path to inspect it visually.',
          };
        }

        let formattedText = '';
        let pageRange = null;
        if (startPage || endPage) {
          const sPage = Math.max(1, Math.min(totalPages, startPage || 1));
          const ePage = Math.max(sPage, Math.min(totalPages, endPage || totalPages));
          pageRange = `${sPage}-${ePage}`;
          const chunks = [];
          for (let p = sPage; p <= ePage; p++) {
            chunks.push(`--- Page ${p} / ${totalPages} ---\n${pdfData.pages[p - 1] || ''}`);
          }
          formattedText = chunks.join('\n\n');
        } else {
          formattedText = pdfData.pages
            .map((txt, idx) => `--- Page ${idx + 1} ---\n${txt}`)
            .join('\n\n');
        }

        return {
          backend,
          source: 'pdf_extraction',
          extractor: pdfData.extractor,
          cache_hit: pdfData.cacheHit,
          item_key: itemKey,
          attachment_key: primaryPdf?.key || null,
          pdf_path: pdfPath,
          file_exists: true,
          total_pages: totalPages,
          ...(pageRange ? { page_range: pageRange } : {}),
          ...this._paginateText(formattedText, { offset, limit: lim }),
        };
      } catch (err) {
        return {
          error: `PDF extraction failed: ${err?.message || String(err)}`,
          backend,
          item_key: itemKey,
          attachment_key: primaryPdf?.key || null,
          pdf_path: pdfPath,
          file_exists: true,
          hint: 'Use read_file on pdf_path directly to inspect the PDF.',
        };
      }
    }

    // Plain-text / HTML local attachment fallback
    if (fileExists && /\.(txt|md|html?)$/i.test(pdfPath)) {
      const raw = fs.readFileSync(pdfPath, 'utf8');
      const text = /\.html?$/i.test(pdfPath) ? stripHtml(raw) : raw;
      return {
        backend,
        source: 'local_text_attachment',
        item_key: itemKey,
        attachment_key: primaryPdf?.key || null,
        pdf_path: pdfPath,
        file_exists: true,
        ...this._paginateText(text, { offset, limit: lim }),
      };
    }

    // Tier 3: Structured error with attachment diagnostics
    return {
      error: `No indexed full text found for item ${itemKey}.`,
      backend,
      item_key: itemKey,
      attachment_key: primaryPdf?.key || null,
      pdf_path: pdfPath,
      file_exists: fileExists,
      attachments,
      hint: fileExists
        ? 'The attachment exists on disk; use read_file on pdf_path to inspect it.'
        : 'Ensure the PDF is attached and accessible locally (supports both storage: and linked attachments: folders).',
    };
  }

  formatCitation(detail, fmt) {
    const fields = detail.fields || {};
    const authors = (detail.creators || [])
      .filter((c) => ['author', 'presenter', 'inventor'].includes(c.creatorType))
      .map((c) => c.name);
    const allAuthors = authors.length ? authors : (detail.creators || []).map((c) => c.name);
    const yearMatch = String(detail.date || '').match(/\b(19|20)\d{2}\b/);
    const year = yearMatch ? yearMatch[0] : '';
    const title = detail.title || 'Untitled';
    const venue = detail.publicationTitle || '';
    const vol = fields.volume || '';
    const issue = fields.issue || '';
    const pages = fields.pages || '';
    const doi = detail.DOI || fields.DOI || '';

    if (fmt === 'apa') {
      const authStr = allAuthors.length ? allAuthors.join(', ') : 'Unknown';
      const yr = year ? `(${year}).` : '(n.d.).';
      const vStr = venue ? ` *${venue}*` + (vol ? `, ${vol}` : '') + (issue ? `(${issue})` : '') + (pages ? `, ${pages}` : '') + '.' : '';
      const doiStr = doi ? ` https://doi.org/${doi}` : '';
      return `${authStr} ${yr} ${title}.${vStr}${doiStr}`.trim();
    }

    if (fmt === 'ieee') {
      const authStr = allAuthors.length ? allAuthors.join(', ') : 'Unknown';
      const parts = [authStr, `"${title},"`];
      if (venue) parts.push(`*${venue}*`);
      if (vol) parts.push(`vol. ${vol}`);
      if (issue) parts.push(`no. ${issue}`);
      if (pages) parts.push(`pp. ${pages}`);
      if (year) parts.push(year);
      if (doi) parts.push(`doi: ${doi}`);
      return parts.join(', ') + '.';
    }

    if (fmt === 'gbt7714') {
      const authStr =
        allAuthors.length > 3
          ? `${allAuthors.slice(0, 3).join(', ')}, 等`
          : allAuthors.join(', ') || '佚名';
      const typeCode = detail.itemType === 'journalArticle' ? '[J]' : detail.itemType === 'conferencePaper' ? '[C]' : '[EB/OL]';
      const pubPart = venue ? `${venue}, ` : '';
      const yrPart = year || '';
      const volPart = vol ? `, ${vol}` : '';
      const issPart = issue ? `(${issue})` : '';
      const pgPart = pages ? `: ${pages}` : '';
      const doiPart = doi ? `. DOI:${doi}` : '';
      return `${authStr}. ${title}${typeCode}. ${pubPart}${yrPart}${volPart}${issPart}${pgPart}${doiPart}.`.replace(/\s+/g, ' ').trim();
    }

    // default bibtex
    const typeMap = {
      journalArticle: 'article',
      conferencePaper: 'inproceedings',
      book: 'book',
      bookSection: 'incollection',
      thesis: 'phdthesis',
      preprint: 'misc',
      report: 'techreport',
      webpage: 'misc',
    };
    const btype = typeMap[detail.itemType] || 'misc';
    const firstSurname = ((allAuthors[0] || 'zotero').split(/\s+/).pop() || 'zotero').replace(/[^A-Za-z0-9]/g, '') || 'zotero';
    const citekey = `${firstSurname}${year}_${detail.key}`;
    const bibFields = [];
    if (detail.title) bibFields.push(['title', `{${detail.title}}`]);
    if (allAuthors.length) bibFields.push(['author', allAuthors.join(' and ')]);
    if (year) bibFields.push(['year', year]);
    if (venue) {
      bibFields.push([btype === 'inproceedings' || btype === 'incollection' ? 'booktitle' : 'journal', venue]);
    }
    for (const [zf, bf] of [
      ['volume', 'volume'],
      ['issue', 'number'],
      ['pages', 'pages'],
      ['publisher', 'publisher'],
      ['DOI', 'doi'],
      ['url', 'url'],
    ]) {
      if (fields[zf]) bibFields.push([bf, String(fields[zf])]);
    }
    const body = bibFields.map(([k, v]) => `  ${k} = {${v}}`).join(',\n');
    return `@${btype}{${citekey},\n${body}\n}`;
  }

  async exportCitations(itemKeys, format) {
    const fmt = ['bibtex', 'apa', 'ieee', 'gbt7714'].includes(format)
      ? format
      : this.settingsStore.current.defaultCitationFormat;
    const entries = [];
    const missing = [];
    for (const key of itemKeys) {
      const detail = await this.getItem(key);
      if (detail.error) {
        missing.push(key);
        continue;
      }
      entries.push(this.formatCitation(detail, fmt));
    }
    return {
      format: fmt,
      count: entries.length,
      missing,
      [fmt === 'bibtex' ? 'bibtex' : 'citations']: entries.join('\n\n'),
    };
  }

  // ---- Write gating & Zotero 10+ Local API / Web API v3 mutations ----

  assertWriteAllowed(permissionKey) {
    const s = this.settingsStore.current;
    if (s.accessMode !== 'read_write') {
      throw new Error(
        'Write rejected: Zotero plugin is currently in Read-Only mode. Open Zotero Settings (zotero_open_settings) to enable Read-Write mode.',
      );
    }
    if (!s.permissions[permissionKey]) {
      throw new Error(
        `Write rejected: granular permission "${permissionKey}" is disabled in Zotero Settings.`,
      );
    }
  }

  async resolveWriteBackend() {
    const s = this.settingsStore.current;
    const webReady = Boolean(s.webApiKey && (s.libraryType === 'group' ? s.groupId : s.webApiUserId));

    if (s.writeBackend === 'local_api') {
      const probe = await this.probeLocalApi();
      if (!probe.available) {
        throw new Error('Write rejected: writeBackend is "local_api", but Zotero desktop is not reachable.');
      }
      if (!probe.supportsWrite) {
        throw new Error(`Write rejected: Local API writes require Zotero 10+ (detected: ${probe.version || 'unknown'}).`);
      }
      if (!s.localApiKey) {
        throw new Error(
          'Write rejected: Local Zotero 10 is not authorized yet. Open Zotero Settings (zotero_open_settings) and click "Authorize Local Zotero 10".',
        );
      }
      return 'local_api';
    }

    if (s.writeBackend === 'web_api') {
      if (!webReady) {
        throw new Error(
          'Write rejected: writeBackend is "web_api", but Zotero Web API Key or User/Group ID is not configured in Zotero Settings.',
        );
      }
      return 'web_api';
    }

    // auto: prefer Zotero 10+ Local API when authorized & reachable, else Web API v3
    if (s.localApiKey) {
      const probe = await this.probeLocalApi();
      if (probe.available && probe.supportsWrite) {
        return 'local_api';
      }
    }
    if (webReady) {
      return 'web_api';
    }
    const probe = await this.probeLocalApi();
    if (probe.available && probe.supportsWrite) {
      throw new Error(
        `Write rejected: Zotero ${probe.version} supports direct local writes, but is not authorized yet. Open Zotero Settings (zotero_open_settings) and click "Authorize Local Zotero 10" (or configure a Zotero Web API Key).`,
      );
    }
    throw new Error(
      'Write rejected: neither Zotero 10+ Local API authorization nor Zotero Web API Key is configured. Open Zotero Settings (zotero_open_settings) to authorize local Zotero 10 or add a Web API Key.',
    );
  }

  async writeRequest(subPath, opts = {}, backendOverride = null) {
    const backend = backendOverride || (await this.resolveWriteBackend());
    const res =
      backend === 'local_api'
        ? await this.localApiWriteRequest(subPath, opts)
        : await this.webApiRequest(subPath, opts);
    return { backend, res };
  }

  async createItem({
    itemType = 'journalArticle',
    title,
    creators = [],
    date = '',
    publicationTitle = '',
    proceedingsTitle = '',
    bookTitle = '',
    repository = '',
    archiveID = '',
    volume = '',
    issue = '',
    pages = '',
    ISSN = '',
    ISBN = '',
    publisher = '',
    place = '',
    language = '',
    numPages = '',
    shortTitle = '',
    extra = '',
    DOI = '',
    url = '',
    abstractNote = '',
    tags = [],
    collections = [],
  }) {
    this.assertWriteAllowed('allowCreateItems');
    if (!title) throw new Error('title is required');
    const backend = await this.resolveWriteBackend();

    let itemPayload = { itemType };
    if (backend === 'web_api') {
      try {
        const tplRes = await fetchJson(`${WEB_API_ORIGIN}/items/new?itemType=${encodeURIComponent(itemType)}`, {
          headers: { 'Zotero-API-Version': '3', Accept: 'application/json' },
          timeoutMs: 6000,
        });
        if (tplRes.ok && tplRes.json) itemPayload = tplRes.json;
      } catch {}
    }

    itemPayload.itemType = itemType;
    itemPayload.title = title;
    if (Array.isArray(creators) && creators.length) {
      itemPayload.creators = creators.map((c) => {
        if (typeof c === 'string') {
          const parts = c.trim().split(/\s+/);
          const lastName = parts.pop() || c;
          const firstName = parts.join(' ');
          return { creatorType: 'author', firstName, lastName };
        }
        return {
          creatorType: c.creatorType || 'author',
          ...(c.name ? { name: c.name } : { firstName: c.firstName || '', lastName: c.lastName || '' }),
        };
      });
    }

    const typeAllowedFields = {
      journalArticle: new Set(['publicationTitle', 'volume', 'issue', 'pages', 'ISSN', 'DOI', 'language', 'shortTitle', 'extra']),
      conferencePaper: new Set(['proceedingsTitle', 'volume', 'pages', 'publisher', 'place', 'ISBN', 'DOI', 'language', 'shortTitle', 'extra']),
      preprint: new Set(['repository', 'archiveID', 'DOI', 'language', 'shortTitle', 'extra']),
      book: new Set(['volume', 'publisher', 'place', 'ISBN', 'numPages', 'language', 'shortTitle', 'extra']),
      bookSection: new Set(['bookTitle', 'volume', 'pages', 'publisher', 'place', 'ISBN', 'language', 'shortTitle', 'extra']),
      report: new Set(['pages', 'place', 'language', 'shortTitle', 'extra']),
      thesis: new Set(['place', 'numPages', 'language', 'shortTitle', 'extra']),
      webpage: new Set(['language', 'shortTitle', 'extra']),
    };
    const allowedSet = typeAllowedFields[itemType];
    const assignOptional = (field, val) => {
      if (val === undefined || val === null || val === '') return;
      if (backend === 'web_api') {
        if (field in itemPayload) itemPayload[field] = String(val);
      } else if (!allowedSet || allowedSet.has(field)) {
        itemPayload[field] = String(val);
      }
    };

    if (date) itemPayload.date = String(date);
    if (url) itemPayload.url = String(url);
    if (abstractNote) itemPayload.abstractNote = String(abstractNote);

    assignOptional('publicationTitle', publicationTitle);
    assignOptional('proceedingsTitle', proceedingsTitle || (itemType === 'conferencePaper' ? publicationTitle : ''));
    assignOptional('bookTitle', bookTitle || (itemType === 'bookSection' ? publicationTitle : ''));
    assignOptional('repository', repository || (itemType === 'preprint' ? publicationTitle : ''));
    assignOptional('archiveID', archiveID);
    assignOptional('volume', volume);
    assignOptional('issue', issue);
    assignOptional('pages', pages);
    assignOptional('ISSN', ISSN);
    assignOptional('ISBN', ISBN);
    assignOptional('publisher', publisher);
    assignOptional('place', place);
    assignOptional('language', language);
    assignOptional('numPages', numPages);
    assignOptional('shortTitle', shortTitle);
    assignOptional('extra', extra);
    assignOptional('DOI', DOI);

    if (Array.isArray(tags) && tags.length) itemPayload.tags = tags.map((t) => ({ tag: String(t) }));
    if (Array.isArray(collections) && collections.length) itemPayload.collections = collections;

    const { res } = await this.writeRequest('/items', { method: 'POST', body: [itemPayload] }, backend);
    const createdKey = res.json?.successful?.['0']?.key || res.json?.success?.['0'] || null;
    return {
      ok: true,
      backend,
      key: createdKey,
      ...(this.settingsStore.current.includeZoteroLinks && createdKey
        ? { zotero_uri: `zotero://select/library/items/${createdKey}` }
        : {}),
      response: res.json,
    };
  }

  _normalizeTitleForDup(title) {
    return String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
      .trim();
  }

  async findDuplicateItem(meta, parsed) {
    const s = this.settingsStore.current;
    const dataDir = this.getDataDir();
    const normDoi = String(meta?.DOI || (parsed?.type === 'doi' ? parsed.value : '') || '')
      .trim()
      .toLowerCase();
    const normIsbn = String(meta?.ISBN || (parsed?.type === 'isbn' ? parsed.value : '') || '')
      .replace(/[\s-]/g, '')
      .toUpperCase();
    const arxivToken = parsed?.type === 'arxiv' ? `arxiv:${String(parsed.baseId || parsed.value).toLowerCase()}` : '';
    const pmidToken = parsed?.type === 'pmid' ? `pmid: ${parsed.value}` : '';
    const normTitle = this._normalizeTitleForDup(meta?.title || '');

    if (fs.existsSync(path.join(dataDir, 'zotero.sqlite'))) {
      try {
        const hit = this.snapshot.withDb(dataDir, s.sqliteSnapshotTtlSeconds, (db) => {
          const candidates = [];
          if (normDoi) {
            const rows = db
              .prepare(
                `SELECT i.itemID, i.key
                 FROM items i
                 JOIN itemData id ON i.itemID = id.itemID
                 JOIN fields f ON id.fieldID = f.fieldID
                 JOIN itemDataValues idv ON id.valueID = idv.valueID
                 WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
                   AND f.fieldName = 'DOI'
                   AND lower(trim(idv.value)) = ?
                 LIMIT 1`,
              )
              .all(normDoi);
            if (rows.length) candidates.push({ id: rows[0].itemID, matched_by: 'DOI' });
          }
          if (!candidates.length && normIsbn) {
            const rows = db
              .prepare(
                `SELECT i.itemID, i.key
                 FROM items i
                 JOIN itemData id ON i.itemID = id.itemID
                 JOIN fields f ON id.fieldID = f.fieldID
                 JOIN itemDataValues idv ON id.valueID = idv.valueID
                 WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
                   AND f.fieldName = 'ISBN'
                   AND upper(replace(replace(idv.value, '-', ''), ' ', '')) = ?
                 LIMIT 1`,
              )
              .all(normIsbn);
            if (rows.length) candidates.push({ id: rows[0].itemID, matched_by: 'ISBN' });
          }
          if (!candidates.length && (arxivToken || pmidToken)) {
            const token = arxivToken || pmidToken;
            const rows = db
              .prepare(
                `SELECT i.itemID, i.key
                 FROM items i
                 JOIN itemData id ON i.itemID = id.itemID
                 JOIN fields f ON id.fieldID = f.fieldID
                 JOIN itemDataValues idv ON id.valueID = idv.valueID
                 WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
                   AND f.fieldName IN ('extra', 'archiveID', 'url')
                   AND lower(idv.value) LIKE ?
                 LIMIT 1`,
              )
              .all(`%${token}%`);
            if (rows.length) candidates.push({ id: rows[0].itemID, matched_by: parsed.type.toUpperCase() });
          }
          if (!candidates.length && normTitle) {
            const rows = db
              .prepare(
                `SELECT i.itemID, idv.value AS title
                 FROM items i
                 JOIN itemTypes it ON i.itemTypeID = it.itemTypeID
                 JOIN itemData id ON i.itemID = id.itemID
                 JOIN fields f ON id.fieldID = f.fieldID
                 JOIN itemDataValues idv ON id.valueID = idv.valueID
                 WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
                   AND it.typeName NOT IN ('attachment', 'note', 'annotation')
                   AND f.fieldName = 'title'
                   AND lower(idv.value) LIKE ?
                 LIMIT 10`,
              )
              .all(`%${String(meta.title).slice(0, 40).toLowerCase()}%`);
            for (const r of rows) {
              if (this._normalizeTitleForDup(r.title) === normTitle) {
                candidates.push({ id: r.itemID, matched_by: 'title' });
                break;
              }
            }
          }
          if (!candidates.length) return null;
          const loaded = this.sqliteLoadItems(db, [candidates[0].id]);
          if (!loaded.length) return null;
          return {
            matched_by: candidates[0].matched_by,
            item: loaded[0],
          };
        });
        if (hit) return hit;
      } catch {}
    }

    // Fallback search (e.g. Web API only mode)
    try {
      const q = meta?.DOI || parsed?.value || meta?.title;
      if (q) {
        const res = await this.search({ query: q, limit: 10 });
        for (const it of res.items || []) {
          if (normDoi && String(it.DOI || '').trim().toLowerCase() === normDoi) {
            return { matched_by: 'DOI', item: it };
          }
          if (normTitle && this._normalizeTitleForDup(it.title) === normTitle) {
            return { matched_by: 'title', item: it };
          }
        }
      }
    } catch {}
    return null;
  }

  async importByIdentifier({
    identifier = '',
    identifiers = [],
    tags = [],
    collections = [],
    collection_name = '',
    allow_duplicates = false,
    dry_run = false,
  } = {}) {
    const rawList = [];
    if (typeof identifier === 'string' && identifier.trim()) rawList.push(identifier.trim());
    if (Array.isArray(identifiers)) {
      for (const id of identifiers) {
        if (typeof id === 'string' && id.trim()) rawList.push(id.trim());
      }
    }
    const uniqueInputs = [...new Set(rawList)];
    if (!uniqueInputs.length) {
      throw new Error('Provide either "identifier" or a non-empty "identifiers" array.');
    }
    if (uniqueInputs.length > 20) {
      throw new Error('At most 20 identifiers can be imported in a single call.');
    }

    if (!dry_run) {
      this.assertWriteAllowed('allowCreateItems');
    }

    const targetCollections = Array.isArray(collections) ? [...collections] : [];
    let resolvedCollectionName = '';
    if (collection_name) {
      const cols = (await this.listCollections()).collections || [];
      const low = collection_name.toLowerCase();
      const exact = cols.filter((c) => c.name.toLowerCase() === low);
      const matches = exact.length ? exact : cols.filter((c) => c.name.toLowerCase().includes(low));
      if (!matches.length) {
        throw new Error(`No collection matching name: ${collection_name}`);
      }
      if (!targetCollections.includes(matches[0].key)) {
        targetCollections.push(matches[0].key);
      }
      resolvedCollectionName = matches[0].name;
    }

    const results = [];
    let importedCount = 0;
    let duplicateCount = 0;
    let failedCount = 0;

    for (const rawId of uniqueInputs) {
      try {
        const parsed = parseIdentifier(rawId);
        const meta = await resolveIdentifierMetadata(parsed);
        const dup = await this.findDuplicateItem(meta, parsed);

        if (dry_run) {
          results.push({
            identifier: rawId,
            identifier_type: parsed.type,
            status: 'preview',
            source: meta.source,
            duplicate: dup
              ? {
                  matched_by: dup.matched_by,
                  existing_key: dup.item.key,
                  existing_title: dup.item.title,
                  zotero_uri: dup.item.zotero_uri || `zotero://select/library/items/${dup.item.key}`,
                }
              : null,
            metadata: {
              ...meta,
              tags,
              collections: targetCollections,
            },
          });
          continue;
        }

        if (dup && !allow_duplicates) {
          duplicateCount++;
          results.push({
            identifier: rawId,
            identifier_type: parsed.type,
            status: 'duplicate',
            matched_by: dup.matched_by,
            existing_key: dup.item.key,
            existing_title: dup.item.title,
            zotero_uri: dup.item.zotero_uri || `zotero://select/library/items/${dup.item.key}`,
          });
          continue;
        }

        const created = await this.createItem({
          ...meta,
          tags,
          collections: targetCollections,
        });
        importedCount++;
        results.push({
          identifier: rawId,
          identifier_type: parsed.type,
          status: 'imported',
          source: meta.source,
          backend: created.backend,
          key: created.key,
          title: meta.title,
          itemType: meta.itemType,
          DOI: meta.DOI || '',
          zotero_uri: created.zotero_uri || (created.key ? `zotero://select/library/items/${created.key}` : undefined),
        });
      } catch (err) {
        failedCount++;
        results.push({
          identifier: rawId,
          status: 'failed',
          error: err?.message || String(err),
        });
      }
    }

    return {
      ok: failedCount < uniqueInputs.length,
      dry_run: Boolean(dry_run),
      ...(resolvedCollectionName ? { resolved_collection: resolvedCollectionName } : {}),
      total: uniqueInputs.length,
      imported: importedCount,
      duplicates: duplicateCount,
      failed: failedCount,
      results,
    };
  }

  async updateItem({ item_key, fields = {} }) {
    this.assertWriteAllowed('allowEditMetadata');
    if (!item_key) throw new Error('item_key is required');
    const backend = await this.resolveWriteBackend();
    const { res: cur } = await this.writeRequest(`/items/${encodeURIComponent(item_key)}`, { method: 'GET' }, backend);
    const version = cur.json?.version ?? cur.headers.get('Last-Modified-Version');
    if (version === undefined || version === null) {
      throw new Error(`Could not determine version for item ${item_key}`);
    }
    await this.writeRequest(
      `/items/${encodeURIComponent(item_key)}`,
      {
        method: 'PATCH',
        body: fields,
        headers: { 'If-Unmodified-Since-Version': String(version) },
      },
      backend,
    );
    return { ok: true, backend, key: item_key, updatedFields: Object.keys(fields) };
  }

  async addNote({ parent_item_key = '', note, tags = [] }) {
    this.assertWriteAllowed('allowManageNotes');
    if (!note) throw new Error('note content is required');
    const backend = await this.resolveWriteBackend();
    const htmlNote = note.trim().startsWith('<')
      ? note
      : `<p>${note.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '</p><p>')}</p>`;
    const payload = {
      itemType: 'note',
      note: htmlNote,
      tags: Array.isArray(tags) ? tags.map((t) => ({ tag: String(t) })) : [],
    };
    if (parent_item_key) payload.parentItem = parent_item_key;
    const { res } = await this.writeRequest('/items', { method: 'POST', body: [payload] }, backend);
    const createdKey = res.json?.successful?.['0']?.key || res.json?.success?.['0'] || null;
    return { ok: true, backend, key: createdKey, parent_item_key: parent_item_key || null };
  }

  async manageTagsAndCollections({ item_key = '', add_tags = [], remove_tags = [], add_to_collections = [], remove_from_collections = [], create_collection_name = '', parent_collection_key = '' }) {
    this.assertWriteAllowed('allowManageTagsAndCollections');
    const backend = await this.resolveWriteBackend();
    const result = { backend };
    if (create_collection_name) {
      const colPayload = {
        name: create_collection_name,
        ...(parent_collection_key ? { parentCollection: parent_collection_key } : {}),
      };
      const { res } = await this.writeRequest('/collections', { method: 'POST', body: [colPayload] }, backend);
      result.createdCollectionKey = res.json?.successful?.['0']?.key || res.json?.success?.['0'] || null;
    }
    if (item_key) {
      const { res: cur } = await this.writeRequest(`/items/${encodeURIComponent(item_key)}`, { method: 'GET' }, backend);
      const data = cur.json?.data || {};
      const version = cur.json?.version ?? cur.headers.get('Last-Modified-Version');
      const existingTags = new Set((data.tags || []).map((t) => t.tag));
      for (const t of add_tags) existingTags.add(String(t));
      for (const t of remove_tags) existingTags.delete(String(t));

      const existingCols = new Set(data.collections || []);
      for (const c of add_to_collections) existingCols.add(String(c));
      for (const c of remove_from_collections) existingCols.delete(String(c));

      await this.writeRequest(
        `/items/${encodeURIComponent(item_key)}`,
        {
          method: 'PATCH',
          body: {
            tags: Array.from(existingTags).map((tag) => ({ tag })),
            collections: Array.from(existingCols),
          },
          headers: { 'If-Unmodified-Since-Version': String(version) },
        },
        backend,
      );
      result.item_key = item_key;
      result.tags = Array.from(existingTags);
      result.collections = Array.from(existingCols);
    }
    return { ok: true, ...result };
  }

  async trashItem({ item_key }) {
    this.assertWriteAllowed('allowDeleteItems');
    if (!item_key) throw new Error('item_key is required');
    const backend = await this.resolveWriteBackend();
    const { res: cur } = await this.writeRequest(`/items/${encodeURIComponent(item_key)}`, { method: 'GET' }, backend);
    const version = cur.json?.version ?? cur.headers.get('Last-Modified-Version');
    await this.writeRequest(
      `/items/${encodeURIComponent(item_key)}`,
      {
        method: 'PATCH',
        body: { deleted: 1 },
        headers: { 'If-Unmodified-Since-Version': String(version) },
      },
      backend,
    );
    return { ok: true, backend, key: item_key, trashed: true };
  }

  async checkForUpdates({ force = false } = {}) {
    const now = Date.now();
    if (!force && this._updateCache && now - this._updateCacheAt < 5 * 60 * 1000) {
      return this._updateCache;
    }
    const checkedAt = new Date().toISOString();
    const ghHeaders = {
      Accept: 'application/vnd.github+json',
      'User-Agent': `agy-zotero/${SERVER_VERSION}`,
    };

    const buildComparison = (latestVersion, extra = {}) => {
      const cmp = compareSemver(latestVersion, SERVER_VERSION);
      const status = cmp > 0 ? 'update_available' : cmp === 0 ? 'up_to_date' : 'ahead_of_remote';
      const result = {
        ok: true,
        status,
        has_update: cmp > 0,
        current_version: SERVER_VERSION,
        latest_version: latestVersion,
        repo_url: GITHUB_REPO_URL,
        checked_at: checkedAt,
        ...extra,
      };
      if (cmp > 0) {
        result.update_hint =
          process.platform === 'win32'
            ? 'Run `git pull` in your agy-zotero folder and execute `.\\install.ps1`.'
            : 'Run `git pull` in your agy-zotero folder and execute `bash ./install.sh`.';
      }
      this._updateCache = result;
      this._updateCacheAt = now;
      return result;
    };

    try {
      const rel = await fetchJson(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
        headers: ghHeaders,
        timeoutMs: 6000,
      });
      if (rel.ok && rel.json?.tag_name) {
        const latest = String(rel.json.tag_name).replace(/^v/i, '');
        return buildComparison(latest, {
          source: 'github_release',
          release_name: rel.json.name || rel.json.tag_name,
          release_url: rel.json.html_url || `${GITHUB_REPO_URL}/releases`,
          published_at: rel.json.published_at || '',
          release_notes: String(rel.json.body || '').slice(0, 1200),
        });
      }
      if (rel.status && rel.status !== 404) {
        throw new Error(`GitHub Releases API returned HTTP ${rel.status}`);
      }

      const tagsRes = await fetchJson(`https://api.github.com/repos/${GITHUB_REPO}/tags?per_page=10`, {
        headers: ghHeaders,
        timeoutMs: 6000,
      });
      if (tagsRes.ok && Array.isArray(tagsRes.json) && tagsRes.json.length) {
        const semverTags = tagsRes.json
          .map((t) => String(t?.name || ''))
          .filter((name) => parseSemver(name) !== null)
          .sort((a, b) => compareSemver(b, a));
        if (semverTags.length) {
          const latest = semverTags[0].replace(/^v/i, '');
          return buildComparison(latest, {
            source: 'github_tag',
            release_name: semverTags[0],
            release_url: `${GITHUB_REPO_URL}/tags`,
          });
        }
      }

      const rawPlugin = await fetchJson(`https://raw.githubusercontent.com/${GITHUB_REPO}/main/plugin.json`, {
        headers: { Accept: 'application/json', 'User-Agent': `agy-zotero/${SERVER_VERSION}` },
        timeoutMs: 6000,
      });
      if (rawPlugin.ok && rawPlugin.json?.version) {
        return buildComparison(String(rawPlugin.json.version).trim(), {
          source: 'github_main_plugin_json',
          release_url: GITHUB_REPO_URL,
        });
      }

      const notPublished = {
        ok: true,
        status: 'not_published',
        has_update: false,
        current_version: SERVER_VERSION,
        latest_version: null,
        source: 'none',
        repo_url: GITHUB_REPO_URL,
        release_url: `${GITHUB_REPO_URL}/releases`,
        checked_at: checkedAt,
      };
      this._updateCache = notPublished;
      this._updateCacheAt = now;
      return notPublished;
    } catch (err) {
      return {
        ok: false,
        status: 'error',
        has_update: false,
        current_version: SERVER_VERSION,
        latest_version: null,
        repo_url: GITHUB_REPO_URL,
        release_url: `${GITHUB_REPO_URL}/releases`,
        error: String(err?.message || err),
        checked_at: checkedAt,
      };
    }
  }

  async testConnection({ localApiUrl = '', zoteroDataDir = '', webApiKey = '' } = {}) {
    const s = this.settingsStore.current;
    const probe = await this.probeLocalApi(localApiUrl || s.localApiUrl);
    const detectedDir = detectZoteroDataDir(zoteroDataDir || s.zoteroDataDir);
    const sqliteAvailable = fs.existsSync(path.join(detectedDir, 'zotero.sqlite'));
    const keyToTest = (webApiKey || s.webApiKey || '').trim();
    const webApi = keyToTest
      ? await verifyWebApiKey(keyToTest)
      : { valid: false, reasonCode: 'not_configured', reason: 'Not configured' };
    const status = await this.status();
    return {
      localApi: {
        available: probe.available,
        url: probe.url,
        version: probe.version,
        supportsWrite: probe.supportsWrite,
        serverId: probe.serverId,
        authorized: Boolean(s.localApiKey),
        remember: Boolean(s.localApiKey && s.localApiKeyRemember),
      },
      sqlite: { available: sqliteAvailable, dataDir: detectedDir },
      webApi,
      status,
    };
  }
}

const TOOLS = [
  {
    name: 'zotero_open_settings',
    title: 'Zotero Settings',
    description:
      'Open the interactive Zotero plugin Settings UI to configure Read-Only vs Read-Write mode, granular permissions, data directory, Web API key, and citation preferences.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: {
      ui: { resourceUri: SETTINGS_UI_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Zotero Settings', hideFloatingComposer: true },
          { type: 'global', title: 'Zotero Settings' },
        ],
      },
    },
  },
  {
    name: 'zotero_status',
    description: 'Check Zotero backend mode (local_api, sqlite_fallback, or web_api), accessMode, data directory, and library counts.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'zotero_search',
    description: 'Search papers in the Zotero library by keyword (title, author, abstract, DOI, journal, tags) with optional filters.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords' },
        item_type: { type: 'string', description: 'Optional Zotero itemType (e.g. journalArticle, preprint, conferencePaper, book)' },
        tag: { type: 'string', description: 'Optional tag substring filter' },
        collection_key: { type: 'string', description: 'Optional collection key to scope search' },
        limit: { type: 'integer', description: 'Max items to return (default from settings, max 100)' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_get_item',
    description: 'Get full metadata, abstract, tags, collections, child notes, PDF annotations, and attachment paths for a Zotero item key.',
    inputSchema: {
      type: 'object',
      properties: {
        item_key: { type: 'string', description: 'Zotero item key (e.g. ABCD1234)' },
      },
      required: ['item_key'],
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_list_collections',
    description: 'List all collections (folders) in the Zotero library with hierarchy and item counts.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'zotero_get_collection_items',
    description: 'List items in a specific Zotero collection by collection_key or collection_name.',
    inputSchema: {
      type: 'object',
      properties: {
        collection_key: { type: 'string', description: 'Collection key' },
        collection_name: { type: 'string', description: 'Collection name (exact or substring match)' },
        limit: { type: 'integer', description: 'Max items to return (default 30, max 100)', default: 30 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_list_tags',
    description: 'List tags in the Zotero library sorted by item count, with optional substring filter.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional tag substring filter' },
        limit: { type: 'integer', description: 'Max tags to return (default 50, max 200)', default: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_get_notes_and_annotations',
    description: 'Get notes and PDF highlights/annotations for a specific item_key, or search across all notes and annotations using query.',
    inputSchema: {
      type: 'object',
      properties: {
        item_key: { type: 'string', description: 'Optional parent item key' },
        query: { type: 'string', description: 'Optional search text across all notes and annotations' },
        limit: { type: 'integer', description: 'Max notes/annotations when searching globally (default 30)', default: 30 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_get_fulltext',
    description:
      'Retrieve full text of a paper or attachment from Zotero. Supports Zotero indexed full text, unindexed local PDF extraction fallback (both storage: and linked attachments:), character offset pagination, and page-range extraction.',
    inputSchema: {
      type: 'object',
      properties: {
        item_key: { type: 'string', description: 'Zotero item key or attachment key' },
        max_chars: { type: 'integer', description: 'Maximum characters to return (default from settings)' },
        offset: { type: 'integer', description: 'Character offset for reading subsequent chunks of long documents (default 0)', default: 0 },
        start_page: { type: 'integer', description: '1-based start page for PDF extraction mode' },
        end_page: { type: 'integer', description: '1-based end page for PDF extraction mode' },
        prefer_pdf_extraction: {
          type: 'boolean',
          description: 'Bypass Zotero cache and extract directly from the local PDF with page markers',
          default: false,
        },
      },
      required: ['item_key'],
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_recent_items',
    description: 'List the most recently added or modified items in the Zotero library.',
    inputSchema: {
      type: 'object',
      properties: {
        sort: { type: 'string', enum: ['dateAdded', 'dateModified'], default: 'dateAdded' },
        limit: { type: 'integer', description: 'Max items to return (default 15, max 100)', default: 15 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_export_bibtex',
    description: 'Export citations (BibTeX, APA, IEEE, or GB/T 7714) for one or more Zotero item keys.',
    inputSchema: {
      type: 'object',
      properties: {
        item_keys: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of Zotero item keys',
        },
        format: {
          type: 'string',
          enum: ['bibtex', 'apa', 'ieee', 'gbt7714'],
          description: 'Optional citation format (defaults to plugin settings)',
        },
      },
      required: ['item_keys'],
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_check_update',
    description: 'Check GitHub (RhLiu1999/agy-zotero) for newer releases or updates to the agy-zotero plugin.',
    inputSchema: {
      type: 'object',
      properties: {
        force: { type: 'boolean', description: 'Bypass 5-minute cache and check GitHub immediately', default: false },
      },
      additionalProperties: false,
    },
  },
  // ---- Write tools (gated by Read-Write mode + granular permissions) ----
  {
    name: 'zotero_create_item',
    description: 'Create a new Zotero item via Zotero 10+ Local API or Web API v3 (requires Read-Write mode and allowCreateItems).',
    inputSchema: {
      type: 'object',
      properties: {
        itemType: { type: 'string', default: 'journalArticle' },
        title: { type: 'string' },
        creators: { type: 'array', items: { type: ['string', 'object'] } },
        date: { type: 'string' },
        publicationTitle: { type: 'string' },
        proceedingsTitle: { type: 'string' },
        bookTitle: { type: 'string' },
        repository: { type: 'string' },
        archiveID: { type: 'string' },
        volume: { type: 'string' },
        issue: { type: 'string' },
        pages: { type: 'string' },
        ISSN: { type: 'string' },
        ISBN: { type: 'string' },
        publisher: { type: 'string' },
        place: { type: 'string' },
        language: { type: 'string' },
        numPages: { type: 'string' },
        shortTitle: { type: 'string' },
        extra: { type: 'string' },
        DOI: { type: 'string' },
        url: { type: 'string' },
        abstractNote: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        collections: { type: 'array', items: { type: 'string' } },
      },
      required: ['title'],
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_import_by_identifier',
    description:
      'Resolve scholarly metadata from DOI, arXiv ID, PMID, PMCID, or ISBN (single or batch up to 20), check for duplicates in Zotero, and optionally import into your library (requires Read-Write mode and allowCreateItems unless dry_run=true).',
    inputSchema: {
      type: 'object',
      properties: {
        identifier: { type: 'string', description: 'Single DOI, arXiv ID/URL, PMID, PMCID, or ISBN' },
        identifiers: {
          type: 'array',
          items: { type: 'string' },
          description: 'Batch list of identifiers (max 20)',
        },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tags to apply to imported items' },
        collections: { type: 'array', items: { type: 'string' }, description: 'Target Zotero collection keys' },
        collection_name: { type: 'string', description: 'Optional target collection name to resolve automatically' },
        allow_duplicates: { type: 'boolean', description: 'Import even if a matching item already exists', default: false },
        dry_run: { type: 'boolean', description: 'Only resolve metadata and check duplicates without writing to Zotero', default: false },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_update_item',
    description: 'Update metadata fields on an existing Zotero item via Zotero 10+ Local API or Web API v3 (requires Read-Write mode and allowEditMetadata).',
    inputSchema: {
      type: 'object',
      properties: {
        item_key: { type: 'string' },
        fields: { type: 'object', description: 'Key/value metadata fields to update' },
      },
      required: ['item_key', 'fields'],
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_add_note',
    description: 'Create a child or standalone note via Zotero 10+ Local API or Web API v3 (requires Read-Write mode and allowManageNotes).',
    inputSchema: {
      type: 'object',
      properties: {
        parent_item_key: { type: 'string', description: 'Optional parent Zotero item key' },
        note: { type: 'string', description: 'Note text or HTML' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['note'],
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_manage_tags_and_collections',
    description: 'Add/remove tags or collections on an item, or create a new collection via Zotero 10+ Local API or Web API v3 (requires Read-Write mode and allowManageTagsAndCollections).',
    inputSchema: {
      type: 'object',
      properties: {
        item_key: { type: 'string' },
        add_tags: { type: 'array', items: { type: 'string' } },
        remove_tags: { type: 'array', items: { type: 'string' } },
        add_to_collections: { type: 'array', items: { type: 'string' } },
        remove_from_collections: { type: 'array', items: { type: 'string' } },
        create_collection_name: { type: 'string' },
        parent_collection_key: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'zotero_trash_item',
    description: 'Move an item to Zotero Trash (soft delete) via Zotero 10+ Local API or Web API v3 (requires Read-Write mode and allowDeleteItems).',
    inputSchema: {
      type: 'object',
      properties: {
        item_key: { type: 'string' },
      },
      required: ['item_key'],
      additionalProperties: false,
    },
  },
  // ---- App-only tools for the Settings UI ----
  {
    name: 'zotero_app_get_settings',
    description: 'App-only tool: load full settings (with masked API keys) and live status.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'zotero_app_save_settings',
    description: 'App-only tool: persist updated plugin settings.',
    inputSchema: { type: 'object', additionalProperties: true },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'zotero_app_test_connection',
    description: 'App-only tool: test Local API, SQLite snapshot, and Web API v3 credentials.',
    inputSchema: { type: 'object', additionalProperties: true },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'zotero_app_authorize_local',
    description: 'App-only tool: request runtime write authorization from Zotero 10+ Local API (/api/local/authorize).',
    inputSchema: { type: 'object', additionalProperties: true },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'zotero_app_reset_settings',
    description: 'App-only tool: reset settings back to defaults.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'zotero_app_check_update',
    description: 'App-only tool: check GitHub for plugin updates.',
    inputSchema: { type: 'object', additionalProperties: true },
    _meta: { ui: { visibility: ['app'] } },
  },
];

async function buildAppSettingsPayload(service) {
  const s = service.settingsStore.current;
  const status = await service.status();
  return {
    pluginVersion: SERVER_VERSION,
    repoUrl: GITHUB_REPO_URL,
    settings: redactSettingsForModel(s),
    hasWebApiKey: Boolean(s.webApiKey),
    webApiKeyMasked: maskSecret(s.webApiKey),
    hasLocalApiKey: Boolean(s.localApiKey),
    localApiKeyMasked: maskSecret(s.localApiKey),
    localApiKeyRemember: Boolean(s.localApiKey && s.localApiKeyRemember),
    detectedDataDir: service.getDataDir(),
    status,
  };
}

async function dispatchTool(service, name, args) {
  switch (name) {
    case 'zotero_open_settings': {
      const s = service.settingsStore.current;
      const status = await service.status();
      return {
        status,
        settings: redactSettingsForModel(s),
        hasWebApiKey: Boolean(s.webApiKey),
        hasLocalApiKey: Boolean(s.localApiKey),
        detectedDataDir: service.getDataDir(),
        hint: 'Opened the Zotero Settings UI.',
      };
    }
    case 'zotero_status':
      return await service.status();
    case 'zotero_search':
      return await service.search(args || {});
    case 'zotero_get_item':
      return await service.getItem(args.item_key);
    case 'zotero_list_collections':
      return await service.listCollections();
    case 'zotero_get_collection_items':
      return await service.getCollectionItems(args || {});
    case 'zotero_list_tags':
      return await service.listTags(args || {});
    case 'zotero_get_notes_and_annotations':
      return await service.getNotesAndAnnotations(args || {});
    case 'zotero_get_fulltext':
      return await service.getFulltext(args.item_key, args || {});
    case 'zotero_recent_items':
      return await service.recentItems(args || {});
    case 'zotero_export_bibtex':
      return await service.exportCitations(args.item_keys || [], args.format);
    case 'zotero_check_update':
      return await service.checkForUpdates(args || {});
    case 'zotero_create_item':
      return await service.createItem(args || {});
    case 'zotero_import_by_identifier':
      return await service.importByIdentifier(args || {});
    case 'zotero_update_item':
      return await service.updateItem(args || {});
    case 'zotero_add_note':
      return await service.addNote(args || {});
    case 'zotero_manage_tags_and_collections':
      return await service.manageTagsAndCollections(args || {});
    case 'zotero_trash_item':
      return await service.trashItem(args || {});
    case 'zotero_app_get_settings':
      return await buildAppSettingsPayload(service);
    case 'zotero_app_save_settings': {
      service.settingsStore.update(args || {});
      return await buildAppSettingsPayload(service);
    }
    case 'zotero_app_test_connection':
      return await service.testConnection(args || {});
    case 'zotero_app_authorize_local': {
      const auth = await service.authorizeLocalApi(args || {});
      const payload = await buildAppSettingsPayload(service);
      return { ...payload, localAuthResult: auth };
    }
    case 'zotero_app_reset_settings': {
      service.settingsStore.reset();
      return await buildAppSettingsPayload(service);
    }
    case 'zotero_app_check_update':
      return await service.checkForUpdates({ force: args?.force !== false });
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function writeMessage(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function readSettingsHtml() {
  if (!fs.existsSync(SETTINGS_HTML_PATH)) {
    return '<!doctype html><html><body><p>Zotero settings UI bundle not found.</p></body></html>';
  }
  return fs.readFileSync(SETTINGS_HTML_PATH, 'utf8');
}

function main() {
  const dataDir = parseDataDirArg();
  const settingsStore = new SettingsStore(dataDir);
  const service = new ZoteroService(settingsStore);

  const cleanup = () => service.snapshot.cleanup();
  process.on('exit', cleanup);
  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let req;
    try {
      req = JSON.parse(trimmed);
    } catch {
      return;
    }

    const reqId = req.id;
    const method = req.method || '';
    const params = req.params || {};

    if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
      return;
    }

    try {
      if (method === 'initialize') {
        writeMessage({
          jsonrpc: '2.0',
          id: reqId,
          result: {
            protocolVersion: params.protocolVersion || PROTOCOL_VERSION,
            capabilities: { tools: {}, resources: {} },
            serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
          },
        });
      } else if (method === 'ping') {
        writeMessage({ jsonrpc: '2.0', id: reqId, result: {} });
      } else if (method === 'resources/list') {
        writeMessage({
          jsonrpc: '2.0',
          id: reqId,
          result: {
            resources: [
              {
                uri: SETTINGS_UI_URI,
                name: 'Zotero Settings',
                description: 'Interactive settings UI for the Zotero plugin',
                mimeType: 'text/html;profile=mcp-app',
                _meta: { ui: { prefersBorder: false } },
              },
            ],
          },
        });
      } else if (method === 'resources/read') {
        if (params.uri !== SETTINGS_UI_URI) {
          writeMessage({
            jsonrpc: '2.0',
            id: reqId,
            error: { code: -32602, message: `Unknown resource URI: ${params.uri}` },
          });
          return;
        }
        writeMessage({
          jsonrpc: '2.0',
          id: reqId,
          result: {
            contents: [
              {
                uri: SETTINGS_UI_URI,
                mimeType: 'text/html;profile=mcp-app',
                text: readSettingsHtml(),
                _meta: { ui: { prefersBorder: false } },
              },
            ],
          },
        });
      } else if (method === 'tools/list') {
        writeMessage({ jsonrpc: '2.0', id: reqId, result: { tools: TOOLS } });
      } else if (method === 'tools/call') {
        const toolName = params.name || '';
        const toolArgs = params.arguments || {};
        try {
          const result = await dispatchTool(service, toolName, toolArgs);
          writeMessage({
            jsonrpc: '2.0',
            id: reqId,
            result: {
              content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
              structuredContent: result,
              isError: false,
            },
          });
        } catch (err) {
          writeMessage({
            jsonrpc: '2.0',
            id: reqId,
            result: {
              content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }],
              isError: true,
            },
          });
        }
      } else if (reqId !== undefined && reqId !== null) {
        writeMessage({
          jsonrpc: '2.0',
          id: reqId,
          error: { code: -32601, message: `Method not found: ${method}` },
        });
      }
    } catch (err) {
      if (reqId !== undefined && reqId !== null) {
        writeMessage({
          jsonrpc: '2.0',
          id: reqId,
          error: { code: -32603, message: err?.message || String(err) },
        });
      }
    }
  });
}

main();
