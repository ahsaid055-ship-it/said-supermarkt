import { motion } from 'framer-motion'

const rise = (delay) => ({
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px -60px 0px' },
  transition: { type: 'spring', stiffness: 110, damping: 22, delay },
})

export default function About() {
  return (
    <section id="markt" className="mx-auto max-w-[84rem] px-4 pt-24 sm:px-6 lg:px-8 lg:pt-36">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16">
        <div>
          <h2 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-5xl">Unser Markt in Frohnhausen</h2>
          <p className="mt-5 max-w-[34rem] text-[17px] leading-relaxed text-mute">
            Said Supermarkt liegt in der Frankfurter Straße 4. Bei uns stehen Torshi und Khiarshor neben Ramen, Reis im 5-Kilo-Sack neben
            Safran im 1-Gramm-Päckchen und kalter Doogh neben der Cola.
          </p>
          <p className="mt-4 max-w-[34rem] text-[17px] leading-relaxed text-mute">
            Sie kennen ein Rezept, aber nicht den deutschen Namen der Zutat? Sagen Sie uns, wie sie bei Ihnen zu Hause heißt. Wir zeigen Ihnen
            das richtige Regal.
          </p>
        </div>

        {/* Fotos höchstens in ihrer echten Größe, damit sie scharf bleiben */}
        <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-end gap-3 sm:gap-5 lg:justify-self-end">
          <motion.figure {...rise(0)} className="group max-w-[21rem]">
            <div className="zoom aspect-[3/4] rounded-[1.6rem] bg-sand sm:rounded-[2rem]">
              <img src="/images/laden-aussen.png" width="339" height="455" loading="lazy" alt="Schaufenster und Eingang von Said Supermarkt am Abend, daneben das GLS-Schild" className="h-full w-full object-cover" />
            </div>
            <figcaption className="mt-3 px-1 text-[13.5px] leading-snug text-mute">Frankfurter Straße 4, am Abend</figcaption>
          </motion.figure>
          <motion.figure {...rise(0.08)} className="group max-w-[25rem] lg:pb-10">
            <div className="zoom aspect-[6/5] rounded-[1.6rem] bg-sand sm:rounded-[2rem]">
              <img src="/images/laden-regal.png" width="397" height="528" loading="lazy" alt="Regal an der Kasse mit Snacks, Riegeln und Süßigkeiten" className="h-full w-full object-cover object-bottom" />
            </div>
            <figcaption className="mt-3 px-1 text-[13.5px] leading-snug text-mute">Snacks und Süßes direkt an der Kasse</figcaption>
          </motion.figure>
        </div>
      </div>
    </section>
  )
}
