import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { euro, useCart, useCartActions } from '../cart.jsx'
import { DEPARTMENTS, THEMES, fold } from '../lib/catalog.js'
import { search, useProducts } from '../lib/useProducts.js'
import { scrollToId, useShop } from '../shop.jsx'
import { ArrowIcon, BagIcon, ChevronIcon, CloseIcon, PlusIcon, SearchIcon } from './Icons.jsx'
import ProductImage from './ProductImage.jsx'

const POPULAR = ['Basmati', 'Safran', 'Doogh', 'Ramen', 'Datteln', 'Baklava', 'Ahmad Tee']
const FILTERS = [...THEMES.map((t) => ({ id: `thema:${t.id}`, label: t.title })), ...DEPARTMENTS.map((d) => ({ id: d.id, label: d.label }))]

function SearchBox() {
  const { items } = useProducts()
  const { query, showCatalog, openProduct } = useShop()
  const { add } = useCartActions()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const boxRef = useRef(null)
  const inputRef = useRef(null)
  const listId = useId()
  const term = useDeferredValue(text.trim())

  const hits = useMemo(() => (items && term ? search(items, term) : []), [items, term])
  const groups = useMemo(() => {
    const t = fold(term)
    return t.length < 2 ? [] : FILTERS.filter((f) => fold(f.label).includes(t)).slice(0, 2)
  }, [term])
  const top = hits.slice(0, 6)

  useEffect(() => setText(query), [query]) // Suche wurde im Katalog gelöscht oder per Schnellwahl gesetzt
  useEffect(() => setActive(-1), [term])
  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const finish = () => { setOpen(false); inputRef.current?.blur() }
  const submit = (q) => { finish(); showCatalog({ query: q }) }
  const pick = (p) => { finish(); openProduct(p, inputRef.current?.getBoundingClientRect()) }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { if (open) e.preventDefault(); finish() }
    else if (e.key === 'ArrowDown' && top.length) { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % top.length) }
    else if (e.key === 'ArrowUp' && top.length) { e.preventDefault(); setActive((a) => (a <= 0 ? top.length - 1 : a - 1)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (active >= 0 && top[active]) pick(top[active])
      else if (text.trim()) submit(text.trim())
    }
  }

  return (
    <div ref={boxRef} className="contents">
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative order-3 w-full md:order-none md:mx-4 md:w-auto md:flex-1 lg:mx-8">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-[1.15rem] w-[1.15rem] -translate-y-1/2 text-mute" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="Produkte suchen"
          autoComplete="off"
          enterKeyHint="search"
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={items ? `Nach über ${(Math.floor(items.length / 50) * 50).toLocaleString('de-DE')} Produkten suchen…` : 'Nach Produkten suchen…'}
          className={`h-11 w-full text-ellipsis rounded-full bg-black/[0.045] pl-11 ${text ? 'pr-11' : 'pr-3'} text-[16px] text-ink outline-none transition-[background-color,box-shadow] duration-300 placeholder:text-mute focus:bg-white focus:shadow-[0_0_0_1px_rgba(0,0,0,0.14),0_8px_24px_-12px_rgba(0,0,0,0.25)] md:h-12`}
        />
        {text && (
          <button type="button" onClick={() => { setText(''); if (query) showCatalog({}); inputRef.current?.focus() }} aria-label="Suche löschen" className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-black/5 hover:text-ink">
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </form>

      <AnimatePresence>
        {open && (
          <motion.div
            key="suche"
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="glass glass-thick glass-edge absolute inset-x-0 top-[calc(100%+0.5rem)] z-10 max-h-[min(70dvh,36rem)] origin-top overflow-y-auto overscroll-contain rounded-[1.75rem] p-3 md:left-1/2 md:right-auto md:w-[min(40rem,92vw)] md:-translate-x-1/2"
          >
            {!term ? (
              <div className="p-2">
                <p className="text-[13px] font-medium text-mute">Oft gesucht</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {POPULAR.map((p) => (
                    <button key={p} type="button" onClick={() => submit(p)} className="h-10 rounded-full bg-white px-4 text-[14px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,0.07)] transition-colors hover:bg-ink hover:text-white">{p}</button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {groups.map((g) => (
                  <button key={g.id} type="button" onClick={() => { setText(''); finish(); showCatalog({ filter: g.id }) }} className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[14px] font-medium hover:bg-black/[0.04]">
                    <span className="text-mute">Kategorie</span> {g.label}
                    <ChevronIcon className="ml-auto h-4 w-4 text-mute" />
                  </button>
                ))}
                <ul id={listId} role="listbox" aria-label="Produktvorschläge">
                  {top.map((p, i) => (
                    <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={active === i} className={`flex items-center gap-1 rounded-2xl pr-2 ${active === i ? 'bg-black/[0.05]' : 'hover:bg-black/[0.04]'}`}>
                      <button type="button" tabIndex={-1} onClick={() => pick(p)} className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left">
                        <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white"><ProductImage product={p} /></span>
                        <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{p.title}</span>
                        <span className="shrink-0 text-[15px] font-semibold tabular-nums">{euro.format(p.p)}</span>
                      </button>
                      <button type="button" tabIndex={-1} onClick={() => add(p, 1)} aria-label={`${p.title} in den Warenkorb`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform active:scale-90">
                        <PlusIcon className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                {hits.length > 0 ? (
                  <button type="button" onClick={() => submit(text.trim())} className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold hover:bg-black/[0.04]">
                    {hits.length === 1 ? 'Treffer im Sortiment zeigen' : `Alle ${hits.length.toLocaleString('de-DE')} Treffer zeigen`} <ArrowIcon className="h-4 w-4" />
                  </button>
                ) : (
                  items && <p className="px-3 py-5 text-[15px] text-mute">Online nichts zu „{term}“ gefunden. Rufen Sie uns kurz an, im Markt gibt es mehr als hier.</p>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function CartPill() {
  const { count, total, added } = useCart()
  const { setOpen } = useCartActions()
  return (
    <button type="button" id="warenkorb-knopf" onClick={() => setOpen(true)} aria-label={`Warenkorb öffnen, ${count} Artikel, ${euro.format(total)}`} className="btn h-11 gap-3.5 pl-3.5 pr-4 text-[15px] md:h-12 md:pl-4 md:pr-5">
      <span className="relative grid place-items-center">
        {added > 0 && (
          <motion.span key={`ring-${added}`} aria-hidden="true" className="absolute h-7 w-7 rounded-full bg-white" initial={{ scale: 0.6, opacity: 0.5 }} animate={{ scale: 2.2, opacity: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
        )}
        <BagIcon className="relative h-5 w-5" />
        {count > 0 && (
          <motion.span
            key={`n-${added}`}
            initial={{ scale: added ? 1.7 : 1 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 480, damping: 13 }}
            className="absolute -right-2.5 -top-2 grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-full bg-white px-1 text-[11px] font-bold tabular-nums text-ink"
          >
            {count}
          </motion.span>
        )}
      </span>
      <span className="tabular-nums">{euro.format(total)}</span>
    </button>
  )
}

export default function Header() {
  return (
    <header className="sticky top-0 z-40 px-2.5 pt-2.5 sm:px-4 lg:px-6">
      <div className="relative mx-auto max-w-[84rem]">
        <div aria-hidden="true" className="glass glass-edge absolute inset-0 rounded-[1.75rem]" />
        <div className="relative flex flex-wrap items-center justify-between gap-y-2.5 p-2.5 pl-4 md:flex-nowrap md:pl-6">
          <a href="#top" className="shrink-0 leading-none">
            <span className="block text-[15px] font-bold tracking-[0.02em] sm:text-[16px]">SAID SUPERMARKT</span>
            <span className="mt-1 block text-[12px] text-mute">Essen-Frohnhausen</span>
          </a>
          <SearchBox />
          <CartPill />
        </div>
      </div>
    </header>
  )
}

// Kategorieleiste unter dem Header, scrollt mit der Seite weg
export function CategoryNav() {
  const { showCatalog } = useShop()
  return (
    <nav aria-label="Hauptnavigation" className="mx-auto hidden max-w-[84rem] items-center justify-between gap-4 whitespace-nowrap px-8 pt-4 text-[13.5px] lg:flex xl:gap-6 xl:px-10 xl:text-[14px]">
      <ul className="flex gap-4 xl:gap-8">
        {THEMES.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => showCatalog({ filter: `thema:${t.id}` })} className="min-h-8 font-medium transition-opacity hover:opacity-55">{t.short}</button>
          </li>
        ))}
      </ul>
      <ul className="flex gap-4 text-mute xl:gap-6">
        {[['Paketshop', 'paketshop'], ['Unser Markt', 'markt'], ['Kontakt', 'kontakt']].map(([label, id]) => (
          <li key={id}><a href={`#${id}`} onClick={(e) => { e.preventDefault(); scrollToId(id) }} className="inline-flex min-h-8 items-center transition-colors hover:text-ink">{label}</a></li>
        ))}
      </ul>
    </nav>
  )
}
