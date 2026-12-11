import { readFileSync, writeFileSync } from 'node:fs'
import { readItems } from './lib.mjs'
const cache = JSON.parse(readFileSync('tools/image-cache.json','utf8'))
const { items } = readItems(process.argv[2])
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ')
const toks = s => new Set(fold(s).split(/\s+/).filter(t => t.length >= 3 && !/^\d+$/.test(t)))
const keep = [], reject = []
for (const it of items) {
  const c = cache[it.barcode]; if (!c?.ok) continue
  const a = toks(it.n), b = toks(c.off)
  const common = [...a].filter(t => [...b].some(u => u.includes(t) || t.includes(u)))
  const score = a.size ? common.length / a.size : 0
  ;(score >= 0.5 ? keep : reject).push({ code: it.barcode, shop: it.n, off: c.off })
}
writeFileSync('tools/image-reject.json', JSON.stringify([...new Set(reject.map(r => r.code))]))
console.log('keep', keep.length, 'reject', reject.length)
keep.sort(() => Math.random() - 0.5).slice(0, 40).forEach(r => console.log(`${r.shop}  <->  ${r.off}`))
