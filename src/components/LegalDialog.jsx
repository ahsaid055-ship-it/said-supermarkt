import { AnimatePresence, motion } from 'framer-motion'
import { CITY, EMAIL, PHONE_DISPLAY, PHONE_HREF, STREET } from '../config.js'
import { useDialog } from '../lib/useDialog.js'
import { useShop } from '../shop.jsx'
import { CloseIcon } from './Icons.jsx'
import Scrim from './Scrim.jsx'
import { notifyCall } from './Toast.jsx'

const H = ({ children }) => <h3 className="pt-7 text-[16px] font-semibold text-ink first:pt-0">{children}</h3>
const P = ({ children }) => <p className="mt-2">{children}</p>
const A = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-black/25 underline-offset-[3px] hover:decoration-black">{children}</a>

const Provider = () => (
  <p className="mt-2 text-ink">
    <strong className="font-semibold">Said Supermarkt</strong><br />
    Inhaber: Said Ahmad Said<br />
    {STREET}<br />
    {CITY}
  </p>
)
const Phone = () => <a href={PHONE_HREF} onClick={notifyCall} className="text-ink underline decoration-black/25 underline-offset-[3px]">{PHONE_DISPLAY}</a>
const Email = () => <a href={`mailto:${EMAIL}`} className="text-ink underline decoration-black/25 underline-offset-[3px] [overflow-wrap:anywhere]">{EMAIL}</a>

function Impressum() {
  return (
    <>
      <H>Angaben gemäß § 5 DDG</H>
      <Provider />
      <H>Kontakt</H>
      <P>
        Telefon: <Phone /><br />
        E-Mail: <Email />
      </P>
      <H>Bildnachweise</H>
      <P>
        Produktfotos: <A href="https://world.openfoodfacts.org">Open Food Facts</A> und Mitwirkende,{' '}
        <A href="https://creativecommons.org/licenses/by-sa/3.0/deed.de">CC BY-SA 3.0</A>. Bilder im Kopfbereich und auf den Themenkacheln:{' '}
        <A href="https://unsplash.com/license">Unsplash</A>. Ladenfotos: Said Supermarkt.
      </P>
    </>
  )
}

function Datenschutz() {
  return (
    <>
      <H>Kurz gesagt</H>
      <P>Diese Website setzt keine Tracking-Cookies, nutzt keine Analyse-Dienste und hat kein Kundenkonto. Daten von Ihnen erhalten wir nur, wenn Sie uns anrufen oder schreiben. Dazu kommen die technischen Daten, ohne die keine Website ausgeliefert werden kann.</P>
      <H>Verantwortlich</H>
      <Provider />
      <P>
        Telefon: <Phone /><br />
        E-Mail: <Email />
      </P>
      <H>Hosting bei Vercel</H>
      <P>
        Die Website liegt auf Servern der Vercel Inc., USA. Beim Aufruf verarbeitet Vercel in unserem Auftrag technisch nötige Daten: IP-Adresse,
        Zeitpunkt, aufgerufene Adresse, Browser und Betriebssystem. Das ist nötig, um die Seite auszuliefern und vor Angriffen zu schützen
        (Art. 6 Abs. 1 lit. f DSGVO). Vercel ist unter dem EU-US Data Privacy Framework zertifiziert. Näheres in der{' '}
        <A href="https://vercel.com/legal/privacy-policy">Datenschutzerklärung von Vercel</A>.
      </P>
      <H>Bilder von Unsplash</H>
      <P>
        Einige Fotos (Kopfbereich und Themenkacheln) lädt Ihr Browser direkt von images.unsplash.com, einem Dienst der Unsplash Inc., Kanada.
        Dabei wird Ihre IP-Adresse an Unsplash übertragen, auch auf Server außerhalb der EU. Wir nutzen den Dienst, um die Seite ansprechend und
        schnell darzustellen (Art. 6 Abs. 1 lit. f DSGVO). Näheres in der <A href="https://unsplash.com/privacy">Datenschutzerklärung von Unsplash</A>.
        Alle Produktfotos liegen auf unserem eigenen Hosting.
      </P>
      <H>Warenkorb im Browser</H>
      <P>
        Ihr Warenkorb und optional Ihr Name für Vorbestellungen werden nur auf Ihrem Gerät gespeichert (Local Storage), damit sie beim nächsten Besuch noch da sind. Sie werden nicht an uns
        übertragen. Die Speicherung ist für die von Ihnen gewünschte Funktion nötig (§ 25 Abs. 2 Nr. 2 TDDDG). Sie löschen sie, indem Sie den
        Warenkorb leeren, den Namen entfernen oder die Website-Daten im Browser entfernen.
      </P>
      <H>Kontakt per WhatsApp, Telefon oder E-Mail</H>
      <P>
        Der Kontakt ist freiwillig. Erst wenn Sie in WhatsApp auf Senden tippen, erhalten wir Ihre Telefonnummer, Ihren Profilnamen und den Inhalt der
        Nachricht. Bei einem Anruf sehen wir Ihre Nummer, sofern Sie sie übermitteln, bei einer E-Mail Ihre Adresse und den Inhalt. Wir nutzen die Angaben nur, um Ihre Anfrage oder
        Vorbestellung zu bearbeiten (Art. 6 Abs. 1 lit. b DSGVO), und löschen sie, sobald sie dafür nicht mehr gebraucht werden und keine
        gesetzliche Aufbewahrungspflicht besteht. Anbieter von WhatsApp in der EU ist die WhatsApp Ireland Limited. Es gilt deren{' '}
        <A href="https://www.whatsapp.com/legal/privacy-policy-eea">Datenschutzrichtlinie</A>. Wenn Sie das nicht möchten, rufen Sie uns an oder
        kommen Sie vorbei.
      </P>
      <H>Google Maps</H>
      <P>Wir binden keine Karte ein. Erst wenn Sie auf „Route planen“ tippen, öffnet sich Google Maps und es gelten die Datenschutzregeln von Google.</P>
      <H>Ihre Rechte</H>
      <P>
        Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit. Einer Verarbeitung auf
        Grundlage berechtigter Interessen können Sie widersprechen. Wenden Sie sich dazu einfach an uns. Außerdem können Sie sich bei der{' '}
        <A href="https://www.ldi.nrw.de">Landesbeauftragten für Datenschutz und Informationsfreiheit Nordrhein-Westfalen</A> beschweren.
      </P>
    </>
  )
}

