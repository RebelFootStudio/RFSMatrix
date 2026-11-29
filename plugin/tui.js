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

// ---- otlacok z dazda: tvar lavej strany, prava je zrkadlo ----
// u = vodorovne (v dlzkach nohy, palec lavej nohy je vpravo), v = 0 patka .. 1 spicka prstov
// ---- otlacok z dazda: tvar lavej strany, prava je zrkadlo ----
// u = vodorovne (v dlzkach nohy, palec lavej nohy je vpravo), v = 0 patka .. 1 spicka prstov
const TOES = [[0.13, 0.865, 0.058, 0.08], [0.033, 0.9, 0.034, 0.055], [-0.04, 0.89, 0.03, 0.05], [-0.105, 0.86, 0.027, 0.045], [-0.163, 0.815, 0.024, 0.04]]
function inShapeV1(u, v) {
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
const PRINT_GLYPHS = "0123456789Z:=+*<>¦"
// podrazka bez prstov = presne v1.0.0 inShapeV1, len bez prstov (prsty sa kreslia zvlast, vzdy 5 oddelenych)
function inSole(u, v) {
  const ell = (cx, cy, rx, ry) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1
  if (v > 0.16 && v < 0.62) {
    const t = (v - 0.16) / 0.46
    const inner = 0.13 + 0.04 * t - 0.2 * Math.pow(Math.sin(Math.PI * t), 0.75)
    if (u > inner) return false
  }
  if (ell(0, 0.14, 0.125, 0.14)) return true
  if (ell(0.03, 0.6, 0.185, 0.135)) return true
  if (v >= 0.12 && v <= 0.62) {
    const t = (v - 0.12) / 0.5
    if (u >= -0.12 - 0.05 * t && u <= 0.11 + 0.05 * t) return true
  }
  return false
}
// jedna sablona = povodny tvar z v1.0.0 (lava noha; prava je zrkadlo)
// ---- hladky obrys podrazky ako uzavrety centripetalny Catmull-Rom spline ----
// body (u, v) pre lavu nohu: u>0 = vnutorna strana (palec), v 0 patka .. 1 spicka prstov
// obrys sa navzorkuje na ~480 bodov a bunka patri do podrazky, ak >= 50 % jej plochy je vnutri
// (supersampling 4x4) -> ziadne zuby ani ostre rohy pri lubovolnej vyske
function catmullRomClosed(P, per = 40) {
  const n = P.length, out = []
  const d = (a, b) => Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])))
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n]
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3)
    for (let k = 0; k < per; k++) {
      const t = t1 + ((t2 - t1) * k) / per
      const L = (a, b, ta, tb) => [0, 1].map((j) => ((tb - t) * a[j] + (t - ta) * b[j]) / (tb - ta))
      const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3)
      const B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3)
      out.push(L(B1, B2, t1, t2))
    }
  }
  return out
}
function polyContains(poly, x, y) {
  let ins = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins
  }
  return ins
}
function splineSole(ctrl) {
  const poly = catmullRomClosed(ctrl)
  // rychle: pre kazdy riadok vzoriek (v) sa raz spocitaju priesecniky obrysu (scanline), potom je test O(pocet priesecnikov)
  const scan = new Map()
  const xs = (v) => {
    let r = scan.get(v)
    if (!r) {
      r = []
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j]
        if ((yi > v) !== (yj > v)) r.push(((xj - xi) * (v - yi)) / (yj - yi) + xi)
      }
      r.sort((a, b) => a - b)
      if (scan.size > 4000) scan.clear()
      scan.set(v, r)
    }
    return r
  }
  const f = (u, v) => { let n = 0; for (const x of xs(v)) { if (x > u) n++ } return (n & 1) === 1 }
  f.poly = poly
  f.cover = true
  return f
}
// spolocne: patka (uzsia, okruhla), vonkajsia hrana, bruska (siroka pod palcom) a jej horna hrana
// ako v1.0.0 (prsty sedia rovnako). Lisi sa len vnutorna klenba.
const HEEL_OUT = [[-0.085, 0.03], [-0.118, 0.1], [-0.125, 0.19], [-0.128, 0.3], [-0.138, 0.42], [-0.155, 0.53], [-0.162, 0.62], [-0.148, 0.68]]
const BALL_TOP = [[-0.11, 0.715], [-0.04, 0.735], [0.04, 0.742], [0.12, 0.725], [0.18, 0.69], [0.21, 0.635]]
const HEEL_IN = [[0.116, 0.105], [0.09, 0.038], [0.0, 0.004]]
// klenba: asymetricka, najhlbsie miesto blizsie k patke, mierny nabeh od brusky (variant B)
const ARCH_B = [[0.188, 0.585], [0.11, 0.525], [0.025, 0.46], [-0.022, 0.39], [-0.028, 0.33], [0.012, 0.255], [0.088, 0.183]]
const SOLE_B = splineSole([...HEEL_OUT, ...BALL_TOP, ...ARCH_B, ...HEEL_IN])
// jedna sablona: hladky spline obrys (variant B), lava noha; prava je zrkadlo
const PRINT_TEMPLATES = [{ sole: SOLE_B, toes: TOES }]
// tvar otlacku v bunkach - podrazka presne ako v1.0.0, proporcionalne zvacsena (stlpce = 2 x riadky);
// prsty v povodnej velkosti, ale vzdy 5 samostatnych: medzi sebou aj od brusky aspon 1 bunka (aj diagonalne)
// a posunute k bruske tak, aby medzera bola len ~1 bunka
function printShape(side, rows, tpl) {
  const T = PRINT_TEMPLATES[tpl % PRINT_TEMPLATES.length]
  const cols = rows * 2
  const halfW = Math.ceil(0.23 * cols)
  const mirror = side === "right" ? -1 : 1
  const K = (r, c) => r * 4096 + (c + 2048)
  const occ = new Set()
  const cells = [], toeSizes = []
  for (let r = 0; r < rows; r++) {
    const v = (rows - r - 0.5) / rows
    for (let c = -halfW; c <= halfW; c++) {
      let hit
      if (T.sole.cover) { // podiel plochy bunky vnutri obrysu (4x4 vzorky) -> hladky okraj bez zubov
        let n = 0
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (T.sole((mirror * (c + (i + 0.5) / 4)) / cols, (rows - r - (j + 0.5) / 4) / rows)) n++
        hit = n >= 8
      } else hit = T.sole((mirror * (c + 0.5)) / cols, v)
      if (hit) { occ.add(K(r, c)); cells.push([r, c]) }
    }
  }
  const sole = new Set(occ)
  const near = (set, r, c) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (set.has(K(r + dr, c + dc))) return true; return false }
  const clash = (r, c) => near(occ, r, c)
  const maxShift = Math.max(1, Math.round(rows * 0.1))
  let ti = 0
  for (const [cx, cy, rx, ry] of T.toes) {
    let mine = []
    for (let r = 0; r < rows; r++) {
      const v = (rows - r - 0.5) / rows
      for (let c = -halfW; c <= halfW; c++) { const u = (mirror * (c + 0.5)) / cols; if (((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1) mine.push([r, c]) }
    }
    const r0 = Math.round(rows - cy * rows - 0.5), c0 = Math.round(mirror * cx * cols - 0.5)
    if (!mine.length) mine = [[r0, c0]] // prst pri malom rozliseni: aspon 1 bunka
    // posun prst dole k bruske, kym od nej zostane 1 bunka medzera (povodna velkost prsta)
    let k = 0, dx = 0
    if (ti === 0) { // palec ostava presne tam, kde bol
      while (k < maxShift && mine.every(([r, c]) => r + k + 1 < rows && !near(sole, r + k + 1, c))) k++
    } else { // male prsty: az tesne nad brusku (~1 bunka); rohy, ktore by sa brusky dotkli, sa orezu
      const keep = (kk) => mine.filter(([r, c]) => r + kk < rows && !near(sole, r + kk, c)).length
      const need = Math.max(1, Math.ceil(mine.length * 0.7))
      while (k < rows && keep(k + 1) >= need) k++
    }
    ti++
    mine = mine.map(([r, c]) => [r + k, c + dx]).filter(([r, c]) => !clash(r, c)) // oddel od susednych prstov aj brusky
    if (!mine.length) { // prst sa stratil -> zrekonstruuj ho ako samostatny vankusik co najblizsie k povodnemu miestu
      search: for (let d = 0; d <= 8; d++) for (const dc of [0, -mirror, mirror, -2 * mirror, 2 * mirror]) {
        for (const r of [r0 + k - d, r0 + k + d]) if (!clash(r, c0 + dc)) { mine = [[r, c0 + dc]]; break search }
      }
    }
    for (const [r, c] of mine) { occ.add(K(r, c)); cells.push([r, c]) }
    toeSizes.push(mine.length)
  }
  let minC = Infinity, maxC = -Infinity, minR = Infinity
  for (const [r, c] of cells) { if (c < minC) minC = c; if (c > maxC) maxC = c; if (r < minR) minR = r }
  // posun, aby najlavejsia bunka bola v stlpci 0 a horny riadok nebol prazdny
  return { rows: rows - minR, width: maxC - minC + 1, cells: cells.map(([r, c]) => [r - minR, c - minC]), toeSizes }
}
// pocet samostatnych prstov (8-susedne komponenty okrem podrazky) - pre automaticku kontrolu
function countToeBlobs(shape) {
  const set = new Set(shape.cells.map(([r, c]) => r * 4096 + c))
  const seen = new Set(), sizes = []
  for (const k of set) {
    if (seen.has(k)) continue
    let n = 0
    const st = [k]; seen.add(k)
    while (st.length) {
      const x = st.pop(); n++
      const r = Math.floor(x / 4096), c = x % 4096
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const y = (r + dr) * 4096 + (c + dc)
        if (set.has(y) && !seen.has(y)) { seen.add(y); st.push(y) }
      }
    }
    sizes.push(n)
  }
  sizes.sort((a, b) => b - a)
  return { blobs: sizes.length - 1, sizes: sizes.slice(1) } // najvacsi komponent = podrazka
}
// otlacky (jeden alebo par vedla seba) velke: ~80-90 % vysky chatu, nikdy menej ako 1/3,
// vzdy cele vnutri okna chatu, na nahodnej vodorovnej pozicii
function buildPrints(sides, w, h, covered, scale, tpl) {
  const GAP = 3
  const minRows = Math.max(6, Math.ceil(h / 3))
  let rows = Math.min(h - 1, Math.round(h * scale))
  let shapes
  for (;;) {
    shapes = sides.map((sd) => printShape(sd, rows, tpl))
    const total = shapes.reduce((a, sh) => a + sh.width, 0) + GAP * (shapes.length - 1)
    if (total <= w - 2) break
    if (rows > minRows) rows = Math.max(minRows, Math.floor(rows * 0.92))
    else if (rows > 6) rows-- // ani 1/3 sa nezmesti na sirku: radsej mensia, ale cela viditelna
    else return null
  }
  const blockW = shapes.reduce((a, sh) => a + sh.width, 0) + GAP * (shapes.length - 1)
  rows = Math.max(...shapes.map((sh) => sh.rows)) // skutocna vyska tvaru (bez prazdnych riadkov)
  const cands = []
  let best = 0
  for (let top = 0; top <= h - rows - 1; top++) {
    const M = w - blockW >= 12 ? 5 : 1 // okraj 5 buniek pre 足 prud vedla otlacku (ak je miesto)
    for (let left = M; left <= w - blockW - M; left++) {
      let free = 0, n = 0, x = left
      for (const sh of shapes) { for (const [r, c] of sh.cells) { n++; if (!covered(top + r, x + c)) free++ } x += sh.width + GAP }
      const score = free / Math.max(1, n)
      cands.push({ top, left, score })
      if (score > best) best = score
    }
  }
  if (!cands.length) return null
  // nahodne miesto; mierne uprednostni miesta, kde je menej textu
  const good = cands.filter((c) => c.score >= best - 0.3)
  const pick = good[rnd(good.length)]
  const out = []
  let x = pick.left
  const colJ = new Map()
  for (const sh of shapes) {
    const cells = new Map()
    for (const [r0, c0] of sh.cells) {
      const r = pick.top + r0, c = x + c0
      // th = kedy sa bunka objavi (0..1 z 2 s): zhora nadol (prsty -> patka) ako padajuci dazd, mierne nahodne po stlpcoch
      if (!colJ.has(c)) colJ.set(c, Math.random() * 0.12)
      const th = Math.min(0.97, 0.82 * (r0 / rows) + colJ.get(c) + 0.06 * Math.random())
      cells.set(r * 4096 + c, { r, c, n: Math.random(), y: r0 / rows, th, lit: -1, edge: false, g: PRINT_GLYPHS[rnd(PRINT_GLYPHS.length)] })
    }
    for (const cell of cells.values()) {
      const { r, c } = cell
      cell.edge = !cells.has((r - 1) * 4096 + c) || !cells.has((r + 1) * 4096 + c) || !cells.has(r * 4096 + c - 1) || !cells.has(r * 4096 + c + 1)
    }
    out.push(cells)
    x += sh.width + GAP
  }
  return out
}

