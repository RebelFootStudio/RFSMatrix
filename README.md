# RFSMatrix

Matrix style extension for OpenCode

A Matrix-rain TUI plugin for [OpenCode](https://opencode.ai). When it is on, the agent chat fills with animated green rain, while thinking, answers, and tools stay readable on top of it.

The same files run on Windows x64, Windows ARM64, Linux, and macOS — the plugin is pure JavaScript, with no native build.

## Features

- Matrix rain in the **chat area only** (katakana and digits, black background, about 12 fps)
- Your own **prompts** prefixed with `›` (light green, bold)
- Readable green **thinking** lines prefixed with `≋` (muted green, italic)
- Readable green **answers** prefixed with `»` (bright green, bold)
- Tools in teal-green; errors in red
- Text in the chat area can be selected with the mouse and copied as usual (the rain is never part of the copy)
- Code blocks, `write` contents, and `edit`/patch diffs use **standard OpenCode syntax colors on black**
- Long messages keep OpenCode formatting: headings, lists, paragraphs, and indented wrapping
- The right-hand panel, OpenCode's built-in terminal, the prompt, and the status bar use the dark-green `#020a03` background **without rain**; only the chat area is black with rain. A Windows Terminal split pane next to OpenCode is not part of OpenCode and keeps the colors of its Windows Terminal profile
- Once a minute the rain draws a large imprint shape (left and right versions alternate) at a random spot inside the chat area. It fills in from the top down within about 2 seconds, with a stream of kanji glyphs running beside it, stays for 3–7 seconds, then dissolves back into the rain. It is drawn only into the rain cells, never over text or code blocks, and never clipped by the window edge, the side panel, or the terminal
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
| `Ctrl+P` → “Matrix: On” / “Matrix: Off” | Turn on or off from the command palette |
| Mouse wheel, `PageUp` / `PageDown` | Scroll the chat while the rain is on |

The on/off state is remembered across restarts and applies to every open OpenCode window.

Theme switching uses OpenCode's `cli.json` in your OpenCode config folder. Turning Matrix mode on sets `theme.name` to `matrix-rain` (the plugin creates a minimal `cli.json` if there is none; the installers do not create it, so OpenCode can still move older `tui.json` settings into it on first start). If Matrix mode was left on and `cli.json` no longer selects the theme, the plugin selects it again when OpenCode starts. Turning it off restores your previous theme, or removes the theme name if you had none. All other settings in `cli.json` are kept. If `cli.json` is not valid JSON, the plugin leaves it unchanged and shows an error instead. A one-time copy of your original file is saved as `cli.json.matrix-backup`.

State files (created at runtime, not part of this repo):

- `~/.local/state/opencode/matrix-state.json` — on/off state (`XDG_STATE_HOME` is honored when set; on Windows this is `%USERPROFILE%\.local\state\opencode\`)
- `~/.local/state/opencode/matrix-plugin.log` — plugin log. A `theme check` line shows the background colors OpenCode really uses; if the prompt and panels are not dark green, it says that the `matrix-rain` theme is not active

## Uninstall

`/matrix off`, then delete the `plugins/matrix` directory under your OpenCode config folder.

## License

[MIT](LICENSE)
