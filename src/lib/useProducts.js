import { useEffect, useState } from 'react'
import { DEPARTMENTS, enrich, fold } from './catalog.js'

// Abwechslung auf der ersten Seite: reihum ein Artikel je Warengruppe, Artikel mit Foto zuerst.
function mixed(items) {
  const order = ['reis-getreide', 'nuesse', 'asia', 'milch-kaese', 'getraenke', 'gewuerze', 'suesses', 'saucen-oele', 'eingelegtes', 'huelsenfruechte', 'tee-kaffee', 'fleisch-fisch', 'obst-gemuese', 'aufstriche', 'brot-backen', 'fertiggerichte', 'eis', 'kraeuterwasser', 'haushalt', 'lebensmittel']
  const rank = (p) => p.q ?? 1 // sauberer weißer Hintergrund zuerst, extreme Formate zuletzt
  const pass = (list) => {
    const groups = order.map((id) => list.filter((p) => p.dept === id).sort((a, b) => rank(b) - rank(a)))
    const out = []
    for (let i = 0; out.length < list.length; i++) for (const g of groups) if (g[i]) out.push(g[i])
    return out
  }
  const adult = items.filter((p) => p.age)
  const rest = items.filter((p) => !p.age)
  return [...pass(rest.filter((p) => p.b)), ...adult, ...pass(rest.filter((p) => !p.b))]
}

function prepare(data) {
  const seen = new Map()
  for (const raw of data) {
    const p = enrich(raw)
    const key = `${p.title.toLowerCase()}|${p.p.toFixed(2)}`
    const prev = seen.get(key) // gleicher Name und Preis nach der Bereinigung: einmal zeigen, lieber mit Foto
    if (!prev || (!prev.b && p.b)) seen.set(key, p)
  }
  const items = mixed([...seen.values()]).map((p, i) => ({ ...p, id: `p${i}` }))
  const counts = { alle: items.length }
  for (const d of DEPARTMENTS) counts[d.id] = 0
  for (const p of items) {
    counts[p.dept]++
    for (const t of p.themes) counts[`thema:${t}`] = (counts[`thema:${t}`] || 0) + 1
  }
  return { items, counts }
}

let cache = null
function load() {
  if (!cache) {
    cache = fetch('/products.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(prepare)
    cache.catch(() => { cache = null }) // nächster Versuch lädt neu
  }
  return cache
}

export function useProducts() {
  const [state, setState] = useState({ items: null, counts: {}, error: false })
  useEffect(() => {
    let alive = true
    load().then(
      (d) => alive && setState({ ...d, error: false }),
      () => alive && setState({ items: null, counts: {}, error: true }),
    )
    return () => { alive = false }
  }, [])
  return state
}

// Die Kasse mischt deutsche, englische, türkische und persische Schreibweisen: ein Wort findet auch die anderen.
const SYNONYMS = [
  ['tee', 'tea', 'chai', 'chay', 'cay'],
  ['reis', 'rice', 'berenj'],
  ['nudel', 'nudeln', 'noodle', 'noodles', 'ramen', 'ramyun'],
  ['joghurt', 'jogurt', 'yogurt', 'yoghurt'],
  ['saft', 'safte', 'juice', 'nektar', 'nectar'],
  ['kase', 'cheese', 'peynir', 'penir', 'paneer', 'panir'],
  ['gewurz', 'gewurze', 'spice', 'masala'],
  ['safran', 'zafran', 'zafaran', 'zafarani', 'safaran'],
  ['doogh', 'dough', 'dogh', 'dugh', 'doch aabali'],
  ['sosse', 'soße', 'sose', 'sauce', 'sos'],
  ['datteln', 'dattel', 'dates', 'khorma'],
  ['hahnchen', 'huhn', 'chicken', 'tavuk', 'huhnchen'],
  ['baklava', 'baghlawa'],
  ['gurke', 'gurken', 'khiarshor', 'khiarschor', 'cucumber'],
  ['eis', 'ice cream', 'bastani', 'kulfi', 'magnum', 'mochi ice'],
]
const variantsOf = (t) => ({ typed: t, all: SYNONYMS.find((g) => g.includes(t)) || [t] })

// 2 = ein Wort beginnt so, 1 = kommt irgendwo vor, 0 = nicht enthalten
const hit = (text, v) => (` ${text}`.includes(` ${v}`) ? 2 : v.length > 2 && text.includes(v) ? 1 : 0)

export function search(items, query) {
  const tokens = fold(query).split(/\s+/).filter(Boolean).map(variantsOf)
  if (!tokens.length) return items
  const scored = []
  for (const p of items) {
    let score = 0
    for (const { typed, all } of tokens) {
      const best = Math.max(hit(p.f, typed) * 2, ...all.map((v) => hit(p.f, v))) // das getippte Wort zählt doppelt
      if (!best) { score = -1; break }
      score += best
    }
    if (score > 0) scored.push([score, p])
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, p]) => p)
}

export const matchesFilter = (p, filter) => filter === 'alle' || p.dept === filter || (filter.startsWith('thema:') && p.themes.includes(filter.slice(6)))
