import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import { WA_SEND } from './config.js'

export const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
export const itemKey = (p) => `${p.n}|${Number(p.p).toFixed(2)}`
export const MAX_LINES = 40
export const MAX_QTY = 99

const STORAGE_KEY = 'said-warenkorb-v1'
const CartContext = createContext(null)

function reducer(state, action) {
  switch (action.type) {
    case 'hydrate':
      return { lines: action.lines }
    case 'add': {
      const key = itemKey(action.item)
      const found = state.lines.find((l) => l.key === key)
      if (found) {
        return { lines: state.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l)) }
      }
      if (state.lines.length >= MAX_LINES) return state
      const { n, p, c, b } = action.item
      return { lines: [...state.lines, { key, n, p, c, b, qty: 1 }] }
    }
    case 'inc':
      return { lines: state.lines.map((l) => (l.key === action.key ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l)) }
    case 'dec':
      return {
        lines: state.lines
          .map((l) => (l.key === action.key ? { ...l, qty: l.qty - 1 } : l))
          .filter((l) => l.qty > 0),
      }
    case 'remove':
      return { lines: state.lines.filter((l) => l.key !== action.key) }
    case 'clear':
      return { lines: [] }
    default:
      return state
  }
}

function loadLines() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((l) => l && typeof l.n === 'string' && Number.isFinite(l.p) && l.p > 0 && Number.isInteger(l.qty) && l.qty > 0)
      .slice(0, MAX_LINES)
      .map((l) => ({
        key: itemKey(l),
        n: l.n.slice(0, 120),
        p: l.p,
        c: typeof l.c === 'string' ? l.c : '',
        b: typeof l.b === 'string' && /^\d{8,13}$/.test(l.b) ? l.b : undefined,
        qty: Math.min(MAX_QTY, l.qty),
      }))
  } catch {
    return []
  }
}

// total in cents (avoids floating point errors like 0.1 + 0.2)
export const lineCents = (l) => Math.round(l.p * 100) * l.qty

// Plain characters only (• × – €, *bold*): WhatsApp keeps these intact on every phone.
export function buildOrderMessage(lines, { name = '', note = '' } = {}) {
  const total = lines.reduce((s, l) => s + lineCents(l), 0) / 100
  const pieces = lines.reduce((s, l) => s + l.qty, 0)
  const rows = lines.map((l) => {
    const sum = euro.format(lineCents(l) / 100)
    return l.qty > 1 ? `• ${l.qty}× ${l.n} – ${sum} (je ${euro.format(l.p)})` : `• 1× ${l.n} – ${sum}`
  })
  const parts = [
    'Hallo Said Supermarkt,',
    'ich möchte gerne Folgendes bestellen:',
    '',
    ...rows,
    '',
    `*Gesamt: ${euro.format(total)}* (${pieces} Artikel, inkl. MwSt.)`,
  ]
  const cleanName = name.replace(/[*_~]/g, '').trim().slice(0, 60)
  const cleanNote = note.trim().slice(0, 300)
  if (cleanName || cleanNote) parts.push('')
  if (cleanName) parts.push(`Name: ${cleanName}`)
  if (cleanNote) parts.push(`Anmerkung: ${cleanNote}`)
  parts.push('', 'Bitte bestätigen Sie mir die Verfügbarkeit. Vielen Dank!')
  return parts.join('\n')
}

export const buildOrderHref = (lines, extra) => `${WA_SEND}&text=${encodeURIComponent(buildOrderMessage(lines, extra))}`

export function CartProvider({ children }) {
  // load the saved cart synchronously, so the save effect below never writes an empty cart over it
  const [state, dispatch] = useReducer(reducer, null, () => ({ lines: loadLines() }))
  const [open, setOpen] = useState(false)
  const [flights, setFlights] = useState([])
  const [limitHit, setLimitHit] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.lines)) } catch { /* private mode etc. */ }
  }, [state.lines])

  const add = useCallback((item, rect) => {
    const exists = state.lines.some((l) => l.key === itemKey(item))
    if (!exists && state.lines.length >= MAX_LINES) { setLimitHit(true); return }
    dispatch({ type: 'add', item })
    if (rect) {
      setFlights((f) => [...f, { id: `${Date.now()}-${Math.random()}`, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }])
    }
  }, [state.lines])

  const value = useMemo(() => {
    const count = state.lines.reduce((s, l) => s + l.qty, 0)
    const totalCents = state.lines.reduce((s, l) => s + lineCents(l), 0)
    return {
      lines: state.lines,
      count,
      total: totalCents / 100,
      open, setOpen,
      flights,
      endFlight: (id) => setFlights((f) => f.filter((x) => x.id !== id)),
      limitHit, clearLimit: () => setLimitHit(false),
      qtyOf: (item) => state.lines.find((l) => l.key === itemKey(item))?.qty || 0,
      add,
      inc: (key) => dispatch({ type: 'inc', key }),
      dec: (key) => dispatch({ type: 'dec', key }),
      remove: (key) => dispatch({ type: 'remove', key }),
      clear: () => dispatch({ type: 'clear' }),
    }
  }, [state.lines, open, flights, limitHit, add])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
