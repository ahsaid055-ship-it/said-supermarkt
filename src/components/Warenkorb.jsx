import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCart, euro, lineCents, buildOrderHref, MAX_LINES } from '../cart.jsx'
import ProductThumb from './ProductThumb.jsx'

const WA_GREEN = '#25D366'
const SEND_DELAY = 2300 // ms the send animation plays before WhatsApp opens

const BagIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M6 7h12l-1 13H7L6 7Z" />
    <path d="M9 7a3 3 0 0 1 6 0" />
  </svg>
)

function FlyingDot({ flight, onDone }) {
  const target = useMemo(() => {
    const r = document.getElementById('cart-fab')?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth - 40, y: window.innerHeight - 40 }
  }, [])
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[75] grid h-6 w-6 place-items-center rounded-full bg-redhot text-xs font-black text-white shadow-[0_0_18px_rgba(255,59,74,0.9)]"
      initial={{ x: flight.x - 12, y: flight.y - 12, scale: 1.2, opacity: 1 }}
      animate={{
        x: [flight.x - 12, (flight.x + target.x) / 2 - 12, target.x - 12],
        y: [flight.y - 12, Math.min(flight.y, target.y) - 70, target.y - 12],
        scale: [1.2, 1, 0.35],
        opacity: [1, 1, 0.8],
      }}
      transition={{ duration: 0.8, ease: 'easeInOut', times: [0, 0.45, 1] }}
      onAnimationComplete={onDone}
    >
      +
    </motion.div>
  )
}

function SendOverlay({ total, href, count }) {
  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2 + Math.random() * 0.4
        const d = 110 + Math.random() * 120
        return {
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          r: Math.random() * 540 - 270,
          c: ['#ff3b4a', '#ffffff', WA_GREEN, '#ffd166'][i % 4],
          s: 6 + Math.random() * 6,
          delay: 0.55 + Math.random() * 0.15,
        }
      }),
    [],
  )
  return (
    <motion.div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[90] grid place-items-center bg-black/90 px-6 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative grid h-36 w-36 place-items-center">
          {particles.map((p, i) => (
            <motion.span
              key={i}
              className="absolute left-1/2 top-1/2 rounded-[2px]"
              style={{ width: p.s, height: p.s * 0.6, background: p.c }}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
              animate={{ x: p.x, y: p.y, opacity: [0, 1, 1, 0], scale: [0, 1, 1, 0.6], rotate: p.r }}
              transition={{ duration: 1.3, delay: p.delay, ease: 'easeOut' }}
            />
          ))}
          <motion.span
            className="absolute inset-0 rounded-full border-2"
            style={{ borderColor: WA_GREEN }}
            initial={{ scale: 0.6, opacity: 0.9 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 1.2, delay: 0.45, ease: 'easeOut' }}
          />
          <motion.div
            className="grid h-28 w-28 place-items-center rounded-full"
            style={{ background: WA_GREEN, boxShadow: '0 0 60px rgba(37,211,102,0.55)' }}
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.15, 1] }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <svg viewBox="0 0 52 52" className="h-14 w-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <motion.path d="M14 27l8 8 16-17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.45, ease: 'easeOut' }} />
            </svg>
          </motion.div>
        </div>

        <motion.h2 className="mt-8 text-2xl font-extrabold text-white" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
          Bestellung ist bereit!
        </motion.h2>
        <motion.p className="mt-2 text-white/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          {count} Stück · {euro.format(total)}
          <br />
          Weiter zu WhatsApp …
        </motion.p>

        <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-white/15">
          <motion.div className="h-full rounded-full" style={{ background: WA_GREEN }} initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: SEND_DELAY / 1000, ease: 'linear' }} />
        </div>

        <a href={href} className="mt-6 text-sm text-white/50 underline underline-offset-4 hover:text-white">
          Öffnet sich nichts? Hier tippen.
        </a>
      </div>
    </motion.div>
  )
}

