import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { buildOrderHref, buildOrderMessage, euro, lineCents, MAX_LINES, useCart, useCartActions } from '../cart.jsx'
import { EXPRESS_CENTS, MIN_ORDER_CENTS, PHONE_HREF } from '../config.js'
import { enrich } from '../lib/catalog.js'
import { OPEN_TIME, useStatus } from '../lib/hours.js'
import { useDialog } from '../lib/useDialog.js'
import { useShop } from '../shop.jsx'
import { BagIcon, ChatIcon, CheckIcon, CloseIcon, PhoneIcon } from './Icons.jsx'
import ProductImage from './ProductImage.jsx'
import Scrim from './Scrim.jsx'
import Stepper from './Stepper.jsx'
import { notifyCall } from './Toast.jsx'

const GOAL = euro.format(EXPRESS_CENTS / 100)
const MIN_ORDER = euro.format(MIN_ORDER_CENTS / 100)

function ExpressProgress({ cents }) {
  const left = EXPRESS_CENTS - cents
  const reached = left <= 0
  return (
    <div className="mx-4 rounded-[1.4rem] bg-white/75 p-4 shadow-[0_0_0_1px_rgba(0,0,0,0.05)]" aria-live="polite">
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        {reached && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 18 }}
            className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-white"
          >
            <CheckIcon className="h-3 w-3" strokeWidth={3} />
          </motion.span>
        )}
        {reached ? 'Express-Abholung ist dabei' : cents === 0 ? `Ab ${GOAL}: Express-Abholung` : `Noch ${euro.format(left / 100)} bis zur Express-Abholung`}
      </p>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-black/[0.08]"
        role="progressbar"
        aria-label="Fortschritt bis zur Express-Abholung"
        aria-valuemin={0}
        aria-valuemax={EXPRESS_CENTS / 100}
        aria-valuenow={Math.min(cents, EXPRESS_CENTS) / 100}
      >
        <motion.div
          className="h-full origin-left rounded-full bg-ink"
          initial={false}
          animate={{ scaleX: Math.min(1, cents / EXPRESS_CENTS) }}
          transition={{ type: 'spring', stiffness: 140, damping: 22 }}
        />
      </div>
      <p className="mt-2.5 text-[13px] leading-snug text-mute">
        {reached ? 'Wir packen Ihren Einkauf vorab fertig. Sie holen ihn ohne Wartezeit ab.' : `Ab ${GOAL} packen wir Ihren Einkauf vorab fertig: Abholung ohne Wartezeit.`}
      </p>
    </div>
  )
}

function Line({ line }) {
  const { change, remove } = useCartActions()
  const product = useMemo(() => enrich({ n: line.n, p: line.p, c: line.c, b: line.b }), [line.n, line.p, line.c, line.b])
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 340, damping: 32 }}
      className="flex gap-3 border-b border-line py-3.5 last:border-0"
    >
      <span className="h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-[1.1rem] bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.05)]">
        <ProductImage product={product} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="line-clamp-2 text-[14.5px] font-medium leading-snug [overflow-wrap:anywhere]">{product.title}</p>
          <p className="shrink-0 text-[15px] font-semibold tabular-nums">{euro.format(lineCents(line) / 100)}</p>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <Stepper value={line.qty} onMinus={() => change(line.key, -1)} onPlus={() => change(line.key, 1)} label={product.title} />
          <span className="whitespace-nowrap text-[13px] tabular-nums text-mute max-[359px]:hidden">{line.qty > 1 && `je ${euro.format(line.p)}`}</span>
          <button
            type="button"
            onClick={() => remove(line.key)}
            aria-label={`${product.title} entfernen`}
            className="-mr-2 ml-auto min-h-10 px-2 text-[13px] text-mute underline decoration-black/15 underline-offset-4 hover:text-ink"
          >
            Entfernen
          </button>
        </div>
      </div>
    </motion.li>
  )
}

