// RFS Matrix v2 - OpenCode v2 TUI plugin (ciste JS, bez nativneho kodu -> ARM64 OK)
// /matrix, /neo, ctrl+x k, Ctrl+P "Matrix rezim" prepina:
//   ON : takmer cele okno session prekryje zeleny Matrix dazd a cez neho ide citatelny
//        vypis riadok za riadkom (premyslanie, odpoved, tooly), najnovsi dole. Prompt dole ostava viditelny a pouzitelny. Tema matrix-rain.
//   OFF: povodna tema, standardny vystup OpenCode.
import { Plugin } from "@opencode/plugin/tui"
import { Renderable, RGBA } from "@opentui/core"
import { onCleanup } from "solid-js"
import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { fileURLToPath } from "node:url"

const THEME = "matrix-rain"
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const CONFIG_DIR = path.resolve(PLUGIN_DIR, "..", "..")
const CLI_JSON = path.join(CONFIG_DIR, "cli.json")
const STATE_DIR = path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state"), "opencode")
const STATE_FILE = path.join(STATE_DIR, "matrix-state.json")
const LOG_FILE = path.join(STATE_DIR, "matrix-plugin.log")
const FPS = 12

const GLYPHS = "ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789"
const rnd = (n) => Math.floor(Math.random() * n)
const glyph = () => GLYPHS[rnd(GLYPHS.length)]
const C = {
  bg: RGBA.fromHex("#000000"),
  head: RGBA.fromHex("#d8ffe0"),
  l3: RGBA.fromHex("#39ff6a"),
  l2: RGBA.fromHex("#1fbf45"),
  l1: RGBA.fromHex("#0d7a29"),
  l0: RGBA.fromHex("#06401a"),
  text: RGBA.fromHex("#7dff9e"),
  tool: RGBA.fromHex("#2fd9a0"),
  err: RGBA.fromHex("#ff5555"),
  think: RGBA.fromHex("#4fcf6e"),
  answer: RGBA.fromHex("#b4ffc6"),
}
const BOLD = 1, ITALIC = 4, UNDERLINE = 8 // OpenTUI TextAttributes
const STYLE = {
  think: { fg: C.think, attr: ITALIC },
  text: { fg: C.answer, attr: BOLD },
  tool: { fg: C.tool, attr: 0 },
  err: { fg: C.err, attr: BOLD },
}

