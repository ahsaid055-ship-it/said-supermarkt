// Builds public/products.json from the till export (Artikel.csv).
// Usage: node tools/build-products.mjs "<path to Artikel.csv>"
//
// Public-site rules:
//  - Tobacco ("Zigaretten") is NOT published (online tobacco advertising is restricted in Germany).
//  - Items that are sold out, have no/zero price or an implausible price are skipped.
//  - Names are tidied (spacing, weights like "200g" -> "200 g", capitalisation).
//  - Exact duplicates (same name + price) are merged.
//  - Barcodes are only included ("b") for products that have a real photo in public/img/p/<barcode>.jpg
//    (see tools/fetch-images.mjs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readItems } from './lib.mjs'

const csvPath = process.argv[2]
if (!csvPath) { console.error('Usage: node tools/build-products.mjs "<path to Artikel.csv>"'); process.exit(1) }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cachePath = resolve(root, 'tools', 'image-cache.json')
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {}
// products whose photo was rejected after manual/automatic review
const rejectPath = resolve(root, 'tools', 'image-reject.json')
const reject = new Set(existsSync(rejectPath) ? JSON.parse(readFileSync(rejectPath, 'utf8')) : [])

// "q" ranks the photos on the site: 2 = clean white background (shown first), 0 = very narrow or wide crop (shown last)
const quality = JSON.parse(readFileSync(resolve(root, 'tools', 'image-quality.json'), 'utf8'))
const clean = new Set(quality.clean)
const odd = new Set(quality.odd)

const { items, stats } = readItems(csvPath)
let withImage = 0
const out = items
  .map(({ n, c, p, barcode }) => {
    const hasImg = cache[barcode]?.ok && !reject.has(barcode) && existsSync(resolve(root, 'public', 'img', 'p', `${barcode}.jpg`))
    if (hasImg) withImage++
    if (!hasImg) return { n, c, p }
    const q = clean.has(barcode) ? 2 : odd.has(barcode) ? 0 : undefined
    return { n, c, p, b: barcode, ...(q !== undefined && { q }) }
  })
  .sort((a, b) => a.n.localeCompare(b.n, 'de'))

const target = resolve(root, 'public', 'products.json')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, JSON.stringify(out))
console.log(JSON.stringify({ ...stats, withImage }, null, 2))
console.log('written:', target)
