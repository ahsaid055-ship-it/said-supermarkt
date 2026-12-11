import { NAV_LINKS, PHONE_DISPLAY, PHONE_HREF, ADDRESS_LINES, HOURS, MAPS_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'

export default function Footer() {
  return (
    <footer className="relative z-10 px-4 pb-28 pt-10 sm:px-6">
      <div className="mx-auto max-w-6xl border-t hairline pt-10">
        <div className="grid gap-8 text-[14px] md:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-[17px] font-semibold tracking-[-0.02em] text-paper">Said <span className="text-mute">Supermarkt</span></p>
            <p className="mt-3 leading-relaxed text-mute">Mix Markt mit Lebensmitteln aus aller Welt und GLS & DPD Paketshop in Essen-Frohnhausen.</p>
          </div>
          <div>
            <p className="font-semibold text-paper">Navigation</p>
            <ul className="mt-3 space-y-2 text-mute">
              {NAV_LINKS.map((l) => (
                <li key={l.href}><a href={l.href} className="transition-colors hover:text-paper">{l.label}</a></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-paper">Kontakt</p>
            <a href={PHONE_HREF} onClick={notifyCall} className="mt-3 inline-block text-lg font-semibold text-paper transition-opacity hover:opacity-70">{PHONE_DISPLAY}</a>
            <p className="mt-1 text-mute">Einfach anrufen – wir beraten Sie gern.</p>
          </div>
          <div>
            <p className="font-semibold text-paper">Besuchen Sie uns</p>
            <address className="mt-3 not-italic leading-relaxed text-mute">
              {ADDRESS_LINES.map((l) => (<span key={l} className="block">{l}</span>))}
            </address>
            <p className="mt-2 text-mute">{HOURS}</p>
            <a href={MAPS_HREF} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-medium text-paper underline-offset-4 hover:underline">Route anzeigen</a>
          </div>
        </div>
        <p className="mt-10 text-xs text-mute/70">© {new Date().getFullYear()} Said Supermarkt. Alle Rechte vorbehalten.</p>
      </div>
    </footer>
  )
}
