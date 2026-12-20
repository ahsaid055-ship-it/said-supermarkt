import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { euro } from '../cart.jsx'
import { MIN_ORDER_CENTS } from '../config.js'
import { useStatus } from '../lib/hours.js'
import { useProducts } from '../lib/useProducts.js'

export function StatusDot({ open }) {
  return <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${open ? 'live-dot bg-open' : 'bg-[#a1a1a6]'}`} />
}

export default function TopBar() {
  const status = useStatus()
  const { items } = useProducts()
  const countLabel = items ? `Über ${(Math.floor(items.length / 50) * 50).toLocaleString('de-DE')} Artikel` : 'Über 1.900 Artikel'
  const minOrderLabel = MIN_ORDER_CENTS % 100 === 0 ? `${MIN_ORDER_CENTS / 100} €` : euro.format(MIN_ORDER_CENTS / 100)
  const anchors = [`Mindestbestellwert ${minOrderLabel}`, countLabel, 'Vorbestellung in 15 Min. abholbereit', 'GLS & DPD Paketshop']
  const [i, setI] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % anchors.length), 3800)
    return () => clearInterval(id)
  }, [anchors.length])

  return (
    <div className="border-b border-line bg-card text-[12.5px] text-mute">
      <div className="mx-auto flex h-10 max-w-[84rem] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <p className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <StatusDot open={status.open} />
          {status.open ? (
            <>
              <span className="font-semibold text-ink sm:hidden">Geöffnet {status.detail.replace('Heute ', '')}</span>
              <span className="font-semibold text-ink max-sm:hidden">{status.title}</span>
              <span className="max-sm:hidden">{status.detail}</span>
            </>
          ) : (
            <span className="font-semibold text-ink">{status.detail}</span>
          )}
        </p>

        <ul className="hidden items-center gap-7 lg:flex">
          {anchors.map((a) => <li key={a} className="whitespace-nowrap">{a}</li>)}
        </ul>

        {/* schmale Bildschirme: ein Vorteil nach dem anderen */}
        <div aria-hidden="true" className="relative h-5 min-w-0 flex-1 overflow-hidden text-right lg:hidden">
          <AnimatePresence initial={false}>
            <motion.span
              key={i}
              className="absolute inset-y-0 right-0 max-w-full truncate"
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {anchors[i].replace('Vorbestellung in 15 Min. abholbereit', 'In 15 Min. abholbereit')}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
