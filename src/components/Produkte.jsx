import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { SectionHead, Reveal } from './Reveal.jsx'
import ProductThumb from './ProductThumb.jsx'
import { ORDER_HREF } from '../config.js'
import { euro, itemKey, useCart } from '../cart.jsx'

const PAGE = 48

// lower-case + strip accents so "Getränk" also matches "getrank"
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function AddControl({ product }) {
  const { add, inc, dec, lines } = useCart()
  const key = itemKey(product)
  const qty = lines.find((l) => l.key === key)?.qty || 0

  if (qty === 0) {
    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        onClick={(e) => add(product, e.currentTarget.getBoundingClientRect())}
        aria-label={`${product.n} in den Warenkorb`}
        className="btn-primary grid h-10 w-10 place-items-center rounded-lg text-xl font-bold leading-none"
      >
        +
      </motion.button>
    )
  }
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={() => dec(key)} aria-label={`${product.n}: eins weniger`} className="grid h-9 w-9 place-items-center rounded-lg border border-white/25 text-lg leading-none text-white hover:bg-white/10">−</button>
      <span className="w-6 text-center text-sm font-extrabold text-white" aria-live="polite">{qty}</span>
      <button
        type="button"
        onClick={(e) => add(product, e.currentTarget.getBoundingClientRect())}
        aria-label={`${product.n}: eins mehr`}
        className="btn-primary grid h-9 w-9 place-items-center rounded-lg text-lg font-bold leading-none"
      >
        +
      </button>
    </div>
  )
}

export default function Produkte() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('Alle')
  const [shown, setShown] = useState(PAGE)
  const deferred = useDeferredValue(query)

  useEffect(() => {
    let alive = true
    fetch('/products.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => alive && setItems(data.map((p) => ({ ...p, f: fold(p.n) }))))
      .catch(() => alive && setError(true))
    return () => { alive = false }
  }, [])

  const categories = useMemo(() => ['Alle', ...Array.from(new Set((items || []).map((p) => p.c)))], [items])

  const results = useMemo(() => {
    if (!items) return []
    const tokens = fold(deferred).split(/\s+/).filter(Boolean)
    return items.filter((p) => (cat === 'Alle' || p.c === cat) && tokens.every((t) => p.f.includes(t)))
  }, [items, deferred, cat])

  useEffect(() => setShown(PAGE), [deferred, cat])

  return (
    <section id="produkte" className="px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Produkte & Preise"
          title="Finden Sie Ihr Produkt"
          text="Legen Sie Produkte in den Warenkorb und bestellen Sie bequem per WhatsApp. Alle Preise inkl. MwSt."
        />

        <Reveal className="glass rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Produkt suchen</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Produkt suchen, z. B. Basmati, Ayran, Ramen …"
                className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-base text-white placeholder-white/40 outline-none transition focus:border-white/50 focus:bg-white/10"
              />
            </label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kategorie">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  aria-pressed={cat === c}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    cat === c ? 'border-white bg-white text-black' : 'border-white/20 bg-white/5 text-white/80 hover:border-white/50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-4 text-sm text-white/50" aria-live="polite">
            {error && 'Die Produktliste konnte nicht geladen werden. Bitte versuchen Sie es später erneut.'}
            {!error && !items && 'Produkte werden geladen …'}
            {items && `${results.length.toLocaleString('de-DE')} Produkt${results.length === 1 ? '' : 'e'} gefunden`}
          </p>
        </Reveal>

        {items && (
          <>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.slice(0, shown).map((p, i) => (
                <li key={`${p.n}-${p.p}-${i}`} className="glass flex items-center gap-3 rounded-xl p-3">
                  <ProductThumb product={p} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-white" title={p.n}>{p.n}</p>
                    <p className="mt-1 text-lg font-extrabold text-white">{euro.format(p.p)}</p>
                  </div>
                  <AddControl product={p} />
                </li>
              ))}
            </ul>

            {results.length === 0 && (
              <p className="mt-8 text-center text-white/60">
                Nichts gefunden? Fragen Sie uns einfach per{' '}
                <a href={ORDER_HREF} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-4">WhatsApp</a>.
              </p>
            )}

            {results.length > shown && (
              <div className="mt-8 text-center">
                <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn-ghost rounded-xl border border-white/25 px-8 py-3 font-semibold text-white">
                  Mehr anzeigen ({(results.length - shown).toLocaleString('de-DE')} weitere)
                </button>
              </div>
            )}

            <p className="mt-8 text-center text-xs leading-relaxed text-white/40">
              Preise und Verfügbarkeit können im Laden abweichen. Irrtümer und Preisänderungen vorbehalten.
              <br />
              Produktfotos:{' '}
              <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">Open Food Facts</a>
              {' '}(<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">CC BY-SA 3.0</a>), von den jeweiligen Mitwirkenden.
            </p>
          </>
        )}
      </div>
    </section>
  )
}
