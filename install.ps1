# RFSMatrix installer for OpenCode on Windows (x64 and ARM64).
# The plugin is pure JavaScript, so the same files run on both architectures.
$ErrorActionPreference = "Stop"

$arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
if (-not $arch) { $arch = $env:PROCESSOR_ARCHITECTURE }
Write-Host "RFSMatrix installer — detected architecture: $arch"

$root = $PSScriptRoot
$config = Join-Path $env:USERPROFILE ".config\opencode"
$pluginDir = Join-Path $config "plugins\matrix"
$themeDir = Join-Path $config "themes"

New-Item -ItemType Directory -Force -Path $pluginDir | Out-Null
New-Item -ItemType Directory -Force -Path $themeDir | Out-Null

Copy-Item -Force (Join-Path $root "plugin\tui.js") (Join-Path $pluginDir "tui.js")
Copy-Item -Force (Join-Path $root "plugin\index.js") (Join-Path $pluginDir "index.js")
Copy-Item -Force (Join-Path $root "themes\matrix-rain.json") (Join-Path $themeDir "matrix-rain.json")

Write-Host "Installed plugin to $pluginDir"
Write-Host "Installed theme to $themeDir"
Write-Host "Pure JavaScript — no separate x64 or ARM64 build is required."
Write-Host "Restart OpenCode, then turn Matrix mode on with /matrix or Ctrl+X then K."
