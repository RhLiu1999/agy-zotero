$ErrorActionPreference = 'Stop'

$SourceDir = $PSScriptRoot
$TargetDir = Join-Path $env:USERPROFILE '.gemini\config\plugins\zotero'
$RuntimeItems = @(
  'plugin.json',
  'mcp_config.json',
  'README.md',
  'LICENSE',
  'assets',
  'rules',
  'scripts',
  'skills',
  'ui'
)

if (Test-Path -LiteralPath $TargetDir) {
  $item = Get-Item -LiteralPath $TargetDir -Force
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    cmd /c rmdir "$TargetDir" | Out-Null
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
  } else {
    Get-ChildItem -LiteralPath $TargetDir -Force | Remove-Item -Recurse -Force
  }
} else {
  New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
}

foreach ($name in $RuntimeItems) {
  $src = Join-Path $SourceDir $name
  if (Test-Path -LiteralPath $src) {
    Copy-Item -LiteralPath $src -Destination $TargetDir -Recurse -Force
  }
}

Write-Host "Installed Antigravity Zotero plugin to: $TargetDir" -ForegroundColor Green
Write-Host "Antigravity discovers it automatically (refresh MCP server 'zotero_zotero_local' if already running)."
