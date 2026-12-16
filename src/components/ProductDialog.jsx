import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { euro, itemKey, useCart } from '../cart.jsx'
import { CITY, STREET } from '../config.js'
import { DEPARTMENT } from '../lib/catalog.js'
import { HOURS_RANGE } from '../lib/hours.js'
import { useDialog } from '../lib/useDialog.js'
import { useProducts } from '../lib/useProducts.js'
import { useShop } from '../shop.jsx'
import { BagIcon, CheckIcon, CloseIcon } from './Icons.jsx'
import { useAddToCart } from './ProductCard.jsx'
import ProductImage from './ProductImage.jsx'
import Scrim from './Scrim.jsx'
import Stepper from './Stepper.jsx'

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4"><dt className="text-mute">{label}</dt><dd className="text-right">{children}</dd></div>
)

function Details({ product }) {
  const { qtyByKey } = useCart()
  const { qty, done, minus, plus, submit } = useAddToCart(product)
  const inCart = qtyByKey.get(itemKey(product)) || 0
  return (
    <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
      <div className="group">
        <div className="zoom aspect-[5/4] max-h-[38dvh] w-full rounded-[1.75rem] bg-white sm:aspect-square sm:max-h-none">
          <ProductImage key={product.id} product={product} eager large />
        </div>
      </div>
      <div className="flex flex-col px-2 pb-2 sm:px-0 sm:py-5 sm:pr-5">
        <p className="text-[14px] text-mute sm:pr-12">{DEPARTMENT[product.dept].label}</p>
        <h2 className="mt-1.5 text-[1.7rem] font-semibold leading-[1.12] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-[2.1rem]">{product.title}</h2>
        <p className="mt-4 flex items-baseline gap-2">
          <span className="text-[2rem] font-semibold tabular-nums tracking-[-0.03em]">{euro.format(product.p)}</span>
          <span className="text-[14px] text-mute">inkl. MwSt.</span>
        </p>
        <div className="mt-5 flex items-center gap-2.5">
          <Stepper size="lg" value={qty} onMinus={minus} onPlus={plus} minusDisabled={qty === 1} label={product.title} />
          <button type="button" onClick={submit} aria-label={`${qty} × ${product.title} in den Warenkorb`} className="btn h-12 min-w-0 flex-1 px-4 text-[15px]">
            {done ? (
              <><CheckIcon className="h-4 w-4" strokeWidth={2.4} /> Im Warenkorb</>
            ) : (
              <><BagIcon className="h-[1.15rem] w-[1.15rem]" /> In den Warenkorb</>
            )}
          </button>
        </div>
        <p className="mt-2.5 min-h-5 text-[14px] text-mute" aria-live="polite">
          {qty > 1
            ? `${qty} Stück zusammen ${euro.format((Math.round(product.p * 100) * qty) / 100)}${inCart > 0 ? ` · bereits ${inCart} im Warenkorb` : ''}`
            : inCart > 0 && `${inCart} Stück in Ihrem Warenkorb`}
        </p>
        <dl className="mt-auto space-y-2 border-t border-line pt-4 text-[14px]">
          <Row label="Abholung">{STREET}, {CITY}</Row>
          <Row label="Täglich">{HOURS_RANGE}</Row>
          {product.age && <Row label="Altersnachweis">ab {product.age} Jahren, mit Ausweis</Row>}
        </dl>
      </div>
    </div>
  )
}

function Content({ product, rect, dialogRef }) {
  const { closeProduct, openProduct } = useShop()
  const { items } = useProducts()
  const similar = useMemo(
    () =>
      (items || [])
        .filter((p) => p.dept === product.dept && p.id !== product.id && p.b)
        .sort((a, b) => Math.abs(a.p - product.p) - Math.abs(b.p - product.p))
        .slice(0, 4),
    [items, product],
  )

  // iOS-Zoom: das Fenster wächst aus der angetippten Karte heraus und schrumpft beim Schließen dorthin zurück
  const from = useMemo(() => {
    if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) return { x: 0, y: 40, scale: 0.92 }
    return {
      x: rect.left + rect.width / 2 - window.innerWidth / 2,
      y: rect.top + rect.height / 2 - window.innerHeight / 2,
      scale: Math.max(0.2, Math.min(0.6, rect.width / Math.min(window.innerWidth, 880))),
    }
  }, [rect])

  return (
    <>
      <Scrim />
      <div className="fixed inset-0 z-[51] grid place-items-center overflow-hidden p-3 sm:p-6" onClick={(e) => e.target === e.currentTarget && closeProduct()}>
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={product.title}
          tabIndex={-1}
          initial={{ ...from, opacity: 0 }}
          animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          exit={{ ...from, opacity: 0, transition: { duration: 0.26, ease: [0.4, 0, 0.6, 1] } }}
          transition={{ type: 'spring', stiffness: 300, damping: 30, opacity: { duration: 0.18 } }}
          className="glass glass-thick relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[55rem] flex-col overflow-hidden rounded-[2.25rem] outline-none"
        >
          <button type="button" onClick={closeProduct} aria-label="Schließen" className="btn-glass absolute right-5 top-5 z-10 h-11 w-11"><CloseIcon className="h-4 w-4" /></button>
          <div data-scroll className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4">
            <Details key={product.id} product={product} />
            {similar.length > 0 && (
              <div className="px-2 pb-2 pt-6 sm:px-1">
                <h3 className="text-[15px] font-semibold">Ähnliche Artikel</h3>
                <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {similar.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => { dialogRef.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0 }); openProduct(p, null) }}
                        className="group block w-full rounded-[1.2rem] text-left"
                      >
                        <span className="zoom block aspect-[4/3] rounded-[1.2rem] bg-white"><ProductImage product={p} /></span>
                        <span className="mt-2 line-clamp-1 px-1 text-[13.5px] font-medium">{p.title}</span>
                        <span className="px-1 text-[13.5px] tabular-nums text-mute">{euro.format(p.p)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </>
  )
}

export default function ProductDialog() {
  const { product, closeProduct } = useShop()
  const ref = useDialog(!!product, closeProduct)
  return <AnimatePresence>{product && <Content key="produkt" product={product.item} rect={product.rect} dialogRef={ref} />}</AnimatePresence>
}
