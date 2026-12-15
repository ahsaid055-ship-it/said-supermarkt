import { CITY, CLOSE_HOUR, MAPS_HREF, OPEN_HOUR, PHONE_DISPLAY, PHONE_HREF, STREET, WA_HELLO } from '../config.js'
import { useStatus } from '../lib/hours.js'
import { ChatIcon, PhoneIcon, PinIcon } from './Icons.jsx'
import { SheenLight, useSheen } from './Sheen.jsx'
import { notifyCall } from './Toast.jsx'
import { StatusDot } from './TopBar.jsx'

const hh = (h) => `${String(h).padStart(2, '0')}:00`
const CARD = 'card sheen rounded-[2rem] p-6 sm:p-9 lg:rounded-[2.25rem]'

export default function Service() {
  const status = useStatus()
  const sheen = useSheen()
  return (
    <section id="kontakt" className="mx-auto max-w-[84rem] px-4 pt-24 sm:px-6 lg:px-8 lg:pt-36">
      <h2 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-5xl">Besuchen Sie uns</h2>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12">
        <div className={`${CARD} flex flex-col justify-between gap-10 lg:col-span-7`} onPointerMove={sheen}>
          <SheenLight />
          <div>
            <p className="flex items-center gap-2.5 text-[15px]">
              <StatusDot open={status.open} /> <span className="font-semibold">{status.title}</span> <span className="text-mute">{status.detail}</span>
            </p>
            <p className="mt-6 text-[clamp(2.6rem,8.5vw,5.6rem)] font-semibold leading-[0.95] tabular-nums tracking-[-0.055em]">
              {hh(OPEN_HOUR)}<span className="mx-[0.12em] font-light text-black/30">–</span>{hh(CLOSE_HOUR)}
            </p>
            <p className="mt-4 text-[17px] text-mute">Täglich, Montag bis Sonntag</p>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <address className="text-[17px] not-italic leading-relaxed">
              <span className="block font-semibold">{STREET}</span>
              {CITY} (Frohnhausen)
            </address>
            <a href={MAPS_HREF} target="_blank" rel="noopener noreferrer" className="btn h-[3.25rem] px-6 text-[15.5px] max-sm:w-full max-sm:px-3">
              <PinIcon className="h-[1.15rem] w-[1.15rem] max-[359px]:hidden" /> Route in Google Maps planen
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:col-span-5">
          <div id="paketshop" className={`${CARD} scroll-mt-28`} onPointerMove={sheen}>
            <SheenLight />
            <h3 className="text-[1.5rem] font-semibold tracking-[-0.03em]">GLS & DPD Paketshop</h3>
            <p className="mt-2.5 text-[16px] leading-relaxed text-mute">
              Pakete abgeben und abholen, während der gesamten Öffnungszeiten. Zum Abholen bringen Sie bitte die Benachrichtigung und einen Ausweis mit.
            </p>
            <p className="mt-6 flex gap-8 text-[2.1rem] font-bold leading-none tracking-[-0.05em] text-ink/85" aria-hidden="true"><span>GLS</span><span>DPD</span></p>
          </div>
          <div className={CARD} onPointerMove={sheen}>
            <SheenLight />
            <h3 className="text-[1.5rem] font-semibold tracking-[-0.03em]">Telefon & WhatsApp</h3>
            <a href={PHONE_HREF} onClick={notifyCall} className="mt-2 inline-block text-[1.35rem] font-medium tabular-nums tracking-[-0.02em] underline decoration-black/15 underline-offset-[6px] hover:decoration-black">{PHONE_DISPLAY}</a>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a href={PHONE_HREF} onClick={notifyCall} className="btn h-12 px-6 text-[15px]"><PhoneIcon className="h-4 w-4" /> Anrufen</a>
              <a href={WA_HELLO} target="_blank" rel="noopener noreferrer" className="btn-glass h-12 px-6 text-[15px]"><ChatIcon className="h-4 w-4" /> WhatsApp</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