const FIELD = 'h-11 w-full rounded-full bg-white/80 px-4 text-[16px] outline-none shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_#111]'
const NAME_KEY = 'said-name-v1'

function loadName() {
  try { return localStorage.getItem(NAME_KEY) || '' } catch { return '' }
}

function Checkout() {
  const { lines, cents, total } = useCart()
  const { clear } = useCartActions()
  const status = useStatus()
  const underMin = cents < MIN_ORDER_CENTS
  const missing = MIN_ORDER_CENTS - cents
  const [name, setName] = useState(loadName)
  const [note, setNote] = useState('')
  const [extra, setExtra] = useState(() => Boolean(loadName()))
  const [sent, setSent] = useState(false)
  const [copied, setCopied] = useState(false)
  const sentTimer = useRef()
  const copyTimer = useRef()
  const nameRef = useRef(null)
  const shouldFocusName = useRef(false)
  const href = useMemo(() => buildOrderHref(lines, { name, note }), [lines, name, note])
  useEffect(() => () => { clearTimeout(sentTimer.current); clearTimeout(copyTimer.current) }, [])
  useEffect(() => { setSent(false); setCopied(false) }, [lines])
  useEffect(() => {
    if (extra && shouldFocusName.current) {
      shouldFocusName.current = false
      nameRef.current?.focus()
    }
  }, [extra])
  useEffect(() => {
    try {
      if (name) localStorage.setItem(NAME_KEY, name)
      else localStorage.removeItem(NAME_KEY)
    } catch { /* privater Modus */ }
  }, [name])

  const copyOrder = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderMessage(lines, { name, note }))
      setCopied(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 2500)
    } catch { /* Zwischenablage nicht verfügbar */ }
  }

  return (
    <footer className="border-t border-line px-5 pb-5 pt-2">
      {lines.length >= MAX_LINES && (
        <p role="alert" className="my-2 text-[13px] font-medium">Mehr als {MAX_LINES} verschiedene Artikel passen nicht in eine Nachricht. Bitte erst diese Bestellung senden.</p>
      )}
      {extra ? (
        <div className="grid gap-2 pb-3 pt-2">
          <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Ihr Name (freiwillig)" aria-label="Ihr Name (freiwillig)" className={FIELD} />
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Abholzeit, Anmerkung (freiwillig)" aria-label="Abholzeit oder Anmerkung (freiwillig)" className={FIELD} />
        </div>
      ) : (
        <button type="button" onClick={() => { shouldFocusName.current = true; setExtra(true) }} className="min-h-10 text-[14px] font-medium underline decoration-black/20 underline-offset-4">Name oder Abholzeit ergänzen</button>
      )}
      <div className="flex items-end justify-between pb-3.5 pt-1">
        <p className="text-[14px] text-mute">Gesamt inkl. MwSt.</p>
        <p className="text-[1.9rem] font-semibold leading-none tabular-nums tracking-[-0.035em]">{euro.format(total)}</p>
      </div>
      {!status.open && (
        <p role="status" className="mb-2.5 rounded-2xl bg-black/[0.045] px-3.5 py-2 text-[12.5px] leading-snug text-mute">
          <span className="font-semibold text-ink">{status.title}:</span> {status.detail}. Wir bestätigen Ihre Vorbestellung ab {OPEN_TIME} Uhr.
        </p>
      )}
      {underMin && (
        <p role="status" className="mb-2.5 rounded-2xl bg-black/[0.045] px-3.5 py-2 text-[12.5px] leading-snug text-mute">
          Noch <span className="font-semibold tabular-nums text-ink">{euro.format(missing / 100)}</span> bis zum Mindestbestellwert von {MIN_ORDER}.
        </p>
      )}
      {underMin ? (
        <button type="button" disabled className="btn h-[3.25rem] w-full cursor-not-allowed text-[16px] opacity-45">
          <ChatIcon className="h-[1.15rem] w-[1.15rem]" /> Per WhatsApp vorbestellen
        </button>
      ) : (
        <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => { clearTimeout(sentTimer.current); sentTimer.current = setTimeout(() => setSent(true), 600) }} className="btn h-[3.25rem] w-full text-[16px]">
          <ChatIcon className="h-[1.15rem] w-[1.15rem]" /> Per WhatsApp vorbestellen
        </a>
      )}
      <a href={PHONE_HREF} onClick={notifyCall} className="btn-glass mt-2 h-[3.25rem] w-full text-[16px]">
        <PhoneIcon className="h-[1.15rem] w-[1.15rem]" /> Telefonisch bestellen
      </a>
      {!underMin && (
        <button type="button" onClick={copyOrder} className="mt-2 block w-full min-h-9 text-center text-[13px] font-medium text-mute underline decoration-black/15 underline-offset-4 hover:text-ink">
          {copied ? 'Bestelltext kopiert' : 'Oder Bestelltext kopieren'}
        </button>
      )}
      {sent ? (
        <p role="status" className="mt-3 text-center text-[13px] leading-snug">
          Bitte die Nachricht in WhatsApp noch absenden.{' '}
          <button type="button" onClick={clear} className="font-semibold underline underline-offset-4">Warenkorb leeren</button>
        </p>
      ) : (
        <p className="mt-3 text-center text-[12.5px] leading-snug text-mute">WhatsApp öffnet sich mit Ihrer fertigen Liste. Bezahlt wird bei der Abholung.</p>
      )}
    </footer>
  )
}

