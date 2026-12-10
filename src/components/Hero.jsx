import { motion, useScroll, useTransform } from 'framer-motion'
import { PHONE_DISPLAY, PHONE_HREF, ORDER_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'

const ease = [0.22, 1, 0.36, 1]
const origins = ['Persisch', 'Afghanisch', 'Indisch', 'Pakistanisch', 'Koreanisch', 'Asiatisch', 'International']

function Chip({ children, className, delay = 0, amp = 10 }) {
  return (
    <motion.div
      className={`glass absolute rounded-xl px-3.5 py-2 text-sm font-semibold text-white ${className}`}
      animate={{ y: [0, -amp, 0] }}
      transition={{ duration: 5 + delay, repeat: Infinity, ease: 'easeInOut', delay }}
    >
      {children}
    </motion.div>
  )
}

export default function Hero() {
  const { scrollY } = useScroll()
  const parallax = useTransform(scrollY, [0, 600], [0, -70])
  const parallaxSlow = useTransform(scrollY, [0, 600], [0, 40])

  return (
    <section id="top" className="relative px-4 pb-16 pt-32 sm:px-6 md:pb-24 md:pt-40">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <motion.span
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}
            className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-white/80 sm:text-sm"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-red shadow-[0_0_10px_#e11d2e]" />
            Mix Markt · Lebensmittel aus aller Welt · Paketshop
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.1 }}
            className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl"
          >
            Die ganze Welt unter einem Dach
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.22 }}
            className="mt-6 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg"
          >
            Willkommen bei <strong className="text-white">Said Supermarkt</strong> – Ihrem Mix Markt mit persischen, afghanischen, indischen,
            pakistanischen, koreanischen, asiatischen und internationalen Lebensmitteln. Dazu Paketabgabe und -abholung bei{' '}
            <strong className="text-white">GLS & DPD</strong>.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.34 }}
            className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap"
          >
            <a href={ORDER_HREF} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-8 py-4 text-base">
              Jetzt bestellen <span aria-hidden>→</span>
            </a>
            <a href={PHONE_HREF} onClick={notifyCall} className="btn-ghost glass inline-flex items-center justify-center gap-2 rounded-xl px-7 py-4 text-base font-semibold text-white">
              <span aria-hidden>📞</span> {PHONE_DISPLAY}
            </a>
            <a href="#sortiment" className="inline-flex items-center justify-center px-3 py-4 text-base font-semibold text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline">
              Sortiment entdecken
            </a>
          </motion.div>
        </div>

        <motion.div style={{ y: parallax }} className="relative mx-auto w-full max-w-md">
          <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease, delay: 0.25 }} className="relative">
            <motion.div
              animate={{ y: [0, -12, 0], rotate: [-1, 1, -1] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="glass relative overflow-hidden rounded-3xl p-7"
            >
              <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
              <div className="relative">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-white/50">
                  <span>Mix Markt</span><span className="text-white/80">Täglich frisch</span>
                </div>
                <div className="mt-6 text-7xl font-extrabold leading-none tracking-tighter text-white sm:text-8xl">
                  7+
                </div>
                <div className="mt-2 text-lg font-bold text-white">Küchen der Welt</div>
                <ul className="mt-6 flex flex-wrap gap-2">
                  {origins.map((o) => (
                    <li key={o} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 transition-colors hover:border-white/40 hover:text-white">{o}</li>
                  ))}
                </ul>
                <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-5 text-sm text-white/70">
                  <span className="text-2xl">📦</span> GLS & DPD Paketshop inklusive
                </div>
              </div>
            </motion.div>

            <motion.div style={{ y: parallaxSlow }}>
              <Chip className="-left-3 -top-5 sm:-left-8" delay={0.3}>🌶️ Gewürze</Chip>
              <Chip className="-right-2 top-1/2 sm:-right-8" delay={1} amp={14}>🍜 Ramen</Chip>
              <Chip className="-bottom-4 left-6 sm:left-10" delay={0.6}>🌾 Basmati</Chip>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