const TABS = [['impressum', 'Impressum'], ['datenschutz', 'Datenschutz']]

export default function LegalDialog() {
  const { legal, closeLegal } = useShop()
  const ref = useDialog(!!legal, closeLegal)
  return (
    <AnimatePresence>
      {legal && (
        <div key="recht">
          <Scrim />
          <div className="fixed inset-0 z-[51] grid place-items-center p-3 sm:p-6" onClick={(e) => e.target === e.currentTarget && closeLegal()}>
            <motion.div
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label={legal === 'impressum' ? 'Impressum' : 'Datenschutzerklärung'}
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.9, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 30, transition: { duration: 0.2 } }}
              transition={{ type: 'spring', stiffness: 320, damping: 30, opacity: { duration: 0.18 } }}
              className="glass glass-thick relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[42rem] flex-col overflow-hidden rounded-[2.25rem] outline-none sm:max-h-[84dvh]"
            >
              <header className="flex items-center justify-between gap-4 p-4 pb-3 sm:px-6 sm:pt-5">
                <div className="relative flex rounded-full bg-black/[0.06] p-1">
                  {TABS.map(([id, label]) => (
                    <a
                      key={id}
                      href={`#${id}`}
                      onClick={() => ref.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0 })}
                      aria-current={legal === id ? 'page' : undefined}
                      className={`relative flex h-9 items-center rounded-full px-4 text-[14px] font-semibold transition-colors ${legal === id ? 'text-ink' : 'text-mute hover:text-ink'}`}
                    >
                      {legal === id && <motion.span layoutId="recht-tab" className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.12)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                      <span className="relative">{label}</span>
                    </a>
                  ))}
                </div>
                <button type="button" onClick={closeLegal} aria-label="Schließen" className="btn-glass h-11 w-11 shrink-0"><CloseIcon className="h-4 w-4" /></button>
              </header>
              <div data-scroll tabIndex={0} className="min-h-0 overflow-y-auto overscroll-contain px-6 pb-8 pt-3 text-[15px] leading-relaxed text-[#4a4a4f] outline-none sm:px-9 sm:pb-10">
                <h2 className="pb-6 text-[1.9rem] font-semibold leading-tight tracking-[-0.035em] text-ink">{legal === 'impressum' ? 'Impressum' : 'Datenschutzerklärung'}</h2>
                {legal === 'impressum' ? <Impressum /> : <Datenschutz />}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  )
}
