// Fetches REAL product photos from Open Food Facts (https://world.openfoodfacts.org, CC BY-SA)
// for products whose barcode is a valid EAN. Only products that actually exist there get a picture.
// Resumable: results are cached in tools/image-cache.json.
//
// Usage: node tools/fetch-images.mjs "<path to Artikel.csv>"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readItems, validEan } from './lib.mjs'

const csvPath = process.argv[2]
if (!csvPath) { console.error('Usage: node tools/fetch-images.mjs "<path to Artikel.csv>"'); process.exit(1) }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const imgDir = resolve(root, 'public', 'img', 'p')
const cachePath = resolve(root, 'tools', 'image-cache.json')
mkdirSync(imgDir, { recursive: true })
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {}

const { items } = readItems(csvPath)
// Only barcodes that map to exactly one product name (ambiguous barcodes would show wrong pictures).
const byCode = new Map()
for (const it of items) {
  if (!validEan(it.barcode)) continue
  const set = byCode.get(it.barcode) || new Set()
  set.add(it.n.toLowerCase())
  byCode.set(it.barcode, set)
}
const codes = [...byCode.entries()].filter(([, names]) => names.size === 1).map(([c]) => c)
console.log(`valid unique barcodes: ${codes.length}, already cached: ${codes.filter((c) => cache[c]).length}`)

const UA = 'SaidSupermarktShop/1.0 (product photos for a local shop website)'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// The search API accepts many comma-separated codes per request (much gentler on the rate limit).
const BATCH = 40
const todo = codes.filter((c) => !cache[c])
for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH)
  let data
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/search?code=${batch.join(',')}&fields=code,product_name,brands,image_front_small_url&page_size=100`, { headers: { 'User-Agent': UA } })
    if (res.status === 429) { console.log('rate limited, waiting 60 s'); await sleep(60000); i -= BATCH; continue }
    if (!res.ok) { console.log('http', res.status, '- retry in 15 s'); await sleep(15000); i -= BATCH; continue }
    data = await res.json()
  } catch (e) {
    console.log('error', e.message); await sleep(10000); i -= BATCH; continue
  }
  const found = new Map((data.products || []).map((p) => [String(p.code), p]))
  for (const code of batch) {
    const prod = found.get(code)
    const url = prod && prod.image_front_small_url
    if (!url) { cache[code] = { ok: false }; continue }
    try {
      const img = await fetch(url, { headers: { 'User-Agent': UA } })
      if (img.ok) {
        writeFileSync(resolve(imgDir, `${code}.jpg`), Buffer.from(await img.arrayBuffer()))
        cache[code] = { ok: true, off: `${prod.brands || ''} ${prod.product_name || ''}`.trim() }
      } else cache[code] = { ok: false }
    } catch { cache[code] = { ok: false } }
  }
  writeFileSync(cachePath, JSON.stringify(cache))
  console.log(`${Math.min(i + BATCH, todo.length)}/${todo.length} looked up, ${Object.values(cache).filter((v) => v.ok).length} images total`)
  await sleep(8000) // search endpoint: keep well below 10 requests/minute
}
writeFileSync(cachePath, JSON.stringify(cache))
console.log(`finished. images: ${Object.values(cache).filter((v) => v.ok).length} / ${codes.length}`)
