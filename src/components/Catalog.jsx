import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { itemKey, useCart } from '../cart.jsx'
import { PHONE_HREF } from '../config.js'
import { DEPARTMENT, DEPARTMENTS, THEME, THEMES } from '../lib/catalog.js'
import { matchesFilter, search, useProducts } from '../lib/useProducts.js'
import { useShop } from '../shop.jsx'
import { ChevronIcon, CloseIcon } from './Icons.jsx'
import ProductCard from './ProductCard.jsx'
import { notifyCall } from './Toast.jsx'

const PAGE = 24
const SORTS = {
  empfohlen: { label: 'Empfohlen' },
  'preis-auf': { label: 'Preis aufsteigend', fn: (a, b) => a.p - b.p },
  'preis-ab': { label: 'Preis absteigend', fn: (a, b) => b.p - a.p },
  name: { label: 'Name A bis Z', fn: (a, b) => a.title.localeCompare(b.title, 'de') },
}
const num = (n) => (n ?? 0).toLocaleString('de-DE')
const filterLabel = (f) => (f === 'alle' ? 'Alle Produkte' : f.startsWith('thema:') ? THEME[f.slice(6)]?.title : DEPARTMENT[f]?.label)

function SideLink({ active, onClick, label, count }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`relative flex min-h-9 w-full items-center justify-between gap-3 rounded-full px-3.5 text-left text-[14px] transition-colors ${active ? 'font-semibold text-white' : 'text-ink/80 hover:bg-black/[0.045]'}`}
      >
        {active && <motion.span layoutId="kategorie" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
        <span className="relative truncate">{label}</span>
        <span className={`relative text-[12.5px] tabular-nums ${active ? 'text-white/70' : 'text-mute'}`}>{num(count)}</span>
      </button>
    </li>
  )
}

function Sidebar({ filter, counts, choose }) {
  return (
    <nav aria-label="Kategorien" className="no-scrollbar sticky top-28 hidden max-h-[calc(100dvh-8rem)] self-start overflow-y-auto pb-6 lg:block">
      <ul className="space-y-0.5">
        <SideLink active={filter === 'alle'} onClick={() => choose('alle')} label="Alle Produkte" count={counts.alle} />
      </ul>
      <h3 className="mt-6 px-3.5 text-[13px] text-mute">Themenwelten</h3>
      <ul className="mt-1.5 space-y-0.5">
        {THEMES.map((t) => (
          <SideLink key={t.id} active={filter === `thema:${t.id}`} onClick={() => choose(`thema:${t.id}`)} label={t.short} count={counts[`thema:${t.id}`]} />
        ))}
      </ul>
      <h3 className="mt-6 px-3.5 text-[13px] text-mute">Warengruppen</h3>
      <ul className="mt-1.5 space-y-0.5">
        {DEPARTMENTS.map((d) => (
          <SideLink key={d.id} active={filter === d.id} onClick={() => choose(d.id)} label={d.label} count={counts[d.id]} />
        ))}
      </ul>
    </nav>
  )
}

const CHIPS = [
  { id: 'alle', label: 'Alle' },
  ...THEMES.map((t) => ({ id: `thema:${t.id}`, label: t.short })),
  ...DEPARTMENTS.filter((d) => d.id !== 'getraenke').map((d) => ({ id: d.id, label: d.label })),
]

