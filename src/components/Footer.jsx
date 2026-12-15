import { CITY, MAPS_HREF, PHONE_DISPLAY, PHONE_HREF, STREET } from '../config.js'
import { HOURS_RANGE } from '../lib/hours.js'
import { THEMES } from '../lib/catalog.js'
import { useShop } from '../shop.jsx'
import { notifyCall } from './Toast.jsx'

const link = 'inline-flex min-h-9 items-center text-left text-mute transition-colors hover:text-ink'

export default function Footer() {
  const { showCatalog } = useShop()
  return (
    <footer className="mt-24 border-t border-line bg-card lg:mt-36">
      <div className="mx-auto max-w-[84rem] px-4 pb-10 pt-12 text-[14.5px] sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="text-[16px] font-bold tracking-[0.02em]">SAID SUPERMARKT</p>
            <p className="mt-1 text-mute">Essen-Frohnhausen</p>
          </div>
          <div>
            <h2 className="font-semibold">Sortiment</h2>
            <ul className="mt-2">
              {THEMES.map((t) => <li key={t.id}><button type="button" onClick={() => showCatalog({ filter: `thema:${t.id}` })} className={link}>{t.short}</button></li>)}
            </ul>
          </div>
          <div>
            <h2 className="font-semibold">Markt</h2>
            <ul className="mt-2">
              <li><a href="#markt" className={link}>Unser Markt</a></li>
              <li><a href="#paketshop" className={link}>GLS & DPD Paketshop</a></li>
              <li><a href={MAPS_HREF} target="_blank" rel="noopener noreferrer" className={link}>Route planen</a></li>
            </ul>
          </div>
          <div>
            <h2 className="font-semibold">Kontakt</h2>
            <address className="mt-3.5 not-italic leading-relaxed text-mute">{STREET}<br />{CITY}</address>
            <a href={PHONE_HREF} onClick={notifyCall} className={`${link} tabular-nums`}>{PHONE_DISPLAY}</a>
            <p className="text-mute">Täglich {HOURS_RANGE}</p>
          </div>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line pt-5 text-[13.5px]">
          <p className="text-mute">© {new Date().getFullYear()} Said Supermarkt</p>
          <ul className="flex gap-6">
            <li><a href="#impressum" className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">Impressum</a></li>
            <li><a href="#datenschutz" className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">Datenschutz</a></li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
