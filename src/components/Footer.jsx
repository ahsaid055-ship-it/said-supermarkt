import { NAV_LINKS, PHONE_DISPLAY, PHONE_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'

export default function Footer() {
  return (
    <footer className="relative z-10 px-4 pb-8 pt-10 sm:px-6">
      <div className="glass mx-auto grid max-w-6xl gap-8 rounded-3xl p-8 md:grid-cols-3">
        <div>
          <div className="text-lg font-extrabold text-cream">Said <span className="text-gradient">Supermarkt</span></div>
          <p className="mt-3 text-sm leading-relaxed text-white/60">Ihr Mix Markt mit persischen, afghanischen, indischen, pakistanischen, koreanischen, asiatischen und internationalen Lebensmitteln sowie GLS & DPD Paketshop.</p>
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-widest text-saffron">Navigation</h4>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            {NAV_LINKS.map((l) => (
              <li key={l.href}><a href={l.href} className="transition-colors hover:text-white">{l.label}</a></li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-widest text-saffron">Kontakt</h4>
          <a href={PHONE_HREF} onClick={notifyCall} className="mt-3 inline-block text-xl font-bold text-cream transition-colors hover:text-saffron">{PHONE_DISPLAY}</a>
          <p className="mt-2 text-sm text-white/60">Einfach anrufen – wir beraten Sie gern.</p>
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-white/40">© {new Date().getFullYear()} Said Supermarkt. Alle Rechte vorbehalten.</p>
    </footer>
  )
}
