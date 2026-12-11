import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SectionHead, Reveal, ease } from './Reveal.jsx'
import ProductThumb from './ProductThumb.jsx'
import { ORDER_HREF } from '../config.js'
import { euro, itemKey, useCart } from '../cart.jsx'
import { useProducts, search, SEARCH_EVENT } from '../products.js'
import { MinusIcon, PlusIcon, SearchIcon, CloseIcon } from './Icons.jsx'

const PAGE = 48

function AddControl({ product }) {
  const { add, dec, lines } = useCart()
  const key = itemKey(product)
  const qty = lines.find((l) => l.key === key)?.qty || 0

  return (
    <div className="flex items-center">
      <AnimatePresence initial={false}>
        {qty > 0 && (
          <motion.div
            key="stepper"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: 0.35, ease }}
            className="flex items-center overflow-hidden"
          >
            <button type="button" onClick={() => dec(key)} aria-label={`${product.n}: eins weniger`} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-paper transition hover:bg-white/20 active:scale-90">
              <MinusIcon className="h-4 w-4" />
            </button>
            <motion.span key={qty} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-7 text-center text-[15px] font-semibold tabular-nums text-paper" aria-live="polite">
              {qty}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        type="button"
        whileTap={{ scale: 0.82 }}
        onClick={(e) => add(product, e.currentTarget.getBoundingClientRect())}
        aria-label={qty ? `${product.n}: eins mehr` : `${product.n} in den Warenkorb`}
        className="grid h-9 w-9 place-items-center rounded-full bg-paper text-black transition-colors hover:bg-white"
      >
        <PlusIcon className="h-4 w-4" />
      </motion.button>
    </div>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="relative flex rounded-full bg-white/[0.07] p-1" role="group" aria-label="Kategorie">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`relative z-10 flex-1 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors duration-300 sm:flex-none sm:px-5 ${value === o ? 'text-black' : 'text-paper/70 hover:text-paper'}`}
        >
          {value === o && (
            <motion.span layoutId="seg-pill" className="absolute inset-0 -z-10 rounded-full bg-paper shadow-[0_2px_10px_rgba(0,0,0,0.3)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
          )}
          {o}
        </button>
      ))}
    </div>
  )
}

export default function Produkte() {
  const { items, error } = useProducts()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('Alle')
  const [shown, setShown] = useState(PAGE)
  const deferred = useDeferredValue(query)
  const searchRef = useRef(null)

  // Sortiment tags can start a search here.
  useEffect(() => {
    const onSearch = (e) => {
      setQuery(String(e.detail || ''))
      setCat('Alle')
      const el = searchRef.current
      if (!el) return
      if (window.__lenis) window.__lenis.scrollTo(el, { offset: -90 })
      else el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    window.addEventListener(SEARCH_EVENT, onSearch)
    return () => window.removeEventListener(SEARCH_EVENT, onSearch)
  }, [])

  const categories = useMemo(() => ['Alle', ...Array.from(new Set((items || []).map((p) => p.c)))], [items])

  // Products with a real photo first, otherwise keep the shop's order.
  const results = useMemo(() => {
    if (!items) return []
    const hits = search(items, deferred, cat)
    return [...hits.filter((p) => p.b), ...hits.filter((p) => !p.b)]
  }, [items, deferred, cat])

  useEffect(() => setShown(PAGE), [deferred, cat])

  return (
    <section id="produkte" className="scroll-mt-20 px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Produkte & Preise"
          title="Einfach suchen. In den Warenkorb. Fertig."
          text="Legen Sie Produkte in den Warenkorb und senden Sie die Bestellung per WhatsApp. Alle Preise inkl. MwSt."
        />

        <div ref={searchRef} aria-hidden="true" />
        <Reveal className="glass sticky top-[4.5rem] z-20 rounded-[1.75rem] p-3 sm:top-20 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Produkt suchen</span>
              <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-mute" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Suchen, z. B. Basmati, Ayran, Ramen"
                className="w-full rounded-full bg-white/[0.07] py-3 pl-12 pr-11 text-[16px] text-paper placeholder-mute outline-none ring-1 ring-transparent transition focus:bg-white/[0.1] focus:ring-white/25 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Suche löschen" className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-paper hover:bg-white/25">
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <Segmented options={categories} value={cat} onChange={setCat} />
          </div>
        </Reveal>

        <p className="mt-5 px-2 text-sm text-mute" aria-live="polite">
          {error && 'Die Produktliste konnte nicht geladen werden. Bitte versuchen Sie es später erneut.'}
          {!error && !items && 'Produkte werden geladen …'}
          {items && `${results.length.toLocaleString('de-DE')} Produkt${results.length === 1 ? '' : 'e'}`}
        </p>

        {items && (
          <>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {results.slice(0, shown).map((p, i) => (
                <motion.li
                  key={`${p.n}-${p.p}-${p.b || i}`}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease, delay: Math.min(i % PAGE, 18) * 0.02 }}
                  className="glass flex items-center gap-3.5 rounded-[1.4rem] p-2.5 pr-3"
                >
                  <ProductThumb product={p} size={60} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-medium leading-snug text-paper" title={p.n}>{p.n}</p>
                    <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-paper/70">{euro.format(p.p)}</p>
                  </div>
                  <AddControl product={p} />
                </motion.li>
              ))}
            </ul>

            {results.length === 0 && (
              <p className="mt-10 text-center text-mute">
                Nichts gefunden? Fragen Sie uns einfach per{' '}
                <a href={ORDER_HREF} target="_blank" rel="noopener noreferrer" className="font-medium text-paper underline underline-offset-4">WhatsApp</a>.
              </p>
            )}

            {results.length > shown && (
              <div className="mt-10 text-center">
                <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn-glass px-7 py-3 text-[15px]">
                  Mehr anzeigen · {(results.length - shown).toLocaleString('de-DE')} weitere
                </button>
              </div>
            )}

            <p className="mt-10 text-center text-xs leading-relaxed text-mute/80">
              Preise und Verfügbarkeit können im Laden abweichen. Irrtümer und Preisänderungen vorbehalten.
              <br />
              Produktfotos:{' '}
              <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-paper">Open Food Facts</a>
              {' '}(<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-paper">CC BY-SA 3.0</a>), von den jeweiligen Mitwirkenden.
            </p>
          </>
        )}
      </div>
    </section>
  )
}
