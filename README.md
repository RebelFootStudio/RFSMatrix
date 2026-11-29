# RFSMatrix

Matrix style extension for OpenCode

A Matrix-rain TUI plugin for [OpenCode](https://opencode.ai). When it is on, the agent chat fills with animated green rain, while thinking, answers, and tools stay readable on top of it.

The same files run on Windows x64, Windows ARM64, Linux, and macOS — the plugin is pure JavaScript, with no native build.

## Features

- Matrix rain in the **chat area only** (katakana and digits, black background, about 12 fps)
- Readable green **thinking** lines prefixed with `≋` (muted green, italic)
- Readable green **answers** prefixed with `»` (bright green, bold)
- Tools in teal-green; errors in red
- Code blocks, `write` contents, and `edit`/patch diffs use **standard OpenCode syntax colors on black**
- Long messages keep OpenCode formatting: headings, lists, paragraphs, and indented wrapping
- The right-hand panel, the terminal, the prompt, and the status bar use the dark-green `#020a03` background **without rain**; only the chat area is black with rain
- Once a minute the rain draws a large bare left or right foot imprint (they alternate; the original v1.0.0 sole shape with five separate toes, scaled to most of the chat height and never below one third) at a random spot inside the chat area — never clipped by the window edge, the side panel, or the terminal, and drawn only into the rain cells, never over text or code blocks — holds it for 3–7 seconds, then dissolves back into the rain
- Smooth scrolling through long conversations with the mouse wheel and `PageUp` / `PageDown` while the rain is on (the rain pauses briefly while you scroll)
- Toggle with `/matrix`, `/neo`, or `Ctrl+X` then `K`

When Matrix mode is off, OpenCode looks and behaves exactly as usual. The model never sees the overlay; only the display changes.

## Requirements

- OpenCode **v2.3+** (tested on **2.4.1**)

This plugin hooks into **undocumented TUI layout names**. A future OpenCode release that changes its TUI structure may break the overlay, the rain bounds, or the terminal-panel exclusion until the plugin is updated.

## Install

### Windows (x64 and ARM64)

From the cloned repository, or from the unzipped `RFSMatrix-win-x64-arm64.zip` release:

```powershell
.\install.ps1
```

The installer copies the plugin to `%USERPROFILE%\.config\opencode\plugins\matrix` and the theme to `%USERPROFILE%\.config\opencode\themes`. It prints the detected architecture; both x64 and ARM64 use this same package.

### Linux and macOS

```bash
chmod +x install.sh
./install.sh
```

The installer copies the plugin to `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/matrix` and the theme to `…/themes`.

Restart OpenCode after installing. Then turn the mode on with `/matrix` or `Ctrl+X` then `K`.

## Commands

| Command | Action |
| --- | --- |
| `/matrix` or `/neo` | Toggle on/off |
| `/matrix on` / `/matrix off` | Force on or off |
| `Ctrl+X` then `K` | Toggle |
| `Ctrl+P` → “Matrix rezim: zapnut/vypnut” | Toggle from the command palette |
| `/matrix foot` | Show one foot imprint now (alternates left/right) |
| `/matrix foot left` / `/matrix foot right` | Show the left or right foot imprint now |
| `/matrix feet` (alias `/matrix tapky`) | Show the left and right imprints at the same time |
| `Ctrl+P` → “Matrix: foot imprint” / “Matrix: feet imprint” | Same from the command palette |
| Mouse wheel, `PageUp` / `PageDown` | Scroll the chat while the rain is on |

The on/off state is remembered across restarts and applies to every open OpenCode window.

State files (created at runtime, not part of this repo):

- `~/.local/state/opencode/matrix-state.json` — on/off state (`XDG_STATE_HOME` is honored when set; on Windows this is `%USERPROFILE%\.local\state\opencode\`)
- `~/.local/state/opencode/matrix-plugin.log` — plugin log

## Uninstall

`/matrix off`, then delete the `plugins/matrix` directory under your OpenCode config folder.

## License

[MIT](LICENSE)

## Tests

```sh
node test/toecheck.mjs     # every foot (left and right) has exactly 5 separate toes
node test/themecheck.mjs   # prompt, terminal, sidebar and status bar stay dark green (#020a03)
python3 test/greencheck.py screenshot.png   # same check on a real screenshot (needs Pillow)
```
