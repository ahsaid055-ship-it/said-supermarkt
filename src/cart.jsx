import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import { CITY, EXPRESS_CENTS, STREET, WA_BASE } from './config.js'
import { formatName } from './lib/format.js'
import { HOURS_RANGE } from './lib/hours.js'

export const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
export const itemKey = (p) => `${p.n}|${Number(p.p).toFixed(2)}`
export const MAX_LINES = 40
export const MAX_QTY = 99

const STORAGE_KEY = 'said-warenkorb-v1'
const CartState = createContext(null)
const CartActions = createContext(null)
const clamp = (q) => Math.max(1, Math.min(MAX_QTY, q))

function reducer(state, action) {
  switch (action.type) {
    case 'add': {
      const key = itemKey(action.item)
      if (state.lines.some((l) => l.key === key)) {
        return { ...state, added: state.added + 1, lines: state.lines.map((l) => (l.key === key ? { ...l, qty: clamp(l.qty + action.qty) } : l)) }
      }
      if (state.lines.length >= MAX_LINES) return { ...state, limit: state.limit + 1 }
      const { n, p, c, b } = action.item
      return { ...state, added: state.added + 1, lines: [...state.lines, { key, n, p, c, b, qty: clamp(action.qty) }] }
    }
    case 'change':
      return {
        ...state,
        lines: state.lines.map((l) => (l.key === action.key ? { ...l, qty: Math.min(MAX_QTY, l.qty + action.by) } : l)).filter((l) => l.qty > 0),
      }
    case 'remove':
      return { ...state, lines: state.lines.filter((l) => l.key !== action.key) }
    case 'clear':
      return { ...state, lines: [] }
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

// in Cent rechnen, damit 0,1 + 0,2 nicht 0,30000000000000004 ergibt
export const lineCents = (l) => Math.round(l.p * 100) * l.qty

// Nur Zeichen, die WhatsApp auf jedem Handy zeigt (• × – €, *fett*), keine Emojis: wa.me zerstört sie.
export function buildOrderMessage(lines, { name = '', note = '' } = {}) {
  const cents = lines.reduce((s, l) => s + lineCents(l), 0)
  const pieces = lines.reduce((s, l) => s + l.qty, 0)
  const rows = lines.map((l) => {
    const sum = euro.format(lineCents(l) / 100)
    return l.qty > 1 ? `• ${l.qty}× ${formatName(l.n)} – ${sum} (je ${euro.format(l.p)})` : `• 1× ${formatName(l.n)} – ${sum}`
  })
  const parts = [
    'Hallo Said Supermarkt,',
    'ich möchte gerne zur Abholung vorbestellen:',
    '',
    ...rows,
    '',
    `*Gesamt: ${euro.format(cents / 100)}* (${pieces} Artikel, inkl. MwSt.)`,
    '',
    `Abholung: ${STREET}, ${CITY} (täglich ${HOURS_RANGE})`,
  ]
  if (cents >= EXPRESS_CENTS) parts.push('Express-Abholung: bitte vorab fertig packen.')
  const cleanName = name.replace(/[*_~]/g, '').trim().slice(0, 60)
  const cleanNote = note.trim().slice(0, 300)
  if (cleanName) parts.push(`Name: ${cleanName}`)
  if (cleanNote) parts.push(`Anmerkung: ${cleanNote}`)
  parts.push('', 'Bitte bestätigen Sie mir kurz die Verfügbarkeit. Vielen Dank!')
  return parts.join('\n')
}
export const buildOrderHref = (lines, extra) => `${WA_BASE}?text=${encodeURIComponent(buildOrderMessage(lines, extra))}`

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, () => ({ lines: loadLines(), added: 0, limit: 0 }))
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.lines)) } catch { /* privater Modus */ }
  }, [state.lines])

  // Aktionen bleiben stabil, damit nicht bei jedem Klick alle Produktkarten neu zeichnen
  const actions = useMemo(() => ({
    add: (item, qty = 1) => dispatch({ type: 'add', item, qty }),
    change: (key, by) => dispatch({ type: 'change', key, by }),
    remove: (key) => dispatch({ type: 'remove', key }),
    clear: () => dispatch({ type: 'clear' }),
    setOpen,
  }), [])

  const value = useMemo(() => {
    const cents = state.lines.reduce((s, l) => s + lineCents(l), 0)
    return {
      lines: state.lines,
      qtyByKey: new Map(state.lines.map((l) => [l.key, l.qty])),
      count: state.lines.reduce((s, l) => s + l.qty, 0),
      cents,
      total: cents / 100,
      added: state.added,
      limit: state.limit,
      open,
    }
  }, [state, open])

  return (
    <CartActions.Provider value={actions}>
      <CartState.Provider value={value}>{children}</CartState.Provider>
    </CartActions.Provider>
  )
}

export const useCart = () => useContext(CartState)
export const useCartActions = () => useContext(CartActions)
