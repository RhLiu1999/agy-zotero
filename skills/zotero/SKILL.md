---
name: zotero
description: Search and inspect the user's local Zotero reference library, collections, tags, notes, PDF annotations, full text, export citations, and optionally manage items/notes/tags via Zotero 10+ Local API or Zotero Web API v3. Includes an interactive Settings UI (zotero_open_settings). Use whenever the user asks about papers, notes, highlights, collections, citations, BibTeX, or configuring Zotero access permissions.
---

# Zotero Local Library Skill

Use the `zotero_local` MCP server tools (prefixed with `zotero_`) to interact with the user's Zotero library.

## How Backends & Permissions Work

1. **Read Backends (`auto` by default)**:
   - **Zotero 7+/10+ Local API** (`http://127.0.0.1:23119/api/users/0/...`) when Zotero is running with Local API enabled.
   - **Read-only SQLite snapshot fallback**: auto-detects the Zotero data directory from `prefs.js` (or `ZOTERO_DATA_DIR` / Settings UI override) and copies `zotero.sqlite` to a temporary directory before reading so it never locks or modifies the live database.
   - **Zotero Web API v3** (`https://api.zotero.org`) when configured and selected.
2. **Access Mode (`read_only` by default) & Write Backends (`auto` by default)**:
   - All write tools are **blocked by default** until the user enables **Read-Write** mode in **Zotero Settings** (`zotero_open_settings`).
   - **Zotero 10+ Local API writes (Offline & Cloud-free)**: On Zotero 10+, the user can click **Authorize Local Zotero 10** inside the Settings UI and approve Zotero's desktop popup to allow local `POST`/`PATCH`/`DELETE` writes directly without needing a Web API Key.
   - **Zotero Web API v3 writes**: Supported on all Zotero versions once a Web API Key and User/Group ID are saved in the Settings UI.

## Available MCP Tools

### Settings UI
- `zotero_open_settings`: Open the interactive **Zotero Settings** panel to configure Read-Only vs Read-Write mode, Zotero 10+ local write authorization, granular write permissions, read/write backend priority, data directory, Web API Key/User ID, search limits, full-text limits, and citation format.

### Read Tools (Always Available)
- `zotero_status`: Check active backend mode, Zotero version (`zotero_version`), `local_api_supports_write`, `accessMode`, permissions, detected data directory, and library counts.
- `zotero_search`: Search library items by keyword (`query`), `item_type`, `tag`, `collection_key`, and `limit`.
- `zotero_get_item`: Fetch full metadata, abstract, tags, collections, child notes, PDF annotations, and attachment paths for an `item_key`.
- `zotero_list_collections`: List all collections with hierarchy and item counts.
- `zotero_get_collection_items`: List items inside a collection by `collection_key` or `collection_name`.
- `zotero_list_tags`: List tags sorted by item count (supports `query` filter).
- `zotero_get_notes_and_annotations`: Get notes and PDF annotations for an `item_key`, or search across all notes and annotations with `query`.
- `zotero_get_fulltext`: Retrieve full text for a paper or attachment (`item_key`), with `max_chars`, `offset` character pagination, `start_page`/`end_page` page-range extraction, and automatic local PDF extraction fallback (both `storage:` and linked `attachments:` files) when unindexed.
- `zotero_recent_items`: List the most recently added or modified items.
- `zotero_export_bibtex`: Export formatted citations (`bibtex`, `apa`, `ieee`, or `gbt7714`) for one or more `item_keys`.
- `zotero_check_update`: Check GitHub (`RhLiu1999/agy-zotero`) for newer plugin releases.

### Write Tools (Require Read-Write Mode + Granular Permission + Local Zotero 10 Auth or Web API v3)
- `zotero_create_item`: Create a new Zotero item (`allowCreateItems`).
- `zotero_import_by_identifier`: Resolve metadata from DOI, arXiv ID/URL, PMID, PMCID, or ISBN (single or batch up to 20), check for duplicates, and import (`allowCreateItems`, or `dry_run=true` for read-only preview).
- `zotero_update_item`: Update metadata fields on an existing item (`allowEditMetadata`).
- `zotero_add_note`: Add a child or standalone note (`allowManageNotes`).
- `zotero_manage_tags_and_collections`: Add/remove tags, organize item collections, or create new collections (`allowManageTagsAndCollections`).
- `zotero_trash_item`: Move an item to Zotero Trash (`allowDeleteItems`, off by default).

## Recommended Workflow

1. For literature discovery, start with `zotero_search` or `zotero_list_collections` + `zotero_get_collection_items`.
2. Drill into papers with `zotero_get_item`, prioritizing the user's own notes and PDF annotations before calling `zotero_get_fulltext`.
3. For long papers, paginate `zotero_get_fulltext` using `next_offset` (`offset`) or read specific sections with `start_page`/`end_page`. If `zotero_get_fulltext` returns `is_scanned_pdf: true` or a `pdf_path` with `file_exists: true` when extraction fails, use `read_file` on `pdf_path` directly to inspect the PDF visually.
4. Use `zotero_import_by_identifier` when the user wants to add papers by DOI, arXiv, PMID, PMCID, or ISBN (supports `dry_run: true` preview before writing).
5. Use `zotero_export_bibtex` for citations (`bibtex`, `apa`, `ieee`, `gbt7714`).
6. Include `zotero://select/library/items/<key>` links when presenting items so the user can jump straight to them in Zotero.
7. If a write tool is requested while in Read-Only mode or before write authorization is configured, call `zotero_open_settings` so the user can authorize Zotero 10 locally or enter a Web API Key privately in the UI.