export default function Warenkorb() {
  const { lines, count, total, open, setOpen, flights, endFlight, limitHit, clearLimit, inc, dec, remove, clear } = useCart()
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const panelRef = useRef(null)
  const href = useMemo(() => buildOrderHref(lines, { name, note }), [lines, name, note])

  useEffect(() => {
    document.body.style.overflow = open || sending ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open, sending])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    panelRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  // coming back from WhatsApp via the browser's back button: reset the overlay
  useEffect(() => {
    const onShow = (e) => e.persisted && setSending(false)
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  useEffect(() => {
    if (!limitHit) return
    const t = setTimeout(clearLimit, 3500)
    return () => clearTimeout(t)
  }, [limitHit, clearLimit])

  const order = () => {
    if (!lines.length || sending) return
    setSending(true)
    setTimeout(() => { window.location.href = href }, SEND_DELAY)
    setTimeout(() => setSending(false), SEND_DELAY + 4000) // unfreeze if the page stays open
  }

  return (
    <>
      <motion.button
        id="cart-fab"
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Warenkorb öffnen, ${count} Artikel`}
        className={`btn-primary fixed inset-x-3 bottom-3 z-40 flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 shadow-[0_10px_40px_rgba(0,0,0,0.6)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:justify-start sm:px-4 sm:py-3 ${count === 0 ? 'max-sm:hidden' : ''}`}
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 1.2, type: 'spring', damping: 20 }}
        whileTap={{ scale: 0.94 }}
      >
        <span className="relative">
          <BagIcon className="h-6 w-6" />
          <motion.span
            key={count}
            initial={{ scale: 1.8 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 14 }}
            className="absolute -right-2.5 -top-2.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-extrabold text-black"
          >
            {count}
          </motion.span>
        </span>
        <span className="text-sm font-bold sm:hidden">Warenkorb ansehen</span>
        <span className="text-sm font-bold">{count > 0 ? euro.format(total) : 'Warenkorb'}</span>
      </motion.button>

      {flights.map((f) => (
        <FlyingDot key={f.id} flight={f} onDone={() => endFlight(f.id)} />
      ))}

      <AnimatePresence>
        {limitHit && (
          <motion.div
            key="limit"
            role="alert"
            className="glass fixed bottom-24 left-1/2 z-[80] w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl px-4 py-3 text-center text-sm text-white"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            Maximal {MAX_LINES} verschiedene Artikel pro Bestellung. Bitte senden Sie diese zuerst ab.
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              key="panel"
              ref={panelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Warenkorb"
              className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-md flex-col border-l border-white/15 bg-[#0b0b0b]/95 outline-none backdrop-blur-xl"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 34, stiffness: 320 }}
            >
              <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <h2 className="flex items-center gap-2 text-xl font-extrabold text-white">
                  <BagIcon className="h-6 w-6" /> Ihr Warenkorb
                </h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="Warenkorb schließen" className="grid h-10 w-10 place-items-center rounded-xl text-2xl text-white/70 hover:bg-white/10 hover:text-white">
                  ×
                </button>
              </header>

              {lines.length === 0 ? (
                <div className="grid flex-1 place-items-center px-8 text-center">
                  <div>
                    <div className="text-6xl">🛒</div>
                    <p className="mt-4 text-lg font-bold text-white">Ihr Warenkorb ist leer</p>
                    <p className="mt-1 text-sm text-white/60">Suchen Sie Produkte und tippen Sie auf „+“.</p>
                    <a href="#produkte" onClick={() => setOpen(false)} className="btn-primary mt-6 inline-flex rounded-xl px-6 py-3">Produkte ansehen</a>
                  </div>
                </div>
              ) : (
                <>
                  <ul data-lenis-prevent className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                    <AnimatePresence initial={false} mode="popLayout">
                      {lines.map((l) => (
                        <motion.li
                          key={l.key}
                          layout
                          initial={{ opacity: 0, x: 40 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -60 }}
                          transition={{ type: 'spring', damping: 26, stiffness: 300 }}
                          className="glass flex items-center gap-3 rounded-xl p-3"
                        >
                          <ProductThumb product={l} size={52} />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-semibold leading-snug text-white">{l.n}</p>
                            <p className="mt-0.5 text-xs text-white/50">{euro.format(l.p)} pro Stück</p>
                            <div className="mt-2 flex items-center gap-2">
                              <button type="button" onClick={() => dec(l.key)} aria-label={`${l.n}: eins weniger`} className="grid h-8 w-8 place-items-center rounded-lg border border-white/20 text-lg leading-none text-white hover:bg-white/10">−</button>
                              <span className="w-6 text-center text-sm font-bold text-white" aria-live="polite">{l.qty}</span>
                              <button type="button" onClick={() => inc(l.key)} aria-label={`${l.n}: eins mehr`} className="grid h-8 w-8 place-items-center rounded-lg border border-white/20 text-lg leading-none text-white hover:bg-white/10">+</button>
                            </div>
                          </div>
                          <div className="flex flex-col items-end justify-between self-stretch">
                            <button type="button" onClick={() => remove(l.key)} aria-label={`${l.n} entfernen`} className="text-lg leading-none text-white/40 hover:text-redhot">×</button>
                            <span className="text-sm font-extrabold text-white">{euro.format(lineCents(l) / 100)}</span>
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>

                  <footer className="border-t border-white/10 px-5 pb-5 pt-4">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ihr Name (optional)" aria-label="Ihr Name (optional)" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-white/50" />
                      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Anmerkung (optional)" aria-label="Anmerkung (optional)" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-white/50" />
                    </div>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-white/50">Gesamt inkl. MwSt.</p>
                        <motion.p key={total} initial={{ scale: 1.12 }} animate={{ scale: 1 }} className="origin-left text-3xl font-extrabold text-white">{euro.format(total)}</motion.p>
                      </div>
                      <button type="button" onClick={clear} className="text-sm text-white/50 underline underline-offset-4 hover:text-white">Leeren</button>
                    </div>
                    <motion.button
                      type="button"
                      onClick={order}
                      whileTap={{ scale: 0.97 }}
                      className="btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg"
                    >
                      Jetzt bestellen
                      <span aria-hidden="true">→</span>
                    </motion.button>
                    <p className="mt-3 text-center text-xs leading-relaxed text-white/45">
                      Ihre Bestellung wird per WhatsApp an uns gesendet. Wir bestätigen Ihnen die Verfügbarkeit. Preise ohne Gewähr.
                    </p>
                  </footer>
                </>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>{sending && <SendOverlay total={total} count={count} href={href} />}</AnimatePresence>
    </>
  )
}
