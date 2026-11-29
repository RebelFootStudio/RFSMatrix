// regresna kontrola: prompt, terminal, sidebar a stavovy riadok maju tmavozelene pozadie #020a03
// (cierne #000000 je len chat s dazdom - to kresli overlay pluginu, nie tema)
import fs from "fs"
const GREEN = "#020a03"
const t = JSON.parse(fs.readFileSync(new URL("../themes/matrix-rain.json", import.meta.url), "utf8"))
const get = (path) => path.split(".").reduce((o, k) => o?.[k], t.base)
const resolve = (v, d = 0) => (typeof v === "string" && v.startsWith("$") && d < 10 ? resolve(get(v.slice(1)) ?? (typeof get(v.slice(1) + ".base") === "string" ? get(v.slice(1) + ".base") : undefined), d + 1) : v)
const checks = {
  "background.base (terminal, status bar, panes)": resolve(get("background.base")),
  "background.raised.base (prompt, sidebar)": resolve(get("background.raised.base")),
  "background.formfield.base (input box)": resolve(get("background.formfield.base")),
}
let fail = 0
for (const [k, v] of Object.entries(checks)) { const ok = String(v).toLowerCase() === GREEN; if (!ok) fail++; console.log(`${ok ? "OK  " : "FAIL"} ${k} = ${v}`) }
const src = fs.readFileSync(new URL("../plugin/tui.js", import.meta.url), "utf8")
const chatBlack = /bg: RGBA\.fromHex\("#000000"\)/.test(src) && /buffer\.fillRect\(x0, y0, w, h, C\.bg\)/.test(src)
console.log(`${chatBlack ? "OK  " : "FAIL"} chat overlay fills black #000000`); if (!chatBlack) fail++
console.log(fail ? `THEME CHECK FAILED (${fail})` : "THEME CHECK PASSED")
process.exit(fail ? 1 : 0)
