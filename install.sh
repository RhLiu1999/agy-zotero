#!/usr/bin/env bash
set -euo pipefail

SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${HOME}/.gemini/config/plugins/zotero"
RUNTIME_ITEMS=(
  "plugin.json"
  "mcp_config.json"
  "README.md"
  "LICENSE"
  "assets"
  "rules"
  "scripts"
  "skills"
  "ui"
)

if [ -L "${TARGET_DIR}" ]; then
  rm -f "${TARGET_DIR}"
elif [ -d "${TARGET_DIR}" ]; then
  rm -rf "${TARGET_DIR}"
fi

mkdir -p "${TARGET_DIR}"

for item in "${RUNTIME_ITEMS[@]}"; do
  if [ -e "${SOURCE_DIR}/${item}" ]; then
    cp -R "${SOURCE_DIR}/${item}" "${TARGET_DIR}/"
  fi
done

echo "Installed Antigravity Zotero plugin to: ${TARGET_DIR}"
echo "Antigravity discovers it automatically (refresh MCP server 'zotero_zotero_local' if already running)."
