import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { SectionHead, Reveal } from './Reveal.jsx'
import { ORDER_HREF } from '../config.js'

const PAGE = 48
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })

// lower-case + strip accents so "Getränk" also matches "getrank"
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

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

  const orderLink = (name) => `${ORDER_HREF}${encodeURIComponent(` ${name}`)}`

  return (
    <section id="produkte" className="px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Produkte & Preise"
          title="Finden Sie Ihr Produkt"
          text="Durchsuchen Sie unser Sortiment mit aktuellen Preisen. Alle Preise inkl. MwSt."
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
                <li key={`${p.n}-${p.p}-${i}`} className="glass flex items-center justify-between gap-3 rounded-xl px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white" title={p.n}>{p.n}</p>
                    <p className="text-xs text-white/45">{p.c}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-lg font-extrabold text-white">{euro.format(p.p)}</span>
                    <a
                      href={orderLink(p.n)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${p.n} per WhatsApp bestellen`}
                      className="btn-primary grid h-9 w-9 place-items-center rounded-lg text-lg leading-none"
                    >
                      +
                    </a>
                  </div>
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

            <p className="mt-8 text-center text-xs text-white/40">
              Preise und Verfügbarkeit können im Laden abweichen. Irrtümer und Preisänderungen vorbehalten.
            </p>
          </>
        )}
      </div>
    </section>
  )
}