function ChipRow({ filter, choose }) {
  const ref = useRef(null)
  useEffect(() => {
    const row = ref.current
    const chip = row?.querySelector('[aria-pressed="true"]')
    if (chip) row.scrollTo({ left: chip.offsetLeft - 16, behavior: 'smooth' })
  }, [filter])
  return (
    <div ref={ref} role="group" aria-label="Kategorien" className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:hidden">
      {CHIPS.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={filter === c.id}
          onClick={() => choose(c.id)}
          className={`h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-medium transition-colors ${filter === c.id ? 'bg-ink text-white' : 'bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]'}`}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}

export default function Catalog() {
  const { items, counts, error } = useProducts()
  const { filter, query, showCatalog, openProduct } = useShop()
  const { qtyByKey } = useCart()
  const [sort, setSort] = useState('empfohlen')
  const [shown, setShown] = useState(PAGE)

  const results = useMemo(() => {
    if (!items) return []
    let list = items.filter((p) => matchesFilter(p, filter))
    if (query) list = search(list, query)
    return SORTS[sort].fn ? [...list].sort(SORTS[sort].fn) : list
  }, [items, filter, query, sort])

  useEffect(() => setShown(PAGE), [filter, query, sort])

  const choose = (id) => showCatalog({ filter: id })
  const visible = results.slice(0, shown)
  const note = filter.startsWith('thema:') && !query ? THEME[filter.slice(6)]?.note : null
  const hasAlcohol = visible.some((p) => p.age)

  return (
    <section id="sortiment" className="mx-auto max-w-[84rem] px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
      <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-10">
        <Sidebar filter={filter} counts={counts} choose={choose} />

        <div className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h2 className="text-[2rem] font-semibold leading-tight tracking-[-0.035em] sm:text-[2.6rem]">{query ? `Suche: ${query}` : filterLabel(filter)}</h2>
              <p className="mt-1 text-[15px] text-mute" aria-live="polite">
                {error ? 'Die Produktliste konnte nicht geladen werden.' : items ? `${num(results.length)} Artikel online` : 'Produkte werden geladen…'}
              </p>
            </div>
            <label className="relative shrink-0">
              <span className="sr-only">Sortieren</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="h-11 cursor-pointer [-webkit-appearance:none] [appearance:none] bg-none rounded-full bg-white pl-4 pr-10 text-[14px] font-medium shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] outline-none focus-visible:shadow-[inset_0_0_0_2px_#111] max-sm:text-[16px]"
              >
                {Object.entries(SORTS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
              </select>
              <ChevronIcon className="pointer-events-none absolute right-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rotate-90 text-mute" />
            </label>
          </div>

          <div className="mt-5 lg:hidden"><ChipRow filter={filter} choose={choose} /></div>

          {query && (
            <button type="button" onClick={() => showCatalog({ filter })} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink pl-4 pr-3 text-[14px] font-medium text-white">
              {query} <CloseIcon className="h-4 w-4" />
              <span className="sr-only">Suche aufheben</span>
            </button>
          )}
          {note && <p className="mt-3 max-w-[46rem] text-[15px] leading-relaxed text-mute">{note}</p>}

          {error && (
            <p className="mt-10 text-[16px]">
              Bitte laden Sie die Seite neu oder <a href={PHONE_HREF} onClick={notifyCall} className="font-semibold underline underline-offset-4">rufen Sie uns an</a>.
            </p>
          )}

          <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {!items && !error && Array.from({ length: 12 }, (_, i) => (
              <li key={i} aria-hidden="true" className="card h-[20rem] rounded-[1.75rem] p-2">
                <div className="skeleton aspect-square rounded-[1.3rem]" />
                <div className="skeleton mx-2 mt-4 h-4 w-3/4 rounded-full" />
                <div className="skeleton mx-2 mt-3 h-4 w-1/3 rounded-full" />
              </li>
            ))}
            {visible.map((p, i) => (
              <ProductCard key={p.id} product={p} openProduct={openProduct} inCart={qtyByKey.get(itemKey(p)) || 0} index={i % PAGE} eager={i < 4} />
            ))}
          </ul>

          {items && results.length === 0 && (
            <div className="card mt-2 rounded-[1.75rem] px-6 py-14 text-center">
              <p className="text-xl font-semibold tracking-[-0.02em]">Online haben wir dazu nichts gefunden.</p>
              <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-mute">
                Im Markt führen wir mehr Artikel als hier. Rufen Sie uns an, wir schauen für Sie im Regal nach.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {filter !== 'alle' && query && (
                  <button type="button" onClick={() => showCatalog({ query })} className="btn px-6">In allen Produkten suchen</button>
                )}
                <a href={PHONE_HREF} onClick={notifyCall} className={filter !== 'alle' && query ? 'btn-glass px-6' : 'btn px-6'}>Anrufen</a>
                <button type="button" onClick={() => showCatalog({})} className="btn-glass px-6">Alle Produkte zeigen</button>
              </div>
            </div>
          )}

          {results.length > shown && (
            <div className="mt-10 text-center">
              <p className="text-[14px] text-mute">{num(visible.length)} von {num(results.length)} Artikeln</p>
              <div aria-hidden="true" className="mx-auto mt-3 h-1 w-48 overflow-hidden rounded-full bg-black/[0.07]">
                <div className="h-full rounded-full bg-ink transition-[width] duration-700 ease-ios" style={{ width: `${(visible.length / results.length) * 100}%` }} />
              </div>
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn-glass mt-5 h-12 px-8 text-[15px]">Mehr laden</button>
            </div>
          )}

          <p className="mt-10 max-w-[46rem] text-[12.5px] leading-relaxed text-mute">
            Alle Preise inkl. MwSt. Preise und Verfügbarkeit können im Markt abweichen.
            {hasAlcohol && ' Bier und Biermischgetränke geben wir ab 16 Jahren ab, Spirituosen und spirituosenhaltige Getränke ab 18 Jahren, jeweils mit Ausweis.'}
            {' '}Produktfotos:{' '}
            <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">Open Food Facts</a>{' '}
            (<a href="https://creativecommons.org/licenses/by-sa/3.0/deed.de" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">CC BY-SA 3.0</a>).
          </p>
        </div>
      </div>
    </section>
  )
}
