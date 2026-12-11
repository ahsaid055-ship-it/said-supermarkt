import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { NAV_LINKS, PHONE_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'
import { PhoneIcon } from './Icons.jsx'
import { ease } from './Reveal.jsx'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <motion.header
      initial={{ y: -30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease }}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:pt-4"
    >
      <nav
        className={`mx-auto flex items-center justify-between rounded-full pl-5 pr-2 transition-all duration-500 ${
          scrolled ? 'glass-strong max-w-3xl py-1.5' : 'glass max-w-5xl py-2'
        }`}
      >
        <a href="#top" className="text-[17px] font-semibold tracking-[-0.02em] text-paper">
          Said <span className="text-mute">Supermarkt</span>
        </a>

        <ul className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="text-[13px] font-medium text-paper/70 transition-colors hover:text-paper">
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5">
          <a href={PHONE_HREF} onClick={notifyCall} className="btn px-4 py-2 text-[13px]">
            <PhoneIcon className="h-4 w-4" /> Anrufen
          </a>
          <button
            aria-label={open ? 'Menü schließen' : 'Menü öffnen'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="grid h-9 w-9 place-items-center rounded-full text-paper hover:bg-white/10 md:hidden"
          >
            <span className="relative block h-3 w-4">
              <span className={`absolute left-0 h-[1.5px] w-4 rounded bg-paper transition-all duration-300 ${open ? 'top-[5px] rotate-45' : 'top-0.5'}`} />
              <span className={`absolute left-0 h-[1.5px] w-4 rounded bg-paper transition-all duration-300 ${open ? 'top-[5px] -rotate-45' : 'top-[9px]'}`} />
            </span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.ul
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.3, ease }}
            className="glass-strong mx-auto mt-2 max-w-5xl overflow-hidden rounded-3xl p-2 md:hidden"
          >
            {NAV_LINKS.map((l, i) => (
              <motion.li key={l.href} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i, ease }}>
                <a href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-[17px] font-medium text-paper/90 hover:bg-white/10">
                  {l.label}
                </a>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