export default function CartDrawer() {
  const { lines, count, cents, open } = useCart()
  const { setOpen } = useCartActions()
  const { showCatalog } = useShop()
  const ref = useDialog(open, () => setOpen(false))

  return (
    <AnimatePresence>
      {open && (
        <div key="korb">
          <Scrim onClick={() => setOpen(false)} />
          {/* nur verschieben, nicht einblenden: so bleibt die Unschärfe während der ganzen Bewegung sichtbar */}
          <motion.aside
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label="Warenkorb"
            tabIndex={-1}
            initial={{ x: '105%' }}
            animate={{ x: 0 }}
            exit={{ x: '105%', transition: { duration: 0.28, ease: [0.4, 0, 0.8, 0.4] } }}
            transition={{ type: 'spring', stiffness: 300, damping: 34 }}
            className="glass glass-thick glass-edge fixed inset-y-2 right-2 z-[51] flex w-[calc(100%-1rem)] max-w-[27rem] flex-col overflow-hidden rounded-[2rem] outline-none sm:inset-y-3 sm:right-3"
          >
            <header className="flex items-center justify-between pb-3 pl-6 pr-4 pt-4">
              <h2 className="text-[1.35rem] font-semibold tracking-[-0.025em]">
                Warenkorb {count > 0 && <span className="font-normal text-mute">{count}</span>}
              </h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Warenkorb schließen" className="btn-glass h-11 w-11"><CloseIcon className="h-4 w-4" /></button>
            </header>

            <ExpressProgress cents={cents} />

            {lines.length === 0 ? (
              <div className="grid flex-1 place-items-center px-8 pb-10 text-center">
                <div>
                  <BagIcon className="mx-auto h-12 w-12 text-black/25" strokeWidth={1.2} />
                  <p className="mt-4 text-lg font-semibold tracking-[-0.02em]">Noch nichts im Warenkorb</p>
                  <p className="mt-1 text-[15px] text-mute">Mindestbestellwert für Vorbestellungen: {MIN_ORDER}.</p>
                  <button type="button" onClick={() => { setOpen(false); showCatalog({}) }} className="btn mt-6 h-12 px-7">Sortiment ansehen</button>
                </div>
              </div>
            ) : (
              <>
                <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-1">
                  <AnimatePresence initial={false} mode="popLayout">
                    {lines.map((l) => <Line key={l.key} line={l} />)}
                  </AnimatePresence>
                </ul>
                <Checkout />
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
