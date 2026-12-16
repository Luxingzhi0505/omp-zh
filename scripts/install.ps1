$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "extensions"
$homeDir = if ($env:HOME) { $env:HOME } elseif ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
$agent = Join-Path $homeDir ".omp/agent"
$dest = Join-Path $agent "extensions"
$legacy = Join-Path $dest "omp-slash-zh.ts"
$backup = Join-Path $agent "omp-slash-zh.ts.disabled"

New-Item -ItemType Directory -Force -Path $dest | Out-Null

if (Test-Path -LiteralPath $legacy) {
    if (!(Test-Path -LiteralPath $legacy -PathType Leaf) -or (Test-Path -LiteralPath $backup)) {
        throw "Move $legacy out of the extensions directory before installing."
    }
}

$files = @(
    "omp-zh.ts",
    "omp-zh.settings.json",
    "omp-zh.settings-extra.json",
    "omp-zh.models.json",
    "omp-zh.agents.json",
    "omp-zh.agent-activity.json"
)

New-Item -ItemType Directory -Force -Path (Join-Path $dest "omp-zh") | Out-Null
Copy-Item (Join-Path $src "omp-zh/pending-native.ts") (Join-Path $dest "omp-zh/pending-native.ts") -Force
Copy-Item (Join-Path $src "omp-zh/usage.ts") (Join-Path $dest "omp-zh/usage.ts") -Force

foreach ($file in $files) {
    Copy-Item (Join-Path $src $file) (Join-Path $dest $file) -Force
    Write-Host "installed $file"
}

if (Test-Path -LiteralPath $legacy -PathType Leaf) {
    Move-Item -LiteralPath $legacy -Destination $backup
    Write-Host "Backed up the previous extension at $backup"
}

Write-Host ""
Write-Host "Restart Tern or your omp session, then run /omp-zh to verify."