function log(msg) {
  try { fs.mkdirSync(STATE_DIR, { recursive: true }); fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${msg}\n`) } catch {}
}
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")) } catch { return fallback }
}
function writeJSON(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + ".tmp-matrix"
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n")
  fs.renameSync(tmp, file)
}
const readState = () => readJSON(STATE_FILE, { enabled: false, previousTheme: null })

// ---- toggle: stav + tema v cli.json (OpenCode ho nacita za behu) ----
function applyTheme(on, state) {
  const cli = readJSON(CLI_JSON, null)
  if (!cli || typeof cli !== "object") throw new Error("cli.json sa neda precitat: " + CLI_JSON)
  if (!fs.existsSync(CLI_JSON + ".matrix-backup")) fs.copyFileSync(CLI_JSON, CLI_JSON + ".matrix-backup")
  const theme = { ...(cli.theme || {}) }
  if (on) {
    if (theme.name === THEME) return
    state.previousTheme = theme.name ?? null
    theme.name = THEME
  } else {
    if (theme.name !== THEME) return
    if (state.previousTheme) theme.name = state.previousTheme
    else delete theme.name
  }
  cli.theme = theme
  writeJSON(CLI_JSON, cli)
}
function toggleMatrix(force) {
  const state = readState()
  const on = typeof force === "boolean" ? force : !state.enabled
  applyTheme(on, state)
  state.enabled = on
  state.changed = new Date().toISOString()
  writeJSON(STATE_FILE, state)
  log(`toggle -> ${on ? "ON" : "OFF"} (previousTheme=${state.previousTheme ?? "default"})`)
  return on
}

function summarize(input) {
  if (!input || typeof input !== "object") return ""
  const v = input.command ?? input.cmd ?? input.filePath ?? input.file_path ?? input.path ?? input.pattern ?? input.url ?? input.query ?? input.description
  const s = typeof v === "string" ? v : JSON.stringify(input)
  return String(s ?? "").replace(/\s+/g, " ").slice(0, 300)
}
function wrap(text, width) {
  const out = []
  const words = String(text).replace(/\s+/g, " ").trim().split(" ")
  let cur = ""
  for (let w of words) {
    while (w.length > width) { if (cur) { out.push(cur); cur = "" } out.push(w.slice(0, width)); w = w.slice(width) }
    if (!cur) cur = w
    else if (cur.length + 1 + w.length <= width) cur += " " + w
    else { out.push(cur); cur = w }
  }
  if (cur) out.push(cur)
  return out
}

// ---- kod v standardnych farbach OpenCode (default tema "opencode", dark) ----
const CODE = {
  bg: RGBA.fromHex("#000000"), // cierne pozadie ako dazd
  text: RGBA.fromHex("#eeeeee"),
  comment: RGBA.fromHex("#808080"),
  keyword: RGBA.fromHex("#9d7cd8"),
  func: RGBA.fromHex("#fab283"),
  string: RGBA.fromHex("#7fd88f"),
  number: RGBA.fromHex("#f5a742"),
  type: RGBA.fromHex("#e5c07b"),
  op: RGBA.fromHex("#56b6c2"),
  addFg: RGBA.fromHex("#4fd6be"), addBg: RGBA.fromHex("#20303b"),
  delFg: RGBA.fromHex("#c53b53"), delBg: RGBA.fromHex("#37222c"),
  ctxFg: RGBA.fromHex("#828bb8"),
}
const KEYWORDS = new Set(("abstract as async await base bool break byte case catch char class const continue def default delegate del " +
  "do double elif else enum except export extends false final finally float fn for foreach from func function get go if impl " +
  "implements import in int interface internal is lambda let long match mod namespace new nil None not null object operator or " +
  "out override package pass private protected pub public raise readonly ref return sealed self set short static string struct " +
  "super switch this throw throws trait true True False try type typeof uint ulong using var virtual void volatile where while with yield").split(" "))
const HASH_COMMENT = new Set(["py", "python", "sh", "bash", "ps1", "powershell", "pwsh", "yaml", "yml", "toml", "rb", "r", "dockerfile", "ini", "conf"])
function langOf(file) {
  const m = /\.([A-Za-z0-9]+)$/.exec(String(file ?? ""))
  return m ? m[1].toLowerCase() : ""
}
function highlight(line, lang) {
  const segs = []
  const hash = HASH_COMMENT.has(String(lang).toLowerCase())
  const re = /(\/\/.*$|\/\*.*?(?:\*\/|$))|(#.*$)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?)|(\b\d[\w.]*)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d])/g
  let m
  while ((m = re.exec(line))) {
    const t = m[0]
    let fg = CODE.text
    if (m[1]) fg = CODE.comment
    else if (m[2]) {
      if (hash) fg = CODE.comment
      else { segs.push({ text: "#", fg: CODE.op }); re.lastIndex = m.index + 1; continue }
    }
    else if (m[3]) fg = CODE.string
    else if (m[4]) fg = CODE.number
    else if (m[5]) fg = KEYWORDS.has(t) ? CODE.keyword : /^\s*\(/.test(line.slice(re.lastIndex)) ? CODE.func : /^[A-Z]/.test(t) ? CODE.type : CODE.text
    else if (m[7]) fg = "{}[]();,.".includes(t) ? CODE.text : CODE.op
    segs.push({ text: t, fg })
  }
  return segs
}
const MAX_CODE_LINES = 60
const MD_CODE = RGBA.fromHex("#7fd88f") // inline `kod` - standardna farba OpenCode
function codeEntryFor(name, input) {
  if (!input || typeof input !== "object") return null
  const file = input.filePath ?? input.file_path ?? input.path
  const lang = langOf(file)
  if (typeof input.content === "string" && input.content.length) return { kind: "code", lang, lines: input.content.split(/\r?\n/) }
  if (typeof input.oldString === "string" || typeof input.newString === "string") {
    const lines = []
    for (const l of String(input.oldString ?? "").split(/\r?\n/)) if (input.oldString) lines.push({ sign: "-", text: l })
    for (const l of String(input.newString ?? "").split(/\r?\n/)) if (input.newString) lines.push({ sign: "+", text: l })
    return { kind: "diff", lang, lines }
  }
  const patch = input.patchText ?? input.patch ?? input.diff
  if (typeof patch === "string" && patch.length) {
    return { kind: "diff", lang, lines: patch.split(/\r?\n/).map((l) => ({ sign: l[0] === "+" || l[0] === "-" ? l[0] : " ", text: l.slice(1) })) }
  }
  return null
}
// jeden zaznam -> riadky na obrazovke (proza sa zalamuje, kod ostava po riadkoch)
function entryLines(e, width) {
  const len = e.kind === "code" || e.kind === "diff" ? e.lines.length : e.text.length
  if (e._c && e._c.width === width && e._c.len === len) return e._c.lines
  const out = []
  const codeLines = (lines, lang) => {
    const shown = lines.slice(0, MAX_CODE_LINES)
    for (const l of shown) out.push({ kind: "code", lang, text: l.replace(/\t/g, "  ").slice(0, width - 2) })
    if (lines.length > MAX_CODE_LINES) out.push({ kind: "code", lang: "", text: `... (+${lines.length - MAX_CODE_LINES} riadkov)` })
  }
  if (e.kind === "code") codeLines(e.lines, e.lang)
  else if (e.kind === "diff") {
    for (const l of e.lines.slice(0, MAX_CODE_LINES)) out.push({ kind: l.sign === "+" ? "add" : l.sign === "-" ? "del" : "ctx", lang: e.lang, text: (l.sign + " " + l.text.replace(/\t/g, "  ")).slice(0, width - 2) })
    if (e.lines.length > MAX_CODE_LINES) out.push({ kind: "ctx", text: `... (+${e.lines.length - MAX_CODE_LINES} riadkov)` })
  } else {
    const re = /(?:^|\n)[ \t]*```([\w#+.-]*)[^\n]*\n([\s\S]*?)(?:\n[ \t]*```[^\n]*|$)/g
    let last = 0, m, prefix = ""
    let src = e.text
    if (/^(» |≋ )/.test(src)) { prefix = src.slice(0, 2); src = src.slice(2) }
    const prose = (t) => { const before = out.length; mdLines(t, width, e.kind, prefix, out); if (out.length > before) prefix = prefix.replace(/\S/g, " ") }
    while ((m = re.exec(src))) {
      prose(src.slice(last, m.index))
      if (out.length && !out[out.length - 1].blank) out.push({ kind: e.kind, segs: [], text: "", blank: true })
      codeLines(m[2].replace(/\n$/, "").split(/\r?\n/), m[1])
      out.push({ kind: e.kind, segs: [], text: "", blank: true })
      last = re.lastIndex
      if (m[0].length === 0) break
    }
    prose(src.slice(last))
    while (out.length && out[out.length - 1].blank) out.pop()
  }
  e._c = { width, len, lines: out }
  return out
}

// ---- markdown ako v OpenCode: nadpisy, zoznamy, odstavce, citacie; zalamovanie so zachovanim odsadenia ----
function inlineSegs(text) {
  const out = []
  const re = /(\*\*|__)(.+?)\1|`([^`]+)`|(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])|\[([^\]]+)\]\(([^)]+)\)/g
  let last = 0, m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), st: "" })
    if (m[2] !== undefined) out.push({ text: m[2], st: "b" })
    else if (m[3] !== undefined) out.push({ text: m[3], st: "code" })
    else if (m[4] !== undefined) out.push({ text: m[4], st: "i" })
    else out.push({ text: m[5], st: "link" })
    last = re.lastIndex
  }
  if (last < text.length) out.push({ text: text.slice(last), st: "" })
  return out
}
// zalomi segmenty na sirku; first = prefix prveho riadku, cont = prefix dalsich riadkov
function wrapSegs(segs, width, first, cont, baseSt) {
  const words = []
  for (const sg of segs) for (const part of sg.text.split(/(\s+)/)) if (part) words.push({ text: /^\s+$/.test(part) ? " " : part, st: sg.st || baseSt || "" })
  const lines = []
  let cur = [{ text: first, st: "mark" }], len = first.length
  const flush = () => {
    while (cur.length > 1 && cur[cur.length - 1].text === " ") { len -= 1; cur.pop() }
    lines.push(cur); cur = [{ text: cont, st: "mark" }]; len = cont.length
  }
  for (let w of words) {
    if (w.text === " ") { if (cur.length > 1) { cur.push(w); len += 1 } continue }
    while (len + w.text.length > width && w.text.length > width - cont.length) { // pridlhe slovo
      if (len >= width - 1) flush()
      const room = width - len
      cur.push({ text: w.text.slice(0, room), st: w.st }); len += room
      w = { text: w.text.slice(room), st: w.st }
      flush()
    }
    if (len + w.text.length > width && len > cont.length) flush()
    cur.push(w); len += w.text.length
  }
  if (cur.length > 1 || !lines.length) flush()
  return lines
}
function mdLines(body, width, kind, prefix, out) {
  const pad = " ".repeat(prefix.length)
  let firstPfx = prefix
  const emit = (segsLines) => {
    for (const segs of segsLines) {
      if (firstPfx !== null && segs.length) { segs[0] = { text: firstPfx + segs[0].text, st: "mark" }; firstPfx = null }
      else segs[0] = { text: pad + segs[0].text, st: "mark" }
      out.push({ kind, segs, text: segs.map((x) => x.text).join("") })
    }
  }
  const w = Math.max(8, width - prefix.length)
  let blank = false
  for (const raw of body.replace(/\s+$/, "").split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, "")
    if (!line.trim()) { if (out.length && !blank && firstPfx === null) { out.push({ kind, segs: [], text: "", blank: true }); blank = true } continue }
    blank = false
    let m
    if ((m = /^\s*(#{1,6})\s+(.*)$/.exec(line))) emit(wrapSegs(inlineSegs(m[2].replace(/\s#+$/, "")), w, "", "", "h"))
    else if ((m = /^(\s*)([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?(.*)$/.exec(line)) && !/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      const ind = m[1].replace(/\t/g, "  ")
      const marker = /^[-*+]$/.test(m[2]) ? "•" : m[2]
      const box = m[3] ? (/[xX]/.test(m[3]) ? "[x] " : "[ ] ") : ""
      emit(wrapSegs(inlineSegs(m[4]), w, ind + marker + " " + box, ind + " ".repeat(marker.length + 1 + box.length)))
    }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) emit([[{ text: "─".repeat(Math.min(w, 40)), st: "mark" }]])
    else if ((m = /^\s*>\s?(.*)$/.exec(line))) emit(wrapSegs(inlineSegs(m[1]), w, "│ ", "│ ", "i"))
    else if (/^\s*\|/.test(line)) emit([[{ text: "", st: "mark" }, { text: line.trim().slice(0, w), st: "" }]])
    else { const ind = (/^(\s*)/.exec(line)[1] || "").replace(/\t/g, "  "); emit(wrapSegs(inlineSegs(line.trim()), w, ind, ind)) }
  }
  while (out.length && out[out.length - 1].blank) out.pop()
}

// ---- tapka (otlacok bosej nohy) z dazda: tvar lavej nohy, prava je zrkadlo ----
// u = vodorovne (v dlzkach nohy, palec lavej nohy je vpravo), v = 0 patka .. 1 spicka prstov
const TOES = [[0.13, 0.865, 0.058, 0.08], [0.033, 0.9, 0.034, 0.055], [-0.04, 0.89, 0.03, 0.05], [-0.105, 0.86, 0.027, 0.045], [-0.163, 0.815, 0.024, 0.04]]
function inFoot(u, v) {
  const ell = (cx, cy, rx, ry) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1
  for (const [cx, cy, rx, ry] of TOES) if (ell(cx, cy, rx, ry)) return true
  // vyrazna klenba: vnutorna strana stredu nohy je hlboko vykrojena (aj z patky a brusky)
  if (v > 0.16 && v < 0.62) {
    const t = (v - 0.16) / 0.46
    const inner = 0.13 + 0.04 * t - 0.2 * Math.pow(Math.sin(Math.PI * t), 0.75)
    if (u > inner) return false
  }
  if (ell(0, 0.14, 0.125, 0.14)) return true // patka
  if (ell(0.03, 0.6, 0.185, 0.135)) return true // bruska pod prstami
  if (v >= 0.12 && v <= 0.62) { // vonkajsi pas stredu nohy
    const t = (v - 0.12) / 0.5
    if (u >= -0.12 - 0.05 * t && u <= 0.11 + 0.05 * t) return true
  }
  return false
}
const FOOT_GLYPHS = "0123456789Z:=+*<>¦"
function buildFoot(side, w, h, covered) {
  // bunky terminalu su ~2x vyssie ako siroke -> dlzka nohy v stlpcoch = 2 x riadky
  let rows = Math.round(h * 0.8)
  rows = Math.min(rows, Math.floor((w * 0.9) / (0.45 * 2)))
  if (rows < 8) return null
  const cols = rows * 2
  const halfW = Math.ceil(0.23 * cols)
  const mirror = side === "right" ? -1 : 1
  const shape = new Set()
  for (let r = 0; r < rows; r++) {
    const v = (rows - r - 0.5) / rows
    for (let c = -halfW; c <= halfW; c++) if (inFoot((mirror * (c + 0.5)) / cols, v)) shape.add(r * 4096 + (c + halfW))
  }
  // umiestnenie: tam, kde ju najmenej zakryva text (aby bola vidiet cela)
  let best = null
  const spanW = 2 * halfW + 1
  for (let top = 0; top <= h - rows; top++) {
    for (let left = 1; left <= w - spanW - 1; left += 2) {
      let score = 0
      for (const k of shape) if (!covered(top + Math.floor(k / 4096), left + (k % 4096))) score++
      score -= Math.abs(left + halfW - w / 2) * 0.5 + Math.random() * 3 // radsej blizsie stredu
      if (!best || score > best.score) best = { score, top, left }
    }
  }
  if (!best) return null
  const cells = new Map()
  for (const k of shape) {
    const r = best.top + Math.floor(k / 4096), c = best.left + (k % 4096)
    cells.set(r * 4096 + c, { r, c, n: Math.random(), y: Math.floor(k / 4096) / rows, edge: false, g: FOOT_GLYPHS[rnd(FOOT_GLYPHS.length)] })
  }
  for (const cell of cells.values()) {
    const { r, c } = cell
    cell.edge = !cells.has((r - 1) * 4096 + c) || !cells.has((r + 1) * 4096 + c) || !cells.has(r * 4096 + c - 1) || !cells.has(r * 4096 + c + 1)
  }
  return cells
}

// ---- Matrix renderable: kresli priamo do bufferu (lacne, bez Solid uzlov) ----
class MatrixRain extends Renderable {
  constructor(ctx, options, feed) {
    super(ctx, options)
    this._mxFeed = feed
    this._mxW = 0
    this._mxH = 0
    this._mxDrops = []
    this._mxChars = []
  }
  _mxLayout(w, h) {
    if (w === this._mxW && h === this._mxH) return
    this._mxW = w
    this._mxH = h
    this._mxDrops = Array.from({ length: w }, () => this._mxNewDrop(h, true))
    this._mxChars = Array.from({ length: w }, () => Array.from({ length: h }, glyph))
  }
  _mxNewDrop(h, initial) {
    return { y: initial ? rnd(h + 10) - 10 : -rnd(Math.max(4, h / 2)), speed: 0.35 + Math.random() * 0.9, len: 6 + rnd(Math.max(6, Math.floor(h / 2))) }
  }
  mxStep() {
    const h = this._mxH
    for (let x = 0; x < this._mxDrops.length; x++) {
      const d = this._mxDrops[x]
      d.y += d.speed
      if (d.y - d.len > h) this._mxDrops[x] = this._mxNewDrop(h, false)
      const col = this._mxChars[x]
      for (let k = 0; k < 2; k++) col[rnd(h)] = glyph()
    }
  }
  mxFeet(side, totalMs) {
    // celkovo 3-7 s (nahodne): ~1 s objavenie, drzanie, ~1.2 s rozpad spat do dazda
    const total = totalMs ?? 3000 + Math.random() * 4000
    this._mxFoot = { side, start: Date.now(), hold: Math.max(600, total - 2200), cells: null }
  }
  _mxFootState(covered) {
    const f = this._mxFoot
    if (!f) return null
    const t = (Date.now() - f.start) / 1000
    const reveal = 1.0, hold = f.hold / 1000, dissolve = 1.2
    if (t > reveal + hold + dissolve) { this._mxFoot = null; return null }
    if (!f.cells || f.w !== this._mxW || f.h !== this._mxH) { f.w = this._mxW; f.h = this._mxH; f.cells = buildFoot(f.side, f.w, f.h, covered) }
    if (!f.cells) { this._mxFoot = null; return null }
    return { f, t, reveal, hold, dissolve }
  }
  renderSelf(buffer) {
    const w = this.width, h = this.height, x0 = this.x, y0 = this.y
    if (w <= 0 || h <= 0) return
    this._mxLayout(w, h)
    buffer.fillRect(x0, y0, w, h, C.bg)
    // vypis ide normalne riadok za riadkom, najnovsi dole; dazd je okolo a nad nim
    const lines = this._mxFeed(Math.max(10, w - 2), Math.max(0, h - 2))
    const textAt = new Map()
    const top = h - lines.length
    for (let i = 0; i < lines.length; i++) if (lines[i]) textAt.set(top + i, lines[i])
    const covered = (r, x) => {
      const t = textAt.get(r)
      if (!t) return false
      if (t.kind === "code" || t.kind === "add" || t.kind === "del" || t.kind === "ctx") return true
      return x <= t.text.length + 1
    }
    const fs_ = this._mxFootState(covered)
    let dim = 0
    if (fs_) { const { t, reveal, hold, dissolve } = fs_; dim = t < reveal ? t / reveal : t < reveal + hold ? 1 : 1 - (t - reveal - hold) / dissolve }
    const DIM = new Map([[C.head, C.l2], [C.l3, C.l1], [C.l2, C.l1], [C.l1, C.l0], [C.l0, C.l0]])
    for (let x = 0; x < w; x++) {
      const d = this._mxDrops[x]
      const head = Math.floor(d.y)
      const col = this._mxChars[x]
      for (let r = Math.max(0, head - d.len); r <= Math.min(h - 1, head); r++) {
        if (covered(r, x)) continue
        const dist = head - r
        let fg = dist === 0 ? C.head : dist <= 2 ? C.l3 : dist <= d.len * 0.45 ? C.l2 : dist <= d.len * 0.8 ? C.l1 : C.l0
        if (dim > 0.5) fg = DIM.get(fg) // pocas tapky dazd stmavne, aby vynikla
        buffer.setCell(x0 + x, y0 + r, col[r], fg, C.bg)
      }
    }
    // tapka: dazd ju "vykresli" zhora nadol, chvilu drzi a potom sa rozsype spat do dazda
    if (fs_) {
      const { f, t, reveal, hold, dissolve } = fs_
      const fade = t > reveal + hold ? (t - reveal - hold) / dissolve : 0
      for (const cell of f.cells.values()) {
        if (covered(cell.r, cell.c)) continue
        if (t < reveal && cell.y * 0.75 + cell.n * 0.25 > t / reveal) continue
        if (fade > 0 && cell.n < fade) continue
        if (Math.random() < 0.04) cell.g = FOOT_GLYPHS[rnd(FOOT_GLYPHS.length)] // jemne blikanie
        const ch = cell.g
        const fg = cell.edge ? (fade > 0.5 ? C.l3 : C.head) : fade > 0.5 ? C.l2 : C.l3
        buffer.setCell(x0 + cell.c, y0 + cell.r, ch, fg, C.bg, cell.edge ? BOLD : 0)
      }
    }
    for (const [r, item] of textAt) {
      if (item.kind === "code") {
        // kod v standardnych farbach OpenCode
        buffer.fillRect(x0, y0 + r, w, 1, CODE.bg)
        let x = x0 + 2
        for (const seg of highlight(item.text, item.lang)) {
          if (x >= x0 + w) break
          buffer.drawText(seg.text.slice(0, x0 + w - x), x, y0 + r, seg.fg, CODE.bg)
          x += seg.text.length
        }
        continue
      }
      if (item.kind === "add" || item.kind === "del" || item.kind === "ctx") {
        const bg = item.kind === "add" ? CODE.addBg : item.kind === "del" ? CODE.delBg : CODE.bg
        const fg = item.kind === "add" ? CODE.addFg : item.kind === "del" ? CODE.delFg : CODE.ctxFg
        buffer.fillRect(x0, y0 + r, w, 1, bg)
        buffer.drawText(item.text, x0 + 2, y0 + r, fg, bg)
        continue
      }
      // citatelne riadky: premyslanie = tlmena zelena kurziva (≋), odpoved = jasna zelena tucne (»), tooly (>)
      const style = STYLE[item.kind] ?? STYLE.text
      if (!item.segs) { buffer.drawText(item.text, x0 + 1, y0 + r, style.fg, C.bg, style.attr); continue }
      let x = x0 + 1
      for (const sg of item.segs) {
        if (!sg.text) continue
        let fg = style.fg, attr = style.attr
        if (sg.st === "h") { fg = C.head; attr = BOLD }
        else if (sg.st === "b") { fg = C.head; attr = style.attr | BOLD }
        else if (sg.st === "i") attr = style.attr | ITALIC
        else if (sg.st === "code") fg = MD_CODE
        else if (sg.st === "link") { fg = C.tool; attr = style.attr | UNDERLINE }
        buffer.drawText(sg.text.slice(0, Math.max(0, x0 + w - x)), x, y0 + r, fg, C.bg, attr)
        x += sg.text.length
      }
    }
  }
}

export default Plugin.define({
  id: "rfs.matrix.tui",
  setup(context) {
    const cleanups = []
    let enabled = readState().enabled === true
    const views = new Set()
    const feeds = new Map() // rootSessionID -> [{kind, text}]
    let lastSession

    const root = (id) => { try { return context.data.session.root(id) || id } catch { return id } }
    const currentSession = () => { try { const r = context.ui.router.current(); return r?.type === "session" ? root(r.sessionID) : undefined } catch { return undefined } }

    const seed = (sid) => {
      const list = []
      try {
        const msgs = context.data.session.message.list(sid) ?? []
        for (const m of msgs.slice(-12)) {
          if (m?.type !== "assistant" || !Array.isArray(m.content)) continue
          for (const p of m.content) {
            if (p.type === "reasoning" && p.text) list.push({ kind: "think", text: "≋ " + p.text })
            else if (p.type === "text" && p.text) list.push({ kind: "text", text: "» " + p.text })
            else if (p.type === "tool") {
              list.push({ kind: p.state?.status === "error" ? "err" : "tool", text: `> ${p.name} ${summarize(p.state?.input)}` })
              const ce = codeEntryFor(p.name, p.state?.input)
              if (ce) list.push(ce)
            }
          }
        }
      } catch (err) { log("seed error " + err) }
      if (!list.length) list.push({ kind: "text", text: "» Wake up, Neo... The Matrix has you. Follow the white rabbit." })
      feeds.set(sid, list.slice(-60))
    }
    const feedOf = (sid) => { if (!feeds.has(sid)) seed(sid); return feeds.get(sid) }
    const push = (sid, kind, text) => {
      const f = feedOf(root(sid))
      f.push({ kind, text })
      while (f.length > 80) f.shift()
      return f[f.length - 1]
    }
    const live = new Map() // "sid:type" -> entry ktoru dopisujeme
    const append = (sid, kind, prefix, delta) => {
      const key = root(sid) + ":" + kind
      let e = live.get(key)
      if (!e) { e = push(sid, kind, prefix); live.set(key, e) }
      e.text = (e.text + delta).slice(-4000)
    }

    // riadky pre citatelne riadky: zalomene na sirku, najnovsie na konci
    const linesFor = (width, count) => {
      const sid = currentSession()
      if (!sid || count <= 0) return []
      const out = []
      const f = feedOf(sid)
      for (let i = f.length - 1; i >= 0 && out.length < count; i--) {
        const wrapped = entryLines(f[i], width)
        if (!wrapped.length) continue
        if (out.length) out.unshift(null) // prazdny riadok medzi blokmi (je v nom dazd)
        for (let j = wrapped.length - 1; j >= 0 && out.length < count; j--) out.unshift(wrapped[j])
      }
      while (out.length > count) out.shift()
      return out
    }

    const sizeOf = () => {
      const st = readState()
      const reserve = Math.max(3, Math.min(20, Number(st.reserve) || 7)) // riadky dole pre prompt
      const W = Number(context.renderer?.width) || 100
      const H = Number(context.renderer?.height) || 40
      return { width: W, height: Math.max(5, H - reserve) }
    }
    // hranice chatu: scrollbox s konverzaciou v "session-pane" (bez promptu, sidebaru a terminalu)
    let chatNode = null, chatSeen = 0
    const findChat = () => {
      const rootNode = context.renderer?.root
      if (!rootNode) return null
      const panes = []
      const walk = (n, d) => {
        if (!n || d > 14) return
        if (n.id === "session-pane") { panes.push(n); return }
        for (const c of n.getChildren?.() ?? []) walk(c, d + 1)
      }
      walk(rootNode, 0)
      let best = null
      const find = (n, d) => {
        if (!n || d > 10) return
        if (typeof n.id === "string" && n.id.startsWith("scrollbox") && n.visible !== false) {
          if (!best || n.height > best.height) best = n
          return
        }
        for (const c of n.getChildren?.() ?? []) find(c, d + 1)
      }
      for (const p of panes) if (p.visible !== false) find(p, 0)
      return best
    }
    const chatBounds = () => {
      const now = Date.now()
      if (!chatNode || chatNode.isDestroyed || !chatNode.parent || now - chatSeen > 1500) { chatNode = findChat(); chatSeen = now }
      const n = chatNode
      if (!n || !(n.width > 4) || !(n.height > 2)) return null
      return { x: n.x, y: n.y, width: n.width, height: n.height }
    }
    const refresh = () => {
      let show = enabled && currentSession() !== undefined
      const b = show ? chatBounds() : null
      if (show && !b) show = false
      for (const v of views) {
        if (v.visible !== show) v.visible = show
        if (show) {
          const key = `${b.x},${b.y},${b.width},${b.height}`
          if (v._mxBounds !== key) {
            v._mxBounds = key
            v.left = b.x; v.top = b.y; v.width = b.width; v.height = b.height
          }
        }
      }
      return show
    }

    // raz za minutu tapka: lava, o minutu prava, dookola
    const FEET_EVERY_MS = 60000
    let nextFeetAt = Date.now() + FEET_EVERY_MS
    let nextSide = "left"
    const showFeet = (side, holdMs) => {
      for (const v of views) v.mxFeet(side, holdMs)
      log(`feet ${side} views=${views.size}`)
    }
    const timer = setInterval(() => {
      try {
        if (!refresh()) return
        const sid = currentSession()
        if (sid !== lastSession) { lastSession = sid; if (sid) seed(sid) }
        if (Date.now() >= nextFeetAt) { nextFeetAt = Date.now() + FEET_EVERY_MS; showFeet(nextSide); nextSide = nextSide === "left" ? "right" : "left" }
        for (const v of views) {
          v.mxStep(); v.requestRender()
          const sig = `${context.renderer?.width}x${context.renderer?.height} view@${v.x},${v.y} ${v.width}x${v.height}`
          if (sig !== v._mxSig) { v._mxSig = sig; log("chat " + sig) }
        }
      } catch (err) { log("tick error " + (err?.stack || err)) }
    }, Math.round(1000 / FPS))
    cleanups.push(() => clearInterval(timer))

    const onStateFile = () => { enabled = readState().enabled === true; refresh() }
    try { fs.watchFile(STATE_FILE, { interval: 700 }, onStateFile); cleanups.push(() => fs.unwatchFile(STATE_FILE, onStateFile)) } catch {}

    const toggle = (force) => {
      try {
        enabled = toggleMatrix(force)
        refresh()
        context.ui.toast.show({
          title: enabled ? "MATRIX ON" : "MATRIX OFF",
          message: enabled ? "Wake up, Neo..." : "Standardny vystup OpenCode.",
          variant: enabled ? "success" : "info",
          duration: 2000,
        })
      } catch (error) {
        log("toggle error: " + (error?.stack || error))
        context.ui.toast.show({ title: "Matrix", message: String(error?.message || error), variant: "error" })
      }
    }

    context.keymap.layer(() => ({
      mode: "global",
      commands: [{
        id: "rfs.matrix.toggle",
        title: "Matrix rezim: zapnut/vypnut",
        group: "Matrix",
        bind: "<leader>k",
        palette: true,
        slash: { name: "matrix", aliases: ["neo"], arguments: true },
        run: (input) => {
          const a = String(input ?? "").trim().toLowerCase()
          const fm = /^(feet|foot|tapky|ťapky|tapka|ťapka)\b\s*(\S*)/.exec(a)
          if (fm) {
            const side = /^(r|right|prava|pravá|p)/.test(fm[2]) ? "right" : /^(l|left|lava|ľavá|lavá)/.test(fm[2]) ? "left" : nextSide
            if (!fm[2]) nextSide = side === "left" ? "right" : "left"
            if (!enabled) toggle(true)
            showFeet(side)
            try { context.ui.toast.show({ message: `Matrix: ${side === "left" ? "lava" : "prava"} tapka`, variant: "info" }) } catch {}
            return
          }
          toggle(a === "on" || a === "zapni" ? true : a === "off" || a === "vypni" ? false : undefined)
        },
      }],
    }))

    // ---- udalosti: premyslanie, odpoved, tooly ----
    const toolNames = new Map()
    const on = (type, fn) => {
      try { cleanups.push(context.data.on(type, (e) => { try { fn(e.data || {}) } catch (err) { log(`event ${type} error: ${err}`) } })) }
      catch (err) { log(`subscribe ${type} failed: ${err}`) }
    }
    on("session.reasoning.started", (d) => live.delete(root(d.sessionID) + ":think"))
    on("session.reasoning.delta", (d) => append(d.sessionID, "think", "≋ ", d.delta ?? ""))
    on("session.reasoning.ended", (d) => live.delete(root(d.sessionID) + ":think"))
    on("session.text.started", (d) => live.delete(root(d.sessionID) + ":text"))
    on("session.text.delta", (d) => append(d.sessionID, "text", "» ", d.delta ?? ""))
    on("session.text.ended", (d) => live.delete(root(d.sessionID) + ":text"))
    on("session.tool.input.started", (d) => toolNames.set(d.id, d.name))
    on("session.tool.called", (d) => {
      const name = toolNames.get(d.id) ?? "tool"
      push(d.sessionID, "tool", `> ${name} ${summarize(d.input)}`)
      const ce = codeEntryFor(name, d.input)
      if (ce) { const f = feedOf(root(d.sessionID)); f.push(ce); while (f.length > 80) f.shift() }
    })
    on("session.tool.success", (d) => push(d.sessionID, "tool", `+ ${toolNames.get(d.id) ?? "tool"} OK`))
    on("session.tool.failed", (d) => push(d.sessionID, "err", `! ${toolNames.get(d.id) ?? "tool"} FAILED`))
    on("session.step.failed", (d) => push(d.sessionID, "err", "! krok zlyhal"))

    // ---- overlay cez cele okno (slot "app", absolutna pozicia, navrchu) ----
    let mounted = 0
    try {
      cleanups.push(context.ui.slot({
        append: "app",
        render: () => {
          const { width, height } = sizeOf()
          const view = new MatrixRain(context.renderer, {
            id: "rfs-matrix-rain-" + ++mounted,
            position: "absolute",
            top: 0,
            left: 0,
            width,
            height,
            zIndex: 5000,
            visible: false,
          }, linesFor)
          views.add(view)
          onCleanup(() => { views.delete(view); try { view.destroy?.() } catch {} })
          log(`overlay mounted ${width}x${height}`)
          refresh()
          return view
        },
      }))
    } catch (err) { log("slot app failed: " + (err?.stack || err)) }

    const dumpTree = (tag) => {
      const out = []
      const walk = (n, d) => {
        if (!n || d > 18 || out.length > 400) return
        const w = n.width ?? 0, h = n.height ?? 0
        if (w >= 8 && h >= 3) out.push(`${"  ".repeat(d)}${n.constructor?.name} id=${n.id} @${n.x},${n.y} ${w}x${h} vis=${n.visible} ch=${n.getChildrenCount?.()}`)
        for (const c of n.getChildren?.() ?? []) walk(c, d + 1)
      }
      walk(context.renderer?.root, 0)
      log(`TREE ${tag}\n` + out.join("\n"))
    }
    const mode = process.env.OPENCODE_MATRIX_SELFTEST
    if (mode === "tree" && !globalThis.__rfsMatrixTree) {
      globalThis.__rfsMatrixTree = true
      setTimeout(() => {
        dumpTree("before")
        try { context.keymap.dispatch("terminal.toggle") } catch (e) { log("dispatch err " + e) }
        setTimeout(() => dumpTree("terminal"), 3000)
      }, 4000)
    }
    if (/^feet[LR]T?$/.test(mode ?? "") && !globalThis.__rfsMatrixSelftest) {
      globalThis.__rfsMatrixSelftest = true
      setTimeout(() => {
        toggle(true)
        if (mode.endsWith("T")) { try { context.keymap.dispatch("terminal.toggle") } catch (e) { log("dispatch err " + e) } }
        setTimeout(() => showFeet(mode.startsWith("feetL") ? "left" : "right", 32000), 1500) // dlhsie len pre screenshot
      }, 2500)
    }
    if ((mode === "on" || mode === "1" || mode === "termon") && !globalThis.__rfsMatrixSelftest) {
      globalThis.__rfsMatrixSelftest = true
      setTimeout(() => {
        toggle(true)
        log(`SELFTEST on theme=${readJSON(CLI_JSON, {}).theme?.name} views=${views.size} session=${currentSession()} size=${JSON.stringify(sizeOf())}`)
        if (mode === "termon") setTimeout(() => { try { context.keymap.dispatch("terminal.toggle") } catch (e) { log("dispatch err " + e) } }, 1500)
        if (mode === "1") setTimeout(() => { toggle(false); log(`SELFTEST off theme=${readJSON(CLI_JSON, {}).theme?.name ?? "(default)"}`) }, 3000)
      }, 2500)
    }

    log(`setup ok v6 (enabled=${enabled}, opencode ${context.app?.version}, ${context.renderer?.width}x${context.renderer?.height})`)
    return () => { for (const c of cleanups) { try { c() } catch {} } log("cleanup") }
  },
})
