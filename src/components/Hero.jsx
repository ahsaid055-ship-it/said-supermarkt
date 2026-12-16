import { motion } from 'framer-motion'
import { MAPS_HREF, PHOTOS, unsplash } from '../config.js'
import { useStatus } from '../lib/hours.js'
import { THEMES } from '../lib/catalog.js'
import { useProducts } from '../lib/useProducts.js'
import { useShop } from '../shop.jsx'
import { ArrowIcon, PinIcon } from './Icons.jsx'
import { SheenLight, useSheen } from './Sheen.jsx'
import { StatusDot } from './TopBar.jsx'

const spring = { type: 'spring', stiffness: 120, damping: 22 }

export default function Hero() {
  const status = useStatus()
  const { showCatalog } = useShop()
  return (
    <section id="top" className="mx-auto max-w-[84rem] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-7">
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="lg:py-10">
          <h1 className="text-[clamp(2.2rem,11vw,2.75rem)] font-semibold leading-[1.03] tracking-[-0.04em] sm:text-6xl lg:text-[2.9rem] xl:text-[3.9rem]">
            <span className="block">Safran, Basmati,</span> <span className="block">Doogh und Ramen</span> <span className="block">in Frohnhausen.</span>
          </h1>
          <p className="mt-5 max-w-[34rem] text-[17px] leading-relaxed text-mute sm:text-lg">
            Persische, afghanische, indische und asiatische Lebensmittel in der Frankfurter Straße 4. Online aussuchen, per WhatsApp
            vorbestellen, im Markt abholen.
          </p>
          <div className="mt-7 flex flex-wrap gap-2 sm:gap-3">
            <button type="button" onClick={() => showCatalog({})} className="btn h-[3.25rem] px-5 text-[15.5px] max-sm:flex-1 sm:px-7 sm:text-[16px] lg:max-xl:px-5 lg:max-xl:text-[15px]">
              Sortiment entdecken <ArrowIcon className="h-4 w-4 max-sm:hidden" />
            </button>
            <a href={MAPS_HREF} target="_blank" rel="noopener noreferrer" className="btn-glass h-[3.25rem] px-5 text-[15.5px] max-sm:flex-1 sm:px-6 sm:text-[16px] lg:max-xl:px-5 lg:max-xl:text-[15px]">
              <PinIcon className="h-4 w-4 max-sm:hidden" /> Route planen
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px]">
            <span className="text-mute">Direkt zu</span>
            {['Basmati', 'Doogh', 'Datteln', 'Ramen'].map((q) => (
              <button key={q} type="button" onClick={() => showCatalog({ query: q })} className="min-h-10 font-medium underline decoration-black/20 underline-offset-[5px] transition-colors hover:decoration-black">{q}</button>
            ))}
          </div>
        </div>

        <div className="relative pb-10 sm:pb-12 lg:pb-14">
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="group">
            <div className="zoom aspect-[4/3] rounded-[2rem] bg-sand sm:aspect-[16/11] lg:rounded-[2.5rem]">
              <img {...unsplash(PHOTOS.hero, 900, 620)} width="900" height="620" alt="Gewürze, Kräuter und Knoblauch auf hellem Holz" fetchPriority="high" className="h-full w-full object-cover" />
            </div>
          </motion.div>

          <motion.figure
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.12 }}
            className="absolute bottom-0 left-4 w-[8.5rem] rounded-[1.6rem] bg-white p-1.5 shadow-[0_24px_50px_-24px_rgba(0,0,0,0.45)] sm:left-8 sm:w-44 lg:-left-8 lg:w-48"
          >
            <img src="/images/laden-aussen.png" width="339" height="455" alt="Der Markt am Abend: Schaufenster und Eingang in der Frankfurter Straße 4" className="aspect-[3/4] w-full rounded-[1.25rem] object-cover" />
          </motion.figure>

          <div className="glass glass-edge absolute right-3 top-3 flex items-center gap-3 rounded-full py-3 pl-4 pr-5 sm:bottom-16 sm:right-5 sm:top-auto lg:bottom-20 lg:right-6">
            <StatusDot open={status.open} />
            <p className="text-[13.5px] leading-tight">
              <span className="block font-semibold">{status.title}</span>
              <span className="text-mute">{status.detail}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function ThemeTiles() {
  const { counts } = useProducts()
  const { showCatalog } = useShop()
  const sheen = useSheen()
  return (
    <section aria-label="Themenwelten" className="mx-auto max-w-[84rem] px-4 pt-14 sm:px-6 lg:px-8 lg:pt-20">
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {THEMES.map((t, i) => {
          const n = counts[`thema:${t.id}`]
          return (
            <motion.li
              key={t.id}
              className={i === 0 ? 'col-span-2 lg:col-span-1' : ''}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '0px 0px -40px 0px' }}
              transition={{ ...spring, delay: i * 0.05 }}
            >
              <button type="button" onPointerMove={sheen} onClick={() => showCatalog({ filter: `thema:${t.id}` })} className="sheen group relative block w-full overflow-hidden rounded-[1.75rem] text-left">
                <span className={`zoom block bg-sand ${i === 0 ? 'aspect-[16/10] lg:aspect-[3/4]' : 'aspect-[3/4]'}`}>
                  <img {...unsplash(PHOTOS[t.id], 480, 640)} width="480" height="640" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </span>
                <SheenLight />
                <span className="glass glass-thick glass-edge absolute inset-x-2 bottom-2 block rounded-[1.3rem] px-3.5 py-3 sm:px-4">
                  <span className="block hyphens-auto text-[14px] font-semibold leading-snug sm:text-[15px] lg:min-h-[2.6em]">{t.title}</span>
                  <span className="mt-1 block text-[13px] text-mute">{n ? `${n.toLocaleString('de-DE')} Artikel` : ' '}</span>
                </span>
              </button>
            </motion.li>
          )
        })}
      </ul>
    </section>
  )
}

