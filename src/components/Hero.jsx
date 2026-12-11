import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { PHONE_HREF, ADDRESS_LINES, MAPS_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'
import { ArrowIcon, PhoneIcon, PinIcon } from './Icons.jsx'
import { ease } from './Reveal.jsx'

const HEADLINE = ['Die', 'ganze', 'Welt', 'unter', 'einem', 'Dach.']

// Shop hours: daily 9:00–24:00, German time.
function useOpenNow() {
  const calc = () => {
    const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Berlin' }).formatToParts(new Date())
    const h = Number(parts.find((p) => p.type === 'hour')?.value)
    return Number.isFinite(h) ? h >= 9 : true
  }
  const [open, setOpen] = useState(calc)
  useEffect(() => {
    const t = setInterval(() => setOpen(calc()), 60_000)
    return () => clearInterval(t)
  }, [])
  return open
}

export default function Hero() {
  const openNow = useOpenNow()

  return (
    <section id="top" className="relative px-5 pb-10 pt-36 text-center sm:pt-44 md:pb-16">
      <motion.p
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.1 }}
        className="glass inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[13px] font-medium text-paper/85"
      >
        <span className={`pulse-dot h-2 w-2 rounded-full ${openNow ? 'bg-paper' : 'bg-mute'}`} />
        {openNow ? 'Jetzt geöffnet · bis 24 Uhr' : 'Geschlossen · öffnet um 9 Uhr'}
      </motion.p>

      <h1 className="mx-auto mt-7 max-w-5xl text-[13vw] font-semibold leading-[0.98] tracking-[-0.045em] text-paper sm:text-7xl md:text-8xl lg:text-[7.5rem]">
        {HEADLINE.map((w, i) => (
          <motion.span
            key={i}
            className="inline-block"
            initial={{ opacity: 0, y: '0.35em', filter: 'blur(14px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 1, ease, delay: 0.2 + i * 0.08 }}
          >
            {w}
            {i < HEADLINE.length - 1 && ' '}
          </motion.span>
        ))}
      </h1>

      <motion.p
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.75 }}
        className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-mute sm:text-xl"
      >
        Persische, afghanische, indische, pakistanische, koreanische und asiatische Lebensmittel in Essen-Frohnhausen.
        <span className="text-paper"> Online auswählen, per WhatsApp bestellen.</span>
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.9 }}
        className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
      >
        <a href="#produkte" className="btn w-full max-w-xs px-7 py-3.5 text-[17px] sm:w-auto">
          Produkte ansehen <ArrowIcon className="h-4 w-4" />
        </a>
        <a href={PHONE_HREF} onClick={notifyCall} className="btn-glass w-full max-w-xs px-7 py-3.5 text-[17px] sm:w-auto">
          <PhoneIcon className="h-4 w-4" /> Anrufen
        </a>
      </motion.div>

      <motion.a
        href={MAPS_HREF} target="_blank" rel="noopener noreferrer"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1.1 }}
        className="mt-8 inline-flex items-center gap-1.5 text-left text-sm text-mute transition-colors hover:text-paper"
      >
        <PinIcon className="h-4 w-4 shrink-0" />
        <span>
          <span className="whitespace-nowrap">{ADDRESS_LINES[0]},</span> <span className="whitespace-nowrap">{ADDRESS_LINES[1]}</span>
        </span>
      </motion.a>
    </section>
  )
}
