# Zotero Plugin for Antigravity (`agy-zotero`)

[中文](#中文说明) | [English](#english)

---

## 中文说明

一个**零第三方依赖、跨平台开箱即用**的 Google Antigravity Zotero 插件，直接由 Antigravity 内置的 `agy-node`（Node.js 24+ 原生 `node:sqlite` 与 `fetch`）驱动——**用户无需安装 Python、`uv` 或 `npm install`**。

### 核心特性

- **零依赖跨平台**：Windows / macOS / Linux 通用，下载放入 Antigravity 插件目录即可直接使用。
- **三后端智能读取 + 双通道安全写入**：
  1. **Zotero 7+/10+ Local API**：Zotero 运行时实时读取 `http://127.0.0.1:23119/api/users/0/`；若检测到 **Zotero 10+**，在设置界面点击一次「申请本地 Zotero 10 写授权」并在桌面弹窗确认后，即可**纯本地离线写入**（无需云端 API Key）。
  2. **只读 SQLite 快照回退**：Zotero 未打开时，自动读取 `prefs.js` 中的 `extensions.zotero.dataDir`（也支持手动指定或 `ZOTERO_DATA_DIR`），将 `zotero.sqlite` 及其 WAL 复制到临时目录后只读查询，**绝不锁库、绝不修改原数据库**。
  3. **Zotero Web API v3**：支持云端只读，以及在 Zotero 7–9 或 Zotero 未打开时作为写入回退通道。
- **三层全文兜底读取与分页**：`zotero_get_fulltext` 优先读取 Zotero 已建索引缓存，未索引时自动回退本地 PDF 抽取（支持 `pdftotext` 与内置预打包零依赖纯 JS 解析器，自动缓存，并支持 `storage:` 与 `attachments:` 链接附件），支持 `offset` 与 `start_page`/`end_page` 分页；遇到纯扫描版 PDF 时会返回 `is_scanned_pdf: true` 与 `pdf_path` 供助手多模态直接阅读。
- **标识符一键入库与去重**：`zotero_import_by_identifier` 支持通过 **DOI、arXiv ID/URL、PMID、PMCID、ISBN**（单条或最多 20 条批量）自动拉取元数据、入库前自动去重，并支持 `dry_run` 预览与指定合集/标签。
- **交互式设置界面（MCP App UI）**：内置中英双语可视化设置面板，支持：
  - **实时状态诊断与检查更新**：查看当前激活后端、Zotero 版本、本地写授权状态、文献库统计、各后端连通性测试，以及一键检查 GitHub（`RhLiu1999/agy-zotero`）最新版本；
  - **只读 / 读写安全开关**：默认 **只读模式（Read-Only）**；开启 **读写模式（Read-Write）** 后可精细控制 5 项权限（新建条目、编辑元数据、添加笔记、管理标签/合集、移入回收站），写入自动优先走已授权的 Zotero 10+ 本地 API，或回退到 Web API v3；
  - **密钥安全隔离**：本地写密钥与 Zotero Web API Key 均仅保存在本地 `plugin_data/settings.json`，不会回显给对话模型，也不会出现在聊天记录中；
  - **检索、全文与引用偏好**：自定义默认检索条数、全文截断字符数、摘要开关、`zotero://` 跳转链接以及默认引用格式（`BibTeX` / `APA` / `IEEE` / `GB/T 7714`）。

### 安装方法

1. 克隆或下载本仓库后，运行内置安装脚本（自动将插件文件标准安装到 Antigravity 插件目录）：
   - **Windows (PowerShell)**:
     ```powershell
     .\install.ps1
     ```
   - **macOS / Linux**:
     ```bash
     bash ./install.sh
     ```
   - 或手动复制到：
     - **Windows**: `%USERPROFILE%\.gemini\config\plugins\zotero`
     - **macOS / Linux**: `~/.gemini/config/plugins/zotero`
2. Antigravity 会自动发现并加载插件（无需重启；如已运行旧版，可在 **MCP Servers** 设置中刷新 `zotero_zotero_local`）。

### 如何打开 Zotero 设置面板

你可以通过任意一种方式打开可视化设置界面：
1. **在对话中直接让助手打开**：例如发送 *“打开 Zotero 设置”*（助手会调用 `zotero_open_settings`）；
2. **侧边辅助栏 `+` 菜单**：点击右侧栏 `+` 号选择 **Zotero Settings**；
3. **左侧边栏全局入口**：直接点击左侧栏 **Zotero Settings** 图标。

### 内置 MCP 工具清单（共 18 个对外工具）

| 分类 | 工具名 | 说明 |
| :--- | :--- | :--- |
| 设置 | `zotero_open_settings` | 打开交互式 Zotero 设置面板 |
| 读取 | `zotero_status` | 查看后端模式、权限状态、数据目录与文献库统计 |
| 读取 | `zotero_search` | 按关键词、文献类型、标签、合集检索文献 |
| 读取 | `zotero_get_item` | 获取单篇文献的元数据、摘要、笔记、PDF 批注与附件路径 |
| 读取 | `zotero_list_collections` | 列出所有合集及层级计数 |
| 读取 | `zotero_get_collection_items` | 按合集 Key 或名称列出文献 |
| 读取 | `zotero_list_tags` | 列出或搜索标签 |
| 读取 | `zotero_get_notes_and_annotations` | 获取单篇文献或全局检索笔记与 PDF 批注 |
| 读取 | `zotero_get_fulltext` | 读取全文（支持 Zotero 索引缓存、未索引 PDF 抽取兜底、`offset` 与 `start_page`/`end_page` 分页） |
| 读取 | `zotero_recent_items` | 查看最近添加或修改的文献 |
| 读取 | `zotero_export_bibtex` | 导出 `BibTeX` / `APA` / `IEEE` / `GB/T 7714` 引用 |
| 工具 | `zotero_check_update` | 检查 GitHub（`RhLiu1999/agy-zotero`）是否有新版本发布 |
| 写入 | `zotero_create_item` | 新建条目（需开启读写模式 + `allowCreateItems`） |
| 写入 | `zotero_import_by_identifier` | 通过 DOI / arXiv / PMID / PMCID / ISBN 单条或批量导入并自动去重（`dry_run=true` 可只读预览） |
| 写入 | `zotero_update_item` | 更新元数据（需开启读写模式 + `allowEditMetadata`） |
| 写入 | `zotero_add_note` | 添加笔记（需开启读写模式 + `allowManageNotes`） |
| 写入 | `zotero_manage_tags_and_collections` | 管理标签、合集归属或新建合集（需开启读写模式 + `allowManageTagsAndCollections`） |
| 写入 | `zotero_trash_item` | 将条目移入 Zotero 回收站（需开启读写模式 + `allowDeleteItems`，默认关闭） |

*(另有 6 个仅设置界面内部使用的 `zotero_app_*` 工具，对模型不可见。)*

### 开发者重新构建前端与预打包依赖

普通用户直接使用仓库内预打包好的单文件 [ui/settings.html](ui/settings.html) 与 [scripts/pdf_extractor.mjs](scripts/pdf_extractor.mjs) 即可。如果你修改了 `ui-src/` 中的源码，可执行：

```bash
cd ui-src
npm install
npm run build
```

---

## English

A **zero-dependency, cross-platform** Zotero plugin for Google Antigravity, powered directly by Antigravity's built-in `agy-node` (Node.js 24+ with native `node:sqlite` and `fetch`). **End users do not need Python, `uv`, or `npm install`.**

### Highlights

- **Zero Runtime Dependencies**: Drop the folder into `~/.gemini/config/plugins/zotero` and it works on Windows, macOS, and Linux.
- **3-Tier Read + Dual-Path Safe Write Architecture**:
  1. **Zotero 7+/10+ Local API**: live reads via `http://127.0.0.1:23119/api/users/0/`. On **Zotero 10+**, click **"Authorize Local Zotero 10"** in the Settings UI and approve Zotero's desktop popup for **100% offline local writes**—no Web API key required.
  2. **Read-Only SQLite Snapshot Fallback**: auto-detects `extensions.zotero.dataDir` from Zotero `prefs.js` (or `ZOTERO_DATA_DIR` / Settings UI override) and copies `zotero.sqlite` to a temporary snapshot—never locking or mutating your live database.
  3. **Zotero Web API v3**: optional cloud reads and fallback write path for Zotero 7–9 or when desktop Zotero is closed.
- **3-Tier Unindexed PDF Fallback & Pagination**: `zotero_get_fulltext` checks Zotero's indexed fulltext first, then falls back to local PDF extraction (`pdftotext` or a pre-bundled zero-dependency pure-JS extractor with local disk caching), supporting both `storage:` and linked `attachments:` folders, `offset` / `start_page` / `end_page` pagination, and returning `is_scanned_pdf: true` + `pdf_path` for multimodal inspection of scanned PDFs.
- **One-Click Identifier Import & Deduplication**: `zotero_import_by_identifier` resolves metadata from **DOI, arXiv ID/URL, PMID, PMCID, or ISBN** (single or batch up to 20), checks your library for duplicates, and supports `dry_run` preview and collection/tag assignment.
- **Interactive Settings UI (MCP App)**:
  - **Live Diagnostics & Update Checker**: backend status, detected Zotero version, local write authorization status, library statistics, connection tester (`Local API`, `SQLite`, `Web API v3`), and one-click GitHub update check (`RhLiu1999/agy-zotero`).
  - **Read-Only by Default + Granular Write Controls**: toggle `Read-Only` vs `Read-Write`, choose preferred write backend (`auto` / `local_api` / `web_api`), and individually control item creation, metadata editing, note creation, tag/collection organization, and soft-delete to Trash.
  - **Secret Isolation**: both the Zotero 10 local key and Web API Key are saved locally under `${PLUGIN_DATA}/settings.json` and redacted from all model-visible tool outputs.
  - **Search, Full-Text & Citation Preferences**: configure default search limit, max full-text characters, abstract snippets, `zotero://select/...` links, and default citation style (`BibTeX`, `APA`, `IEEE`, `GB/T 7714`).

### Installation

Clone or download this repository, then run the included installer to perform a standard installation into your Antigravity plugins directory:

- **Windows (PowerShell)**:
  ```powershell
  .\install.ps1
  ```
- **macOS / Linux**:
  ```bash
  bash ./install.sh
  ```

Or manually copy the runtime files (`plugin.json`, `mcp_config.json`, `README.md`, `LICENSE`, `assets/`, `rules/`, `scripts/`, `skills/`, `ui/`) to:
- **Windows**: `%USERPROFILE%\.gemini\config\plugins\zotero`
- **macOS / Linux**: `~/.gemini/config/plugins/zotero`

Antigravity automatically discovers plugins in that directory.

### Opening the Settings UI

- Ask in chat: *"Open Zotero settings"* (`zotero_open_settings`)
- Side pane `+` menu → **Zotero Settings**
- Left sidebar → **Zotero Settings**

### Rebuilding Bundles (Developers)

`ui/settings.html` and `scripts/pdf_extractor.mjs` are pre-bundled as self-contained files. To rebuild both after editing `ui-src/`:

```bash
cd ui-src
npm install
npm run build
```

### License

MIT
