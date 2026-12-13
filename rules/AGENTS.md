# Zotero Plugin Rules

- When referencing papers from the user's Zotero library, include the Zotero item key and clickable `zotero://select/library/items/<key>` link when helpful.
- Never write to or lock the user's `zotero.sqlite` directly; always use the `zotero_local` MCP tools (which prefer Zotero Local API, fall back to a temporary read-only SQLite snapshot for reads, and route allowed writes through Zotero 10+ Local API or Zotero Web API v3).
- Never ask the user to paste their Zotero Web API Key into chat; instruct them to authorize Zotero 10 locally or save their Web API Key privately inside the Zotero Settings UI (`zotero_open_settings`).
- Respect Read-Only mode and granular permissions; always confirm with the user before performing bulk edits or destructive actions such as `zotero_trash_item`.
- When citing or summarizing a paper from Zotero, distinguish between metadata/abstract, user notes/annotations, and extracted full text.
