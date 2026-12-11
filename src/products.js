import { useEffect, useState } from 'react'

// lower-case + strip accents so "Getränk" also matches "getrank"
export const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

let cache = null
function load() {
  if (!cache) {
    cache = fetch('/products.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => data.map((p) => ({ ...p, f: fold(p.n) })))
    cache.catch(() => { cache = null }) // allow a retry on the next mount
  }
  return cache
}

// One shared download of /products.json for every section that needs it.
export function useProducts() {
  const [state, setState] = useState({ items: null, error: false })
  useEffect(() => {
    let alive = true
    load().then(
      (items) => alive && setState({ items, error: false }),
      () => alive && setState({ items: null, error: true }),
    )
    return () => { alive = false }
  }, [])
  return state
}

// The till names mix German, English and Turkish/Persian spellings, so a search for one word also finds the others.
const SYNONYMS = [
  ['tee', 'tea', 'chai'],
  ['reis', 'rice'],
  ['nudel', 'nudeln', 'noodle', 'noodles', 'ramen', 'rahmen'],
  ['joghurt', 'jogurt', 'yogurt', 'yoghurt'],
  ['saft', 'safte', 'juice', 'nektar', 'nectar'],
  ['kase', 'cheese', 'peynir', 'panir'],
  ['gewurz', 'gewurze', 'spice', 'spices', 'masala'],
  ['brot', 'bread', 'naan'],
  ['doogh', 'dough', 'dugh'],
  ['sosse', 'soße', 'sose', 'sauce'],
  ['chips', 'crisps'],
]
const variantsOf = (t) => SYNONYMS.find((g) => g.includes(t)) || [t]

export function search(items, query, cat = 'Alle') {
  const tokens = fold(query).split(/\s+/).filter(Boolean).map(variantsOf)
  return items.filter((p) => (cat === 'Alle' || p.c === cat) && tokens.every((vs) => vs.some((v) => p.f.includes(v))))
}

// Lets other sections (e.g. Sortiment tags) start a product search.
export const SEARCH_EVENT = 'said:search'
export function startSearch(query) {
  window.dispatchEvent(new CustomEvent(SEARCH_EVENT, { detail: query }))
}
