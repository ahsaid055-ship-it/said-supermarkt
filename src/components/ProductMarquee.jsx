import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { useProducts } from '../products.js'
import { euro } from '../cart.jsx'
import { ease } from './Reveal.jsx'

// Deterministic shuffle (changes once a day), so the strip looks fresh but never jumps around while browsing.
function shuffled(list, seed) {
  const a = [...list]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280
    const j = Math.floor((s / 233280) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function Row({ items, reverse, dur }) {
  return (
    <div className="marquee overflow-hidden py-2">
      <ul className={`marquee-track items-start gap-3 ${reverse ? 'reverse' : ''}`} style={{ '--dur': `${dur}s` }}>
        {[...items, ...items].map((p, i) => (
          <li key={`${p.b}-${i}`} aria-hidden={i >= items.length || undefined} className="w-36 shrink-0 rounded-[1.4rem] border border-white/10 bg-white/[0.06] p-2 sm:w-40">
            <div className="relative h-32 overflow-hidden rounded-2xl bg-white sm:h-36">
              <img src={`/img/p/${p.b}.jpg`} alt={i < items.length ? p.n : ''} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-2.5" />
            </div>
            <p className="mt-2 truncate px-1 text-[12px] font-medium text-paper/80">{p.n}</p>
            <p className="px-1 text-[12px] text-mute">{euro.format(p.p)}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function ProductMarquee() {
  const { items } = useProducts()
  const rows = useMemo(() => {
    if (!items) return null
    const day = Math.floor(Date.now() / 86_400_000)
    const pics = shuffled(items.filter((p) => p.b), day).slice(0, 36)
    if (pics.length < 12) return null
    const half = Math.ceil(pics.length / 2)
    return [pics.slice(0, half), pics.slice(half)]
  }, [items])

  if (!rows) return <div className="h-[23rem]" aria-hidden />

  return (
    <motion.section
      aria-label="Produkte aus unserem Sortiment"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, ease, delay: 0.3 }}
      className="relative py-6"
    >
      <Row items={rows[0]} dur={80} />
      <Row items={rows[1]} dur={95} reverse />
    </motion.section>
  )
}
