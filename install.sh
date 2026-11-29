#!/usr/bin/env bash
# RFSMatrix installer for OpenCode on Linux and macOS.
# The plugin is pure JavaScript, so no native build is required.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
ARCH="$(uname -m)"
echo "RFSMatrix installer - detected architecture: $ARCH"

CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
PLUGIN_DIR="$CONFIG/plugins/matrix"
THEME_DIR="$CONFIG/themes"

mkdir -p "$PLUGIN_DIR" "$THEME_DIR"
cp "$ROOT/plugin/tui.js" "$PLUGIN_DIR/tui.js"
cp "$ROOT/plugin/index.js" "$PLUGIN_DIR/index.js"
cp "$ROOT/themes/matrix-rain.json" "$THEME_DIR/matrix-rain.json"

# cli.json: create a minimal one only when it is missing (never touch existing settings).
# The plugin switches the theme in it when Matrix mode is turned on and restores the previous theme when it is turned off.
CLI_JSON="$CONFIG/cli.json"
if [ ! -e "$CLI_JSON" ]; then
  printf '{\n  "$schema": "https://opencode.ai/v2/cli.json"\n}\n' > "$CLI_JSON"
  echo "Created $CLI_JSON"
else
  echo "Kept existing $CLI_JSON"
fi

echo "Installed plugin to $PLUGIN_DIR"
echo "Installed theme to $THEME_DIR"
echo "Pure JavaScript - no native build is required."
echo "Restart OpenCode, then turn Matrix mode on with /matrix or Ctrl+X then K."
