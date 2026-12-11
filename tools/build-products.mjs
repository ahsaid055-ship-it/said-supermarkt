// Builds public/products.json from the till export (Artikel.csv).
// Usage: node tools/build-products.mjs "<path to Artikel.csv>"
//
// Public-site rules:
//  - Tobacco ("Zigaretten") is NOT published (online tobacco advertising is restricted in Germany).
//  - Items that are sold out, have no/zero price or an implausible price are skipped.
//  - Names are tidied (spacing, weights like "200g" -> "200 g", capitalisation).
//  - Exact duplicates (same name + price) are merged.
//  - Barcodes, PLU and internal fields never leave this script.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const csvPath = process.argv[2]
if (!csvPath) {
  console.error('Usage: node tools/build-products.mjs "<path to Artikel.csv>"')
  process.exit(1)
}

const EXCLUDED_CATEGORIES = new Set(['Zigaretten', 'Diverse'])
const MAX_PRICE = 150

function parseCsv(text, delimiter = ';') {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) { row.push(field); field = '' }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (ch !== '\r') field += ch
  }
  if (field.length || row.length) { row.push(field); rows.push(row) }
  return rows
}

function tidyName(raw) {
  let s = raw.normalize('NFC').trim()
  // "200g" / "1,5l" / "2kg" -> "200 g" / "1,5 l" / "2 kg"
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|stk|st)\b/gi, ' $1 $2 ')
  s = s.replace(/\s+/g, ' ').trim()
  // Capitalise words that are entirely lower-case; keep words that already have capitals.
  s = s
    .split(' ')
    .map((w, i, arr) => {
      // keep units lower-case when they follow a number ("200 g", "1,5 l")
      if (/^(kg|g|ml|cl|l|stk|st)$/i.test(w) && /^\d+(?:[.,]\d+)?$/.test(arr[i - 1] || '')) return w.toLowerCase()
      return w && w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w
    })
    .join(' ')
  return s
}

const text = readFileSync(csvPath, 'utf8').replace(/^﻿/, '')
const [header, ...rows] = parseCsv(text)
const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]))
for (const col of ['Artikelname', 'Kategorie', 'Preis', 'Ausverkauft']) {
  if (!(col in idx)) throw new Error(`Column missing in CSV: ${col}`)
}

const stats = { total: 0, tobacco_or_other: 0, soldOut: 0, badPrice: 0, duplicates: 0, kept: 0 }
const seen = new Set()
const out = []

for (const r of rows) {
  if (r.length < header.length) continue
  stats.total++
  const category = r[idx.Kategorie].trim().replace(/\s*2$/, '') // "Lebensmittel 2" -> "Lebensmittel"
  if (EXCLUDED_CATEGORIES.has(r[idx.Kategorie].trim()) || EXCLUDED_CATEGORIES.has(category)) { stats.tobacco_or_other++; continue }
  if (r[idx.Ausverkauft].trim().toLowerCase() === 'true') { stats.soldOut++; continue }
  const price = Number(r[idx.Preis].replace(',', '.'))
  if (!Number.isFinite(price) || price <= 0 || price > MAX_PRICE) { stats.badPrice++; continue }
  const name = tidyName(r[idx.Artikelname])
  if (!name) continue
  const key = `${name.toLowerCase()}|${price.toFixed(2)}`
  if (seen.has(key)) { stats.duplicates++; continue }
  seen.add(key)
  out.push({ n: name, c: category, p: Math.round(price * 100) / 100 })
}

out.sort((a, b) => a.n.localeCompare(b.n, 'de'))
stats.kept = out.length

const target = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'products.json')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, JSON.stringify(out))
console.log(JSON.stringify(stats, null, 2))
console.log('written:', target)
