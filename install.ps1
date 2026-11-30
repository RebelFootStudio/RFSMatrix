# RFSMatrix installer for OpenCode on Windows (x64 and ARM64).
# The plugin is pure JavaScript, so the same files run on both architectures.
$ErrorActionPreference = "Stop"

$arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
if (-not $arch) { $arch = $env:PROCESSOR_ARCHITECTURE }
Write-Host "RFSMatrix installer - detected architecture: $arch"

$root = $PSScriptRoot
$configHome = if ($env:XDG_CONFIG_HOME) { $env:XDG_CONFIG_HOME } else { Join-Path $env:USERPROFILE ".config" }
$config = Join-Path $configHome "opencode"
$pluginDir = Join-Path $config "plugins\matrix"
$themeDir = Join-Path $config "themes"

New-Item -ItemType Directory -Force -Path $pluginDir | Out-Null
New-Item -ItemType Directory -Force -Path $themeDir | Out-Null

Copy-Item -Force (Join-Path $root "plugin\tui.js") (Join-Path $pluginDir "tui.js")
Copy-Item -Force (Join-Path $root "plugin\index.js") (Join-Path $pluginDir "index.js")
Copy-Item -Force (Join-Path $root "themes\matrix-rain.json") (Join-Path $themeDir "matrix-rain.json")

# cli.json is not created here: OpenCode moves older settings (tui.json, kv.json) into cli.json
# only while cli.json does not exist yet. The plugin creates or edits cli.json when Matrix mode is turned on.
$defaultConfig = Join-Path $env:USERPROFILE ".config\opencode"
if ($env:XDG_CONFIG_HOME -and ($defaultConfig -ne $config) -and (Test-Path -LiteralPath (Join-Path $defaultConfig "plugins\matrix"))) {
  Write-Host "Note: an older copy of the plugin is also in $defaultConfig\plugins\matrix (XDG_CONFIG_HOME points to $configHome)."
}

Write-Host "Installed plugin to $pluginDir"
Write-Host "Installed theme to $themeDir"
Write-Host "Pure JavaScript - no separate x64 or ARM64 build is required."
Write-Host "Restart OpenCode, then turn Matrix mode on with /matrix or Ctrl+X then K."
