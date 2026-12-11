$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "extensions"
$dest = Join-Path $HOME ".omp/agent/extensions"

New-Item -ItemType Directory -Force -Path $dest | Out-Null

$files = @(
    "omp-slash-zh.ts",
    "omp-slash-zh.settings.json",
    "omp-slash-zh.settings-extra.json",
    "omp-slash-zh.models.json",
    "omp-slash-zh.agents.json",
    "omp-slash-zh.agent-activity.json"
)

foreach ($file in $files) {
    Copy-Item (Join-Path $src $file) (Join-Path $dest $file) -Force
    Write-Host "installed $file"
}

Write-Host ""
Write-Host "Restart Tern or your omp session, then run /slash-zh to verify."
