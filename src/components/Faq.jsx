import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SectionHead, Reveal } from './Reveal.jsx'
import { PHONE_DISPLAY, PHONE_HREF, ORDER_HREF, ADDRESS_LINES, HOURS } from '../config.js'
import { notifyCall } from './Toast.jsx'

const faqs = [
  { q: 'Kann ich bei Ihnen Pakete abholen?', a: 'Ja! Wir sind GLS- und DPD-Paketshop. Bitte bringen Sie die Benachrichtigung und einen gültigen Ausweis mit, dann erhalten Sie Ihr Paket direkt bei uns.' },
  { q: 'Kann ich Pakete bei Ihnen abgeben?', a: 'Selbstverständlich. Frankierte oder vorbereitete GLS- und DPD-Pakete nehmen wir während unserer Öffnungszeiten gerne an.' },
  { q: 'Welche Produkte führen Sie?', a: 'Als Mix Markt führen wir persische, afghanische, indische, pakistanische, koreanische, asiatische und internationale Lebensmittel – von Basmati-Reis, Safran und Gewürzen über Ramen und Saucen bis zu Getränken, Snacks und Haushaltsartikeln.' },
  { q: 'Wie erfahre ich, ob ein Produkt verfügbar ist?', a: 'Rufen Sie uns einfach an – wir prüfen gern, ob der gewünschte Artikel vorrätig ist.' },
  { q: 'Haben Sie auch Tiefkühl- und kalte Produkte?', a: 'Ja, wir führen Tiefkühlspezialitäten sowie kalte Getränke und Bubble-Tea-Produkte.' },
]

function Item({ f, open, onClick }) {
  return (
    <div className={`glass rounded-2xl transition-colors duration-300 ${open ? 'border-white/40' : ''}`}>
      <button onClick={onClick} aria-expanded={open} className="flex w-full items-center justify-between gap-4 p-5 text-left sm:p-6">
        <span className="font-semibold text-cream sm:text-lg">{f.q}</span>
        <motion.span animate={{ rotate: open ? 45 : 0 }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/20 text-xl text-saffron">+</motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="px-5 pb-6 leading-relaxed text-white/70 sm:px-6">{f.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="kontakt" className="px-4 py-16 sm:px-6 md:py-24">
      <div className="mx-auto max-w-3xl">
        <SectionHead eyebrow="FAQ & Kontakt" title="Häufige Fragen" text="Noch etwas unklar? Wir helfen Ihnen gerne persönlich weiter." />
        <div className="space-y-3">
          {faqs.map((f, i) => (
            <Reveal key={f.q} delay={i * 0.05} y={18}>
              <Item f={f} open={open === i} onClick={() => setOpen(open === i ? -1 : i)} />
            </Reveal>
          ))}
        </div>
        <Reveal className="glass mt-10 rounded-3xl p-8 text-center">
          <h3 className="text-xl font-extrabold text-cream sm:text-2xl">Sie haben eine Frage? Rufen Sie uns an!</h3>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a href={ORDER_HREF} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex items-center gap-2 rounded-xl px-8 py-4 text-lg">Jetzt bestellen</a>
            <a href={PHONE_HREF} onClick={notifyCall} className="btn-ghost glass inline-flex items-center gap-2 rounded-xl px-8 py-4 text-lg font-semibold text-white">📞 {PHONE_DISPLAY}</a>
          </div>
          <p className="mt-6 text-sm text-white/65">
            📍 {ADDRESS_LINES.join(', ')} · 🕘 {HOURS}
          </p>
        </Reveal>
      </div>
    </section>
  )
}
