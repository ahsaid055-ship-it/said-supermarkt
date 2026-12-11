// Decide which downloaded product photos are shown on the site.
//
//   node tools/review-images.mjs <Artikel.csv> sheet <out.html>   -> contact sheet of photos that need a human look
//   node tools/review-images.mjs <Artikel.csv> apply               -> writes tools/image-reject.json
//
// A photo is used when the Open Food Facts product name agrees with the shop's name (score >= 0.5),
// unless a person rejected it, or when a person approved it after looking (tools/image-review.json).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { readItems } from './lib.mjs'

const [csv, mode = 'apply', out] = process.argv.slice(2)
const cache = JSON.parse(readFileSync('tools/image-cache.json', 'utf8'))
const manual = existsSync('tools/image-review.json')
  ? JSON.parse(readFileSync('tools/image-review.json', 'utf8'))
  : { approve: [], reject: [] }
const approve = new Set(manual.approve), reject = new Set(manual.reject)

const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ')
const toks = (s) => new Set(fold(s).split(/\s+/).filter((t) => t.length >= 3 && !/^\d+$/.test(t)))

const { items } = readItems(csv)
const rows = []
const seen = new Set()
for (const it of items) {
  const c = cache[it.barcode]
  if (!c?.ok || seen.has(it.barcode)) continue
  seen.add(it.barcode)
  const a = toks(it.n), b = toks(c.off || '')
  const common = [...a].filter((t) => [...b].some((u) => u.includes(t) || t.includes(u)))
  const score = a.size ? common.length / a.size : 0
  rows.push({ code: it.barcode, shop: it.n, off: c.off || '', score, file: existsSync(`public/img/p/${it.barcode}.jpg`) })
}

const decided = (r) => approve.has(r.code) || reject.has(r.code)
const use = (r) => !reject.has(r.code) && (approve.has(r.code) || r.score >= 0.5)

if (mode === 'sheet') {
  const todo = rows.filter((r) => r.file && !decided(r)).sort((x, y) => x.score - y.score)
  const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch])
  const cards = todo.map((r, i) => `<div class="c"><b>${i + 1}</b><img src="http://localhost:5173/img/p/${r.code}.jpg"><p>${esc(r.shop)}</p><small>${esc(r.off)} · ${r.score.toFixed(2)}</small></div>`).join('\n')
  writeFileSync(out, `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff;font:11px/1.2 Arial;display:grid;grid-template-columns:repeat(8,1fr);gap:4px;padding:4px}
.c{border:1px solid #ccc;padding:3px;position:relative}.c b{position:absolute;top:2px;left:2px;background:#000;color:#fff;padding:1px 4px;font-size:12px}
img{width:100%;height:110px;object-fit:contain;background:#f4f4f4}p{margin:2px 0 0;font-weight:bold;height:2.4em;overflow:hidden}small{color:#666;display:block;height:2.4em;overflow:hidden}
</style>${cards}<script>window.CODES=${JSON.stringify(todo.map((r) => r.code))}</script>`)
  writeFileSync(out.replace(/\.html$/, '.json'), JSON.stringify(todo.map((r, i) => ({ i: i + 1, code: r.code, shop: r.shop, off: r.off }))))
  console.log(`sheet: ${todo.length} photos to look at -> ${out}`)
} else {
  const rej = rows.filter((r) => !use(r)).map((r) => r.code)
  writeFileSync('tools/image-reject.json', JSON.stringify(rej))
  console.log(`photos used: ${rows.filter(use).length}, not used: ${rej.length}, undecided low-score: ${rows.filter((r) => !decided(r) && r.score < 0.5).length}`)
}
