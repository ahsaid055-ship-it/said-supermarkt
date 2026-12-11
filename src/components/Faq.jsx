import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SectionHead, Reveal, ease } from './Reveal.jsx'
import { PHONE_DISPLAY, PHONE_HREF, ORDER_HREF, ADDRESS_LINES, HOURS, MAPS_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'
import { ChatIcon, ClockIcon, PhoneIcon, PinIcon, PlusIcon } from './Icons.jsx'

const faqs = [
  { q: 'Wie funktioniert die Bestellung?', a: 'Suchen Sie Ihre Produkte oben in „Produkte & Preise“, legen Sie sie in den Warenkorb und tippen Sie auf „Jetzt bestellen“. WhatsApp öffnet sich mit Ihrer fertigen Bestellliste – Sie müssen sie nur noch absenden. Wir bestätigen Ihnen die Verfügbarkeit.' },
  { q: 'Kann ich bei Ihnen Pakete abholen?', a: 'Ja! Wir sind GLS- und DPD-Paketshop. Bitte bringen Sie die Benachrichtigung und einen gültigen Ausweis mit, dann erhalten Sie Ihr Paket direkt bei uns.' },
  { q: 'Kann ich Pakete bei Ihnen abgeben?', a: 'Selbstverständlich. Frankierte oder vorbereitete GLS- und DPD-Pakete nehmen wir während unserer Öffnungszeiten gerne an.' },
  { q: 'Welche Produkte führen Sie?', a: 'Als Mix Markt führen wir persische, afghanische, indische, pakistanische, koreanische, asiatische und internationale Lebensmittel – von Basmati-Reis, Safran und Gewürzen über Ramen und Saucen bis zu Getränken, Snacks und Haushaltsartikeln.' },
  { q: 'Wie erfahre ich, ob ein Produkt verfügbar ist?', a: 'Rufen Sie uns einfach an oder schreiben Sie uns per WhatsApp – wir prüfen gern, ob der gewünschte Artikel vorrätig ist.' },
  { q: 'Haben Sie auch Tiefkühl- und kalte Produkte?', a: 'Ja, wir führen Tiefkühlspezialitäten sowie kalte Getränke und Bubble-Tea-Produkte.' },
]

function Item({ f, open, onClick, last }) {
  return (
    <div className={last ? '' : 'border-b hairline'}>
      <button onClick={onClick} aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-7">
        <span className="text-[17px] font-medium text-paper">{f.q}</span>
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.35, ease }} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-paper">
          <PlusIcon className="h-3.5 w-3.5" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease }}
            className="overflow-hidden"
          >
            <p className="px-5 pb-6 leading-relaxed text-mute sm:px-7">{f.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="kontakt" className="px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-3xl">
        <SectionHead eyebrow="Fragen & Kontakt" title="Gut zu wissen." />
        <Reveal className="glass overflow-hidden rounded-[1.75rem]">
          {faqs.map((f, i) => (
            <Item key={f.q} f={f} last={i === faqs.length - 1} open={open === i} onClick={() => setOpen(open === i ? -1 : i)} />
          ))}
        </Reveal>

        <Reveal className="glass mt-6 rounded-[1.75rem] p-7 text-center sm:p-10">
          <h3 className="text-3xl font-semibold tracking-[-0.03em] text-paper">Noch Fragen? Wir sind da.</h3>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a href={ORDER_HREF} target="_blank" rel="noopener noreferrer" className="btn w-full max-w-xs px-7 py-3.5 text-[17px] sm:w-auto">
              <ChatIcon className="h-4 w-4" /> WhatsApp schreiben
            </a>
            <a href={PHONE_HREF} onClick={notifyCall} className="btn-glass w-full max-w-xs px-7 py-3.5 text-[17px] sm:w-auto">
              <PhoneIcon className="h-4 w-4" /> {PHONE_DISPLAY}
            </a>
          </div>
          <div className="mt-8 flex flex-col items-center justify-center gap-2 text-[15px] text-mute sm:flex-row sm:gap-6">
            <a href={MAPS_HREF} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 transition-colors hover:text-paper">
              <PinIcon className="h-4 w-4" /> {ADDRESS_LINES.join(', ')}
            </a>
            <span className="inline-flex items-center gap-1.5"><ClockIcon className="h-4 w-4" /> {HOURS}</span>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
