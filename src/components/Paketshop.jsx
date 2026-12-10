import { Reveal, Stagger, StaggerItem } from './Reveal.jsx'
import { PHONE_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'

const carriers = [
  { name: 'GLS', color: 'from-white/15', text: 'Pakete schnell und unkompliziert bei uns abgeben oder abholen.' },
  { name: 'DPD', color: 'from-white/10', text: 'Ihr DPD-Paket liegt bei uns bereit – einfach vorbeikommen.' },
]

export default function Paketshop() {
  return (
    <section id="paketshop" className="px-4 py-16 sm:px-6 md:py-24">
      <Reveal className="glass relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] p-6 sm:p-10 md:p-14">
        <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron">Paketshop</span>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight text-cream sm:text-4xl md:text-5xl">
              Einkaufen & Pakete erledigen – <span className="text-gradient">in einem Stopp</span>
            </h2>
            <p className="mt-4 leading-relaxed text-white/65">
              Bei uns geben Sie Ihre GLS- und DPD-Pakete schnell ab und holen Ihre Sendungen bequem ab – oft direkt beim Einkauf, mit
              langen Öffnungszeiten und persönlicher Hilfe.
            </p>
            <ul className="mt-6 space-y-3 text-white/85">
              {['Paketabgabe für GLS & DPD', 'Paketabholung – Ausweis bitte mitbringen', 'Schnell, unkompliziert, in Ihrer Nähe'].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-xs text-white">✓</span>{t}
                </li>
              ))}
            </ul>
            <a href={PHONE_HREF} onClick={notifyCall} className="btn-primary mt-8 inline-flex rounded-2xl px-7 py-3.5">Fragen? Jetzt anrufen</a>
          </div>

          <Stagger className="grid gap-4 sm:grid-cols-2">
            {carriers.map((c) => (
              <StaggerItem key={c.name}>
                <div className="glass glass-hover relative h-full overflow-hidden rounded-3xl p-6">
                  <div className={`absolute inset-0 bg-gradient-to-br ${c.color} to-transparent opacity-80`} />
                  <div className="relative">
                    <div className="text-4xl">📦</div>
                    <h3 className="mt-4 text-3xl font-extrabold tracking-wide text-cream">{c.name}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/70">{c.text}</p>
                    <div className="mt-5 flex gap-2 text-xs font-semibold">
                      <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">Abgabe</span>
                      <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">Abholung</span>
                    </div>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </Reveal>
    </section>
  )
}