// 足 prud vedla otlacku: 2 bunky siroky, 2 bunky medzera od okraja, na vonkajsej strane (lavy vlavo, pravy vpravo)
const STREAM_KANJI = "足"
function printStreams(list, w, h) {
  const out = []
  list.forEach((cells, i) => {
    let minC = Infinity, maxC = -Infinity
    for (const cell of cells.values()) { if (cell.c < minC) minC = cell.c; if (cell.c > maxC) maxC = cell.c }
    const leftX = minC - 4, rightX = maxC + 3 // medzera 2 bunky
    const preferRight = list.length > 1 && i === list.length - 1
    const single = list.length === 1
    let x = preferRight ? (rightX + 1 <= w - 1 ? rightX : -1) : (leftX >= 0 ? leftX : single && rightX + 1 <= w - 1 ? rightX : -1) // pri pare nikdy medzi ne
    if (x < 0) { out.push(null); return }
    out.push({ x, n: Array.from({ length: h }, () => Math.random()) })
  })
  return out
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
    this._mxScroll = 0 // kolko riadkov sme odscrollovali hore od najnovsieho
    this._mxMaxScroll = 0
    this._mxLastScroll = 0
    this._mxProf = { n: 0, ms: 0, max: 0 }
  }
  // koliesko mysi: overlay je navrchu, takze scroll dostane on -> scrollujeme vlastny vypis
  mxScrollBy(n) {
    const next = Math.max(0, Math.min(this._mxMaxScroll, this._mxScroll + n))
    this._mxLastScroll = Date.now()
    if (next !== this._mxScroll) { this._mxScroll = next; this.requestRender() }
  }
  onMouseEvent(event) {
    if (event.type !== "scroll" || !event.scroll) return
    if (typeof globalThis.__mxWheel === "number") globalThis.__mxWheel++
    const d = event.scroll.direction
    const n = 3 * Math.max(1, Math.round(Math.abs(event.scroll.delta ?? 1)))
    if (d === "up") this.mxScrollBy(n)
    else if (d === "down") this.mxScrollBy(-n)
    event.stopPropagation()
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
  // sides = ["left"] / ["right"] / ["left","right"] (par vedla seba), tpl = cislo sablony
  mxPrints(sides, totalMs, tpl) {
    // 2 s vykreslenie dazdom (zhora nadol, prsty -> patka), potom 3-7 s viditelna (vratane ~1.2 s rozpadu spat do dazda)
    const total = totalMs ?? 3000 + Math.random() * 4000
    const group = { sides, scale: 0.8 + Math.random() * 0.1, tpl: tpl ?? 0, w: 0, h: 0, cells: null }
    // novy otlacok nahradi predosly (aby sa velke otlacky neprekryvali)
    this._mxPrintList = [{ group, start: Date.now(), hold: Math.max(600, total - 1200) }]
  }
  _mxPrintStates(covered) {
    const out = []
    const reveal = 2.0, dissolve = 1.2
    for (const f of this._mxPrintList ?? []) {
      const t = (Date.now() - f.start) / 1000
      const hold = f.hold / 1000
      if (t > reveal + hold + dissolve) { f.done = true; continue }
      const g = f.group
      if (!g.cells || g.w !== this._mxW || g.h !== this._mxH) {
        g.w = this._mxW; g.h = this._mxH
        g.cells = buildPrints(g.sides, g.w, g.h, covered, g.scale, g.tpl)
      }
      if (!g.cells) { f.done = true; continue }
      if (!g.streams) g.streams = printStreams(g.cells, g.w, g.h)
      g.cells.forEach((cells, i) => out.push({ f: { cells, stream: g.streams[i] }, t, reveal, hold, dissolve }))
    }
    this._mxPrintList = (this._mxPrintList ?? []).filter((f) => !f.done)
    return out
  }
  renderSelf(buffer) {
    const w = this.width, h = this.height, x0 = this.x, y0 = this.y
    if (w <= 0 || h <= 0) return
    this._mxLayout(w, h)
    buffer.fillRect(x0, y0, w, h, C.bg)
    // vypis ide normalne riadok za riadkom, najnovsi dole; dazd je okolo a nad nim
    const t0 = performance.now()
    const lines = this._mxFeed(Math.max(10, w - 2), Math.max(0, h - 2), this)
    const textAt = new Map()
    const top = h - lines.length
    for (let i = 0; i < lines.length; i++) if (lines[i]) textAt.set(top + i, lines[i])
    const covered = (r, x) => {
      const t = textAt.get(r)
      if (!t) return false
      if (t.kind === "code" || t.kind === "add" || t.kind === "del" || t.kind === "ctx") return true
      return x <= t.text.length + 1
    }
    const prints = this._mxPrintStates(covered)
    let dim = 0
    for (const { t, reveal, hold, dissolve } of prints) dim = Math.max(dim, t < reveal ? t / reveal : t < reveal + hold ? 1 : 1 - (t - reveal - hold) / dissolve)
    const DIM = new Map([[C.head, C.l2], [C.l3, C.l1], [C.l2, C.l1], [C.l1, C.l0], [C.l0, C.l0]])
    for (let x = 0; x < w; x++) {
      const d = this._mxDrops[x]
      const head = Math.floor(d.y)
      const col = this._mxChars[x]
      for (let r = Math.max(0, head - d.len); r <= Math.min(h - 1, head); r++) {
        if (covered(r, x)) continue
        const dist = head - r
        let fg = dist === 0 ? C.head : dist <= 2 ? C.l3 : dist <= d.len * 0.45 ? C.l2 : dist <= d.len * 0.8 ? C.l1 : C.l0
        if (dim > 0.5) fg = DIM.get(fg) // pocas otlacku dazd stmavne, aby vynikla
        buffer.setCell(x0 + x, y0 + r, col[r], fg, C.bg)
      }
    }
    // otlacok: dazd ho "vykresli" zhora nadol, chvilu drzi a potom sa rozsype spat do dazda
    for (const [r, item] of textAt) {
      if (item.kind === "code") {
        // kod v standardnych farbach OpenCode
        buffer.fillRect(x0, y0 + r, w, 1, CODE.bg)
        let x = x0 + 2
        for (const seg of (item._hl ??= highlight(item.text, item.lang))) {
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
    // otlacky: len do buniek dazda, text a kod ostavaju nedotknute (miesto sa vybera tam, kde je najmenej textu)
    for (const { f, t, reveal, hold, dissolve } of prints) {
      const fade = t > reveal + hold ? (t - reveal - hold) / dissolve : 0
      const st = f.stream
      if (st) { // 足 prud: hlava zhora nadol za cas vykreslovania, stopa ostava, zmizne spolu s otlackom
        const head = Math.min(h - 1, Math.floor((t / reveal) * h))
        for (let r = 0; r <= head; r++) {
          if (covered(r, st.x) || covered(r, st.x + 1)) continue // nikdy cez text ani kod
          if (fade > 0 && st.n[r] < fade) continue
          const dist = head - r
          const fg = t < reveal && dist === 0 ? C.head : t < reveal && dist <= 2 ? C.l3 : fade > 0.5 ? C.l1 : C.l2
          buffer.drawText(STREAM_KANJI, x0 + st.x, y0 + r, fg, C.bg) // siroky znak: zaberie bunky x a x+1
        }
      }
      for (const cell of f.cells.values()) {
        if (covered(cell.r, cell.c)) continue // nikdy cez text ani bloky kodu - len do buniek dazda
        if (cell.lit < 0) { // este nevykreslena: front ide zhora nadol; kvapka, ktora prave prechadza bunkou tesne pred frontom, ju "zapali" skor
          const p = t / reveal
          let on = p >= cell.th
          if (!on && p >= cell.th - 0.15) { const d = this._mxDrops[cell.c]; if (d) { const hd = Math.floor(d.y); on = hd >= cell.r && hd - cell.r <= 2 } }
          if (!on) continue
          cell.lit = t
        }
        const fresh = t - cell.lit < 0.25 // prave vykreslena bunka chvilu svieti ako hlava kvapky
        if (fade > 0 && cell.n < fade) continue
        if (Math.random() < 0.04) cell.g = PRINT_GLYPHS[rnd(PRINT_GLYPHS.length)] // jemne blikanie
        const ch = cell.g
        const fg = fresh ? C.head : cell.edge ? (fade > 0.5 ? C.l3 : C.head) : fade > 0.5 ? C.l2 : C.l3
        buffer.setCell(x0 + cell.c, y0 + cell.r, ch, fg, C.bg, cell.edge ? BOLD : 0) // bez farby pozadia (styl v1.0.0)
      }
    }
    if (this._mxScroll > 0) { // ukazovatel, ze nie sme dole
      const tag = ` ↓ ${this._mxScroll} riadkov nizsie · PgDn `
      buffer.drawText(tag, x0 + Math.max(0, w - tag.length - 1), y0 + h - 1, C.bg, C.text, BOLD)
    }
    const dt = performance.now() - t0
    this._mxProf.n++; this._mxProf.ms += dt; if (dt > this._mxProf.max) this._mxProf.max = dt
  }
}

export default Plugin.define({
  id: "rfs.matrix.tui",
  setup(context) {
    const cleanups = []
    let enabled = readState().enabled === true
    const views = new Set()
    const feeds = new Map() // rootSessionID -> [{kind, text}]
    const fver = new Map() // rootSessionID -> verzia feedu (zmena = treba prepocitat riadky)
    const bump = (sid) => fver.set(sid, (fver.get(sid) ?? 0) + 1)
    const MAX_SEED_MSGS = 200, MAX_ENTRIES = 600
    let lastSession

    const root = (id) => { try { return context.data.session.root(id) || id } catch { return id } }
    const currentSession = () => { try { const r = context.ui.router.current(); return r?.type === "session" ? root(r.sessionID) : undefined } catch { return undefined } }

    const seed = (sid) => {
      const list = []
      try {
        const msgs = context.data.session.message.list(sid) ?? []
        for (const m of msgs.slice(-MAX_SEED_MSGS)) {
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
      feeds.set(sid, list.slice(-MAX_ENTRIES))
      bump(sid)
    }
    const feedOf = (sid) => { if (!feeds.has(sid)) seed(sid); return feeds.get(sid) }
    const push = (sid, kind, text) => {
      const f = feedOf(root(sid))
      f.push({ kind, text })
      while (f.length > MAX_ENTRIES) f.shift()
      bump(root(sid))
      return f[f.length - 1]
    }
    const live = new Map() // "sid:type" -> entry ktoru dopisujeme
    const append = (sid, kind, prefix, delta) => {
      const key = root(sid) + ":" + kind
      let e = live.get(key)
      if (!e) { e = push(sid, kind, prefix); live.set(key, e) }
      e.text = (e.text + delta).slice(-20000)
      bump(root(sid))
    }

    // riadky pre citatelne riadky: zalomene na sirku, najnovsie na konci
    // vsetky riadky feedu zalomene na sirku (cache podla verzie feedu a sirky), najnovsie na konci
    let flat = { sid: null, width: 0, ver: -1, lines: [] }
    const flatFor = (sid, width) => {
      const f = feedOf(sid)
      const ver = fver.get(sid) ?? 0
      if (flat.sid === sid && flat.width === width && flat.ver === ver) return flat.lines
      const lines = []
      for (const e of f) {
        const el = entryLines(e, width) // kazdy zaznam ma vlastnu cache, prepocita sa len zmeneny
        if (!el.length) continue
        if (lines.length) lines.push(null) // prazdny riadok medzi blokmi (je v nom dazd)
        for (const l of el) lines.push(l)
      }
      flat = { sid, width, ver, lines }
      return lines
    }
    // len viditelne okno riadkov (podla scrollu), nic viac sa nekresli
    const linesFor = (width, count, view) => {
      const sid = currentSession()
      if (!sid || count <= 0) return []
      const all = flatFor(sid, width)
      const total = all.length
      if (view) {
        // ked pride novy text a user je odscrollovany hore, drzime mu poziciu
        if (view._mxSid === sid && view._mxWidth === width && view._mxScroll > 0 && total > view._mxTotal) view._mxScroll += total - view._mxTotal
        if (view._mxSid !== sid) view._mxScroll = 0
        view._mxSid = sid; view._mxWidth = width; view._mxTotal = total
        view._mxMaxScroll = Math.max(0, total - count)
        if (view._mxScroll > view._mxMaxScroll) view._mxScroll = view._mxMaxScroll
      }
      const off = view?._mxScroll ?? 0
      const end = total - off
      return all.slice(Math.max(0, end - count), end)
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

    // raz za minutu otlacok: lavy, o minutu pravy, dookola
    const PRINT_EVERY_MS = 60000
    let nextPrintAt = Date.now() + PRINT_EVERY_MS
    let nextSide = "left"
    let nextTpl = 0
    const showPrints = (side, holdMs) => {
      const sides = side === "both" ? ["left", "right"] : [side]
      const tpl = nextTpl
      nextTpl = (nextTpl + 1) % PRINT_TEMPLATES.length // kazdy dalsi otlacok = dalsia sablona
      for (const v of views) v.mxPrints(sides, holdMs, tpl)
      log(`print ${sides.join("+")} tpl=${tpl} views=${views.size}`)
    }
    const SCROLL_PAUSE_MS = 400
    // PageUp / PageDown: len pocuvame (nic neblokujeme), natívne OpenCode bindingy ostavaju
    try {
      const onKey = (key) => {
        if (!enabled) return
        const name = key?.name
        const up = name === "pageup" || name === "kppageup", down = name === "pagedown" || name === "kppagedown"
        if (!up && !down) return
        for (const v of views) if (v.visible) v.mxScrollBy((up ? 1 : -1) * Math.max(3, v.height - 4))
      }
      // prepend: OpenCode zastavi PageUp/PageDown vo vlastnom handleri, my ich musime vidiet skor (nic neblokujeme)
      const ki = context.renderer.keyInput
      if (ki.prependListener) ki.prependListener("keypress", onKey); else ki.on("keypress", onKey)
      cleanups.push(() => ki.off("keypress", onKey))
    } catch (err) { log("keyInput failed: " + err) }
    // profil (OPENCODE_MATRIX_PROF=1): cas celeho snimku OpenCode a cas nasho kreslenia
    if (process.env.OPENCODE_MATRIX_PROF) {
      const R = context.renderer
      try { R.setGatherStats?.(true) } catch {}
      globalThis.__mxWheel = 0
      const pt = setInterval(() => {
        let st = {}
        try { st = R.getStats?.() ?? {} ; R.resetStats?.() } catch {}
        let mine = ""
        for (const v of views) { const p = v._mxProf; if (p) { mine += ` overlay n=${p.n} avg=${(p.ms / Math.max(1, p.n)).toFixed(2)}ms max=${p.max.toFixed(1)}ms scroll=${v._mxScroll}/${v._mxMaxScroll} lines=${v._mxTotal}`; v._mxProf = { n: 0, ms: 0, max: 0 } } }
        log(`PROF(v6.1) frames=${st.frameTimes?.length ?? "?"}/3s fps=${st.fps} avgFrame=${(st.averageFrameTime ?? 0).toFixed(2)}ms maxFrame=${(st.maxFrameTime ?? 0).toFixed(1)}ms wheelToOverlay=${globalThis.__mxWheel}${mine}`)
        globalThis.__mxWheel = 0
      }, 3000)
      cleanups.push(() => clearInterval(pt))
    }
    const timer = setInterval(() => {
      try {
        if (!refresh()) return
        const sid = currentSession()
        if (sid !== lastSession) { lastSession = sid; if (sid) seed(sid) }
        if (Date.now() >= nextPrintAt) { nextPrintAt = Date.now() + PRINT_EVERY_MS; showPrints(nextSide); nextSide = nextSide === "left" ? "right" : "left" }
        for (const v of views) {
          // pocas scrollovania (a 400 ms po nom) dazd stoji -> scroll je plynuly
          if (Date.now() - v._mxLastScroll < SCROLL_PAUSE_MS) continue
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
          message: enabled ? "Wake up, Neo..." : "Standard OpenCode output.",
          variant: enabled ? "success" : "info",
          duration: 2000,
        })
      } catch (error) {
        log("toggle error: " + (error?.stack || error))
        context.ui.toast.show({ title: "Matrix", message: String(error?.message || error), variant: "error" })
      }
    }

    // /matrix <prikaz> [left|right] = jeden otlacok, <prikaz2> = oba naraz (prikazy su v regulernom vyraze nizsie)
    const printCommand = (a, totalMs) => {
      const m = /^(\x66oot|\x66eet|\x74apka|\u0165apka|\x74apky|\u0165apky)(?:\s+(\S+))?\s*$/.exec(a)
      if (!m) return false
      const both = /^(\x66eet|\x74apky|\u0165apky)$/.test(m[1]) && !m[2]
      let side
      if (both) side = "both"
      else if (m[2] && /^(r|right|prava|pravá|p)$/.test(m[2])) side = "right"
      else if (m[2] && /^(l|left|lava|ľavá|lavá)$/.test(m[2])) side = "left"
      else { side = nextSide; nextSide = side === "left" ? "right" : "left" }
      if (!enabled) toggle(true)
      showPrints(side, totalMs)
      try { context.ui.toast.show({ message: `Matrix: ${side === "both" ? "left + right" : side}`, variant: "info" }) } catch {}
      return true
    }
    // Ctrl+P menu: len "Matrix: On" a "Matrix: Off". /matrix [on|off|...] funguje pisane, ostatne podprikazy v menu nie su.
    context.keymap.layer(() => ({
      mode: "global",
      commands: [{
        id: "rfs.matrix.on",
        title: "Matrix: On",
        group: "Matrix",
        palette: true,
        run: () => toggle(true),
      }, {
        id: "rfs.matrix.off",
        title: "Matrix: Off",
        group: "Matrix",
        palette: true,
        run: () => toggle(false),
      }, {
        id: "rfs.matrix.toggle",
        title: "Matrix: On/Off",
        group: "Matrix",
        bind: "<leader>k",
        palette: false,
        slash: { name: "matrix", aliases: ["neo"], arguments: true },
        run: (input) => {
          const a = String(input ?? "").trim().toLowerCase()
          if (printCommand(a)) return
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
      if (ce) { const f = feedOf(root(d.sessionID)); f.push(ce); while (f.length > MAX_ENTRIES) f.shift(); bump(root(d.sessionID)) }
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
    // selftest: rovnaky prikaz ako /matrix <OPENCODE_MATRIX_CMD> (napr. "on")
    if (mode === "off" && !globalThis.__rfsMatrixSelftest) {
      globalThis.__rfsMatrixSelftest = true
      setTimeout(() => { toggle(false); log("SELFTEST off") }, 2500)
    }
    if ((mode === "cmd" || mode === "cmdT") && !globalThis.__rfsMatrixSelftest) {
      globalThis.__rfsMatrixSelftest = true
      setTimeout(() => {
        toggle(true)
        if (mode === "cmdT") { try { context.keymap.dispatch("terminal.toggle") } catch (e) { log("dispatch err " + e) } }
        // dlhsie drzanie len pre screenshot (OPENCODE_MATRIX_HOLD ms)
        setTimeout(() => log(`SELFTEST cmd "${process.env.OPENCODE_MATRIX_CMD}" -> ${printCommand(String(process.env.OPENCODE_MATRIX_CMD ?? "").toLowerCase(), Number(process.env.OPENCODE_MATRIX_HOLD) || undefined)}`), 3000)
      }, 2500)
    }
    if (/^print[LRB]T?$/.test(mode ?? "") && !globalThis.__rfsMatrixSelftest) {
      globalThis.__rfsMatrixSelftest = true
      setTimeout(() => {
        toggle(true)
        if (mode.endsWith("T")) { try { context.keymap.dispatch("terminal.toggle") } catch (e) { log("dispatch err " + e) } }
        setTimeout(() => showPrints(mode.startsWith("printL") ? "left" : mode.startsWith("printB") ? "both" : "right", 32000), 1500) // dlhsie len pre screenshot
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

    log(`setup ok v6.2 (enabled=${enabled}, opencode ${context.app?.version}, ${context.renderer?.width}x${context.renderer?.height})`)
    return () => { for (const c of cleanups) { try { c() } catch {} } log("cleanup") }
  },
})
