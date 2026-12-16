import { memo, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { euro, itemKey, MAX_QTY, useCartActions } from '../cart.jsx'
import { DEPARTMENT } from '../lib/catalog.js'
import { extractSize } from '../lib/format.js'
import { useShop } from '../shop.jsx'
import { BagIcon, CheckIcon } from './Icons.jsx'
import ProductImage from './ProductImage.jsx'
import Stepper from './Stepper.jsx'

const pop = {
  initial: { scale: 0.4, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  exit: { scale: 0.4, opacity: 0 },
  transition: { type: 'spring', stiffness: 520, damping: 26 },
}

// Menge wählen und in den Warenkorb legen; auf der Karte und im Produktdetail dieselbe Logik
export function useAddToCart(product) {
  const { add } = useCartActions()
  const [qty, setQty] = useState(1)
  const [done, setDone] = useState(false)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  return {
    qty,
    done,
    minus: () => setQty((q) => Math.max(1, q - 1)),
    plus: () => setQty((q) => Math.min(MAX_QTY, q + 1)),
    submit: () => {
      add(product, qty)
      setQty(1)
      setDone(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setDone(false), 1300)
    },
  }
}

export default memo(function ProductCard({ product, openProduct, inCart = 0, index = 0, eager = false }) {
  const { change, setOpen } = useCartActions()
  const { qty, done, minus, plus, submit } = useAddToCart(product)
  const cardRef = useRef(null)
  const show = () => openProduct(product, cardRef.current?.getBoundingClientRect())
  const size = extractSize(product.title)
  const key = itemKey(product)

  return (
    <li
      ref={cardRef}
      className="product-card card rise group flex flex-col rounded-[1.5rem] p-2 sm:rounded-[1.75rem]"
      style={{ animationDelay: `${Math.min(index, 11) * 28}ms` }}
    >
      {/* Bild öffnet wie der Name das Produktdetail; für Tastatur und Screenreader reicht der Name */}
      <button type="button" onClick={show} tabIndex={-1} aria-hidden="true" className="relative block">
        <span className="zoom block aspect-square rounded-[1.1rem] bg-white sm:rounded-[1.3rem]">
          <ProductImage product={product} eager={eager} />
        </span>
        <AnimatePresence>
          {inCart > 0 && (
            <motion.span key="im-korb" {...pop} className="absolute right-1 top-1 rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold tabular-nums text-white">
              {inCart} im Korb
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-2.5 sm:px-2 sm:pb-2">
        <p className="flex items-center gap-1.5 text-[12px] text-mute">
          <span className="truncate">{DEPARTMENT[product.dept].badge}</span>
          {size && <span className="shrink-0 rounded-full bg-sand px-1.5 py-0.5 text-[11px] font-medium text-ink/80">{size}</span>}
          {product.age && <span className="shrink-0 rounded-full bg-sand px-1.5 py-0.5 text-[11px] font-semibold text-ink">ab {product.age}</span>}
        </p>
        <h3 className="mt-1 min-h-[2.6em] text-[14.5px] leading-[1.3] sm:text-[15px]">
          <button type="button" onClick={show} className="line-clamp-2 w-full text-left font-medium [overflow-wrap:anywhere]">
            {product.title}
          </button>
        </h3>
        <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-2">
          <span className="text-[19px] font-semibold tabular-nums tracking-[-0.02em] sm:text-[21px]">{euro.format(product.p)}</span>
          <span className="text-[11.5px] text-mute">inkl. MwSt.</span>
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-1.5 max-[359px]:flex-col max-[359px]:items-stretch">
          {inCart > 0 ? (
            <>
              <Stepper value={inCart} onMinus={() => change(key, -1)} onPlus={() => change(key, 1)} label={product.title} />
              <button type="button" onClick={() => setOpen(true)} aria-label={`Warenkorb öffnen (${inCart} × ${product.title})`} className="btn-glass h-10 min-h-10 w-10 shrink-0 max-[359px]:w-full sm:w-12">
                <CheckIcon className="h-[1.15rem] w-[1.15rem]" strokeWidth={2.4} />
              </button>
            </>
          ) : (
            <>
              <Stepper value={qty} onMinus={minus} onPlus={plus} minusDisabled={qty === 1} label={product.title} />
              <button type="button" onClick={submit} aria-label={`${qty} × ${product.title} in den Warenkorb`} className="btn h-10 min-h-10 w-10 shrink-0 max-[359px]:w-full sm:w-12">
                <AnimatePresence mode="popLayout" initial={false}>
                  {done ? (
                    <motion.span key="ok" {...pop}><CheckIcon className="h-[1.15rem] w-[1.15rem]" strokeWidth={2.4} /></motion.span>
                  ) : (
                    <motion.span key="bag" {...pop}><BagIcon className="h-[1.15rem] w-[1.15rem]" /></motion.span>
                  )}
                </AnimatePresence>
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  )
})
