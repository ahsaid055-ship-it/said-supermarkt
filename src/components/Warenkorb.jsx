import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCart, euro, lineCents, buildOrderHref, MAX_LINES } from '../cart.jsx'
import ProductThumb from './ProductThumb.jsx'
import { BagIcon, ArrowIcon, CloseIcon, MinusIcon, PlusIcon } from './Icons.jsx'

const ACCENT = '#ffffff' // monochrome send animation
const SEND_DELAY = 2300 // ms the send animation plays before WhatsApp opens

function FlyingDot({ flight, onDone }) {
  const target = useMemo(() => {
    const r = document.getElementById('cart-fab')?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth - 40, y: window.innerHeight - 40 }
  }, [])
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[75] grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-black text-black shadow-[0_0_24px_rgba(255,255,255,0.7)]"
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
          c: ['#ffffff', '#d2d2d7', '#86868b', '#f5f5f7'][i % 4],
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
      className="fixed inset-0 z-[90] grid place-items-center bg-black/90 px-6"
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
            style={{ borderColor: ACCENT }}
            initial={{ scale: 0.6, opacity: 0.9 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 1.2, delay: 0.45, ease: 'easeOut' }}
          />
          <motion.div
            className="grid h-28 w-28 place-items-center rounded-full"
            style={{ background: ACCENT, boxShadow: '0 0 80px rgba(255,255,255,0.35)' }}
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.15, 1] }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <svg viewBox="0 0 52 52" className="h-14 w-14" fill="none" stroke="#000" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <motion.path d="M14 27l8 8 16-17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.45, ease: 'easeOut' }} />
            </svg>
          </motion.div>
        </div>

        <motion.h2 className="mt-8 text-3xl font-semibold tracking-[-0.03em] text-paper" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
          Bestellung ist bereit!
        </motion.h2>
        <motion.p className="mt-2 text-mute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          {count} Stück · {euro.format(total)}
          <br />
          Weiter zu WhatsApp …
        </motion.p>

        <div className="mt-7 h-1 w-56 overflow-hidden rounded-full bg-white/15">
          <motion.div className="h-full rounded-full" style={{ background: ACCENT }} initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: SEND_DELAY / 1000, ease: 'linear' }} />
        </div>

        <a href={href} className="mt-6 text-sm text-mute underline underline-offset-4 hover:text-paper">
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
  const [showExtra, setShowExtra] = useState(false)
  const panelRef = useRef(null)
  const href = useMemo(() => buildOrderHref(lines, { name, note }), [lines, name, note])

  useEffect(() => {
    document.body.style.overflow = open || sending ? 'hidden' : ''
    document.documentElement.classList.toggle('overlay-open', open || sending)
    return () => { document.body.style.overflow = ''; document.documentElement.classList.remove('overlay-open') }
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
        className={`fixed inset-x-3 bottom-3 z-40 flex items-center justify-between gap-3 rounded-full bg-paper px-5 py-3.5 font-semibold text-black shadow-[0_12px_40px_rgba(0,0,0,0.6)] transition-colors hover:bg-white sm:inset-x-auto sm:bottom-6 sm:right-6 sm:justify-start sm:px-5 sm:py-3 ${count === 0 ? 'max-sm:hidden' : ''}`}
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
            className="absolute -right-2.5 -top-2.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-black px-1 text-[11px] font-bold text-white"
          >
            {count}
          </motion.span>
        </span>
        <span className="text-[15px] sm:hidden">Warenkorb ansehen</span>
        <span className="text-[15px] tabular-nums">{count > 0 ? euro.format(total) : 'Warenkorb'}</span>
      </motion.button>

      {flights.map((f) => (
        <FlyingDot key={f.id} flight={f} onDone={() => endFlight(f.id)} />
      ))}

      <AnimatePresence>
        {limitHit && (
          <motion.div
            key="limit"
            role="alert"
            className="fixed bottom-24 left-1/2 border border-white/10 bg-[#1c1c1e] z-[80] w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl px-4 py-3 text-center text-sm text-white"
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
              className="fixed inset-0 z-[70] bg-black/60"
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
              data-lenis-prevent
              className="fixed inset-y-0 right-0 z-[71] border border-white/10 bg-[#121214] shadow-[0_20px_60px_rgba(0,0,0,0.6)] flex w-full max-w-md flex-col overflow-y-auto rounded-none outline-none sm:inset-y-3 sm:right-3 sm:rounded-[2rem]"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 34, stiffness: 320 }}
            >
              <header className="sticky top-0 z-10 flex items-center justify-between border-b hairline bg-[#121214] px-6 py-4">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.02em] text-paper">
                  <BagIcon className="h-6 w-6" /> Warenkorb
                </h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="Warenkorb schließen" className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-paper hover:bg-white/20">
                  <CloseIcon className="h-4 w-4" />
                </button>
              </header>

              {lines.length === 0 ? (
                <div className="grid flex-1 place-items-center px-8 text-center">
                  <div>
                    <BagIcon className="mx-auto h-14 w-14 text-white/30" />
                    <p className="mt-4 text-xl font-semibold text-paper">Ihr Warenkorb ist leer</p>
                    <p className="mt-1 text-[15px] text-mute">Suchen Sie Produkte und tippen Sie auf „+“.</p>
                    <a href="#produkte" onClick={() => setOpen(false)} className="btn mt-6 px-6 py-3">Produkte ansehen</a>
                  </div>
                </div>
              ) : (
                <>
                  <ul className="min-h-[8.5rem] flex-1 space-y-3 overflow-y-auto px-4 py-4">
                    <AnimatePresence initial={false} mode="popLayout">
                      {lines.map((l) => (
                        <motion.li
                          key={l.key}
                          layout
                          initial={{ opacity: 0, x: 40 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -60 }}
                          transition={{ type: 'spring', damping: 26, stiffness: 300 }}
                          className="flex items-center gap-3 rounded-[1.25rem] bg-white/[0.06] p-2.5"
                        >
                          <ProductThumb product={l} size={52} />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[14px] font-medium leading-snug text-paper">{l.n}</p>
                            <p className="mt-0.5 text-xs text-mute">{euro.format(l.p)} pro Stück</p>
                            <div className="mt-2 flex items-center gap-2">
                              <button type="button" onClick={() => dec(l.key)} aria-label={`${l.n}: eins weniger`} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-paper hover:bg-white/20 active:scale-90"><MinusIcon className="h-3.5 w-3.5" /></button>
                              <span className="w-6 text-center text-sm font-semibold tabular-nums text-paper" aria-live="polite">{l.qty}</span>
                              <button type="button" onClick={() => inc(l.key)} aria-label={`${l.n}: eins mehr`} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-paper hover:bg-white/20 active:scale-90"><PlusIcon className="h-3.5 w-3.5" /></button>
                            </div>
                          </div>
                          <div className="flex flex-col items-end justify-between self-stretch">
                            <button type="button" onClick={() => remove(l.key)} aria-label={`${l.n} entfernen`} className="grid h-6 w-6 place-items-center rounded-full text-white/40 hover:bg-white/10 hover:text-paper"><CloseIcon className="h-3.5 w-3.5" /></button>
                            <span className="text-[14px] font-semibold tabular-nums text-paper">{euro.format(lineCents(l) / 100)}</span>
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>

                  <footer className="border-t hairline px-5 pb-5 pt-4">
                    {!showExtra && !name && !note ? (
                      <button type="button" onClick={() => setShowExtra(true)} className="text-[14px] font-medium text-mute transition-colors hover:text-paper">
                        + Name oder Anmerkung hinzufügen
                      </button>
                    ) : (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="grid gap-2 sm:grid-cols-2">
                      <input autoFocus={showExtra && !name} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ihr Name (optional)" aria-label="Ihr Name (optional)" className="rounded-full bg-white/[0.07] px-4 py-2.5 text-[15px] text-paper placeholder-mute outline-none ring-1 ring-transparent focus:ring-white/25" />
                      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Anmerkung (optional)" aria-label="Anmerkung (optional)" className="rounded-full bg-white/[0.07] px-4 py-2.5 text-[15px] text-paper placeholder-mute outline-none ring-1 ring-transparent focus:ring-white/25" />
                    </motion.div>
                    )}
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <p className="text-[13px] text-mute">Gesamt inkl. MwSt.</p>
                        <motion.p key={total} initial={{ scale: 1.12 }} animate={{ scale: 1 }} className="origin-left text-3xl font-semibold tabular-nums tracking-[-0.03em] text-paper">{euro.format(total)}</motion.p>
                      </div>
                      <button type="button" onClick={clear} className="text-sm text-mute underline underline-offset-4 hover:text-paper">Leeren</button>
                    </div>
                    <motion.button
                      type="button"
                      onClick={order}
                      whileTap={{ scale: 0.97 }}
                      className="btn mt-4 w-full px-6 py-4 text-[17px]"
                    >
                      Jetzt bestellen
                      <ArrowIcon className="h-4 w-4" />
                    </motion.button>
                    <p className="mt-3 text-center text-xs leading-relaxed text-mute">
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
