// automaticka kontrola: kazda sablona (L aj P) ma presne 5 samostatnych prstov pri kazdej velkosti
import fs from "fs"
const src = fs.readFileSync(new URL("../plugin/tui.js", import.meta.url), "utf8")
const a = src.indexOf("// ---- tapka (otlacok bosej nohy)"), b = src.indexOf("// ťapky (jedna alebo par")
const api = new Function(src.slice(a, b).replace(/^const FOOT_GLYPHS.*$/m, "") + ";return { FOOT_TEMPLATES, footShape, countToeBlobs }")()
const { FOOT_TEMPLATES, footShape, countToeBlobs } = api
let fail = 0
const lo = +(process.argv[2] || 7), hi = +(process.argv[3] || 60)
for (let t = 0; t < FOOT_TEMPLATES.length; t++) {
  const res = {}
  for (const side of ["left", "right"]) {
    let bad = []
    for (let rows = lo; rows <= hi; rows++) {
      const sh = footShape(side, rows, t)
      const { blobs } = countToeBlobs(sh)
      if (blobs !== 5) bad.push(`${rows}r:blobs=${blobs}`)
    }
    res[side] = bad.length ? "FAIL " + bad.slice(0, 6).join(" ") + (bad.length > 6 ? ` (+${bad.length - 6})` : "") : "OK"
    if (bad.length) fail++
  }
  console.log(`T${t + 1} ${"v1.0.0"}: left ${res.left} | right ${res.right}`)
}
console.log(fail ? `TOE CHECK FAILED (${fail})` : "TOE CHECK PASSED: 5 toes in every template, L+R, rows " + lo + "-" + hi)
process.exit(fail ? 1 : 0)
