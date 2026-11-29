#!/usr/bin/env bash
# RFSMatrix installer for OpenCode on Linux and macOS.
# The plugin is pure JavaScript, so no native build is required.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
ARCH="$(uname -m)"
echo "RFSMatrix installer — detected architecture: $ARCH"

CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
PLUGIN_DIR="$CONFIG/plugins/matrix"
THEME_DIR="$CONFIG/themes"

mkdir -p "$PLUGIN_DIR" "$THEME_DIR"
cp "$ROOT/plugin/tui.js" "$PLUGIN_DIR/tui.js"
cp "$ROOT/plugin/index.js" "$PLUGIN_DIR/index.js"
cp "$ROOT/themes/matrix-rain.json" "$THEME_DIR/matrix-rain.json"

echo "Installed plugin to $PLUGIN_DIR"
echo "Installed theme to $THEME_DIR"
echo "Pure JavaScript — no native build is required."
echo "Restart OpenCode, then turn Matrix mode on with /matrix or Ctrl+X then K."
