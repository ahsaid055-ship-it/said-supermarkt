// Shared helpers for the product tools (CSV parsing, tidy names, filtering).
import { readFileSync } from 'node:fs'

export const EXCLUDED_CATEGORIES = new Set(['Zigaretten', 'Diverse'])
export const MAX_PRICE = 150

export function parseCsv(text, delimiter = ';') {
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

export function tidyName(raw) {
  let s = raw.normalize('NFC').trim()
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|stk|st)\b/gi, ' $1 $2 ')
  s = s.replace(/\s+/g, ' ').trim()
  return s
    .split(' ')
    .map((w, i, arr) => {
      if (/^(kg|g|ml|cl|l|stk|st)$/i.test(w) && /^\d+(?:[.,]\d+)?$/.test(arr[i - 1] || '')) return w.toLowerCase()
      return w && w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w
    })
    .join(' ')
}

// GS1 checksum for EAN-8 / EAN-13
export function validEan(code) {
  if (!/^\d+$/.test(code) || (code.length !== 8 && code.length !== 13)) return false
  const d = code.split('').map(Number)
  const check = d.pop()
  const sum = d.reverse().reduce((a, n, i) => a + n * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

// Returns { items, stats }. Each item: { n, c, p, barcode }
export function readItems(csvPath) {
  const text = readFileSync(csvPath, 'utf8').replace(/^﻿/, '')
  const [header, ...rows] = parseCsv(text)
  const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]))
  for (const col of ['Artikelname', 'Kategorie', 'Preis', 'Ausverkauft', 'Barcode']) {
    if (!(col in idx)) throw new Error(`Column missing in CSV: ${col}`)
  }
  const stats = { total: 0, excludedCategory: 0, soldOut: 0, badPrice: 0, duplicates: 0, kept: 0 }
  const seen = new Set()
  const items = []
  for (const r of rows) {
    if (r.length < header.length) continue
    stats.total++
    const rawCat = r[idx.Kategorie].trim()
    const category = rawCat.replace(/\s*2$/, '')
    if (EXCLUDED_CATEGORIES.has(rawCat) || EXCLUDED_CATEGORIES.has(category)) { stats.excludedCategory++; continue }
    if (r[idx.Ausverkauft].trim().toLowerCase() === 'true') { stats.soldOut++; continue }
    const price = Number(r[idx.Preis].replace(',', '.'))
    if (!Number.isFinite(price) || price <= 0 || price > MAX_PRICE) { stats.badPrice++; continue }
    const name = tidyName(r[idx.Artikelname])
    if (!name) continue
    const key = `${name.toLowerCase()}|${price.toFixed(2)}`
    if (seen.has(key)) { stats.duplicates++; continue }
    seen.add(key)
    items.push({ n: name, c: category, p: Math.round(price * 100) / 100, barcode: (r[idx.Barcode] || '').trim() })
  }
  stats.kept = items.length
  return { items, stats }
}
