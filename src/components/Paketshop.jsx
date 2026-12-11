import { Reveal, Stagger, StaggerItem } from './Reveal.jsx'
import { PHONE_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'
import { CheckIcon, PhoneIcon } from './Icons.jsx'

const carriers = [
  { name: 'GLS', text: 'Pakete schnell und unkompliziert bei uns abgeben oder abholen.' },
  { name: 'DPD', text: 'Ihr DPD-Paket liegt bei uns bereit – einfach vorbeikommen.' },
]

export default function Paketshop() {
  return (
    <section id="paketshop" className="px-4 py-20 sm:px-6 md:py-28">
      <Reveal className="glass mx-auto max-w-6xl rounded-[2.25rem] p-7 sm:p-10 md:p-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="text-sm font-semibold text-mute md:text-base">Paketshop</p>
            <h2 className="mt-2 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-paper sm:text-5xl">
              Einkaufen und Pakete erledigen. In einem Stopp.
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-mute">
              Bei uns geben Sie Ihre GLS- und DPD-Pakete schnell ab und holen Ihre Sendungen bequem ab – oft direkt beim Einkauf, mit
              langen Öffnungszeiten und persönlicher Hilfe.
            </p>
            <ul className="mt-7 space-y-3.5 text-paper/90">
              {['Paketabgabe für GLS & DPD', 'Paketabholung – Ausweis bitte mitbringen', 'Schnell, unkompliziert, in Ihrer Nähe'].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper text-black"><CheckIcon className="h-3.5 w-3.5" /></span>
                  {t}
                </li>
              ))}
            </ul>
            <a href={PHONE_HREF} onClick={notifyCall} className="btn mt-9 px-6 py-3 text-[15px]"><PhoneIcon className="h-4 w-4" /> Fragen? Jetzt anrufen</a>
          </div>

          <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {carriers.map((c) => (
              <StaggerItem key={c.name}>
                <div className="glass glass-hover flex h-full flex-col rounded-[1.75rem] p-7 lg:flex-row lg:items-center lg:gap-7">
                  <p className="text-6xl font-bold tracking-[-0.05em] text-paper lg:w-36 lg:shrink-0">{c.name}</p>
                  <p className="mt-4 text-[15px] leading-relaxed text-mute lg:mt-0">{c.text}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-6 text-[13px] font-medium lg:hidden">
                    <span className="rounded-full bg-white/[0.1] px-3 py-1 text-paper/85">Abgabe</span>
                    <span className="rounded-full bg-white/[0.1] px-3 py-1 text-paper/85">Abholung</span>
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
