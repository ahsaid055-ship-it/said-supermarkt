import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { euro } from '../cart.jsx'
import { EXPRESS_CENTS } from '../config.js'
import { PlusIcon } from './Icons.jsx'

const FAQS = [
  {
    q: 'Wie bestelle ich vor?',
    a: 'Legen Sie Artikel in den Warenkorb und tippen Sie auf „Per WhatsApp vorbestellen“. WhatsApp öffnet sich mit Ihrer fertigen Liste, Sie senden sie nur noch ab. Wir bestätigen Ihnen die Verfügbarkeit und packen zusammen. Wer kein WhatsApp nutzt, ruft uns einfach an.',
  },
  {
    q: 'Wann kann ich abholen?',
    a: `In der Regel ist Ihre Vorbestellung 15 Minuten nach unserer Bestätigung abholbereit. Ab ${euro.format(EXPRESS_CENTS / 100)} packen wir vorab fertig, dann holen Sie ohne Wartezeit ab.`,
  },
  {
    q: 'Kann ich Pakete abgeben und abholen?',
    a: 'Ja, für GLS und DPD, während der gesamten Öffnungszeiten. Zum Abholen brauchen Sie die Benachrichtigung und einen gültigen Ausweis.',
  },
  {
    q: 'Gibt es im Markt mehr als auf der Website?',
    a: 'Ja. Frisches Obst, Gemüse und Kräuter sowie einige weitere Artikel finden Sie nur vor Ort. Fragen Sie gern telefonisch oder per WhatsApp nach, ob etwas da ist.',
  },
]

export default function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section className="mx-auto max-w-[84rem] px-4 pt-24 sm:px-6 lg:px-8 lg:pt-36">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <h2 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-5xl">Häufige Fragen</h2>
        <div className="border-t border-line">
          {FAQS.map((f, i) => (
            <div key={f.q} className="border-b border-line">
              <h3>
                <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} aria-controls={`faq-${i}`} className="flex min-h-16 w-full items-center justify-between gap-6 py-4 text-left text-[17px] font-medium">
                  {f.q}
                  <motion.span animate={{ rotate: open === i ? 45 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/[0.05]">
                    <PlusIcon className="h-3.5 w-3.5" />
                  </motion.span>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                    <p className="max-w-[40rem] pb-6 pr-10 text-[16px] leading-relaxed text-mute">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
