import { Stagger, StaggerItem } from './Reveal.jsx'

const items = [
  { icon: '🥬', title: 'Frische Lebensmittel aus aller Welt', text: 'Ein echter Mix Markt mit riesiger Auswahl' },
  { icon: '🌍', title: '7+ Länderküchen', text: 'Persisch, Afghanisch, Indisch, Pakistanisch, Koreanisch, Asiatisch & International' },
  { icon: '📦', title: 'GLS & DPD Paketshop', text: 'Pakete abgeben und abholen' },
]

export default function Highlights() {
  return (
    <section className="px-4 py-6 sm:px-6">
      <Stagger className="glass mx-auto grid max-w-6xl gap-px overflow-hidden rounded-2xl bg-white/10 md:grid-cols-3">
        {items.map((it) => (
          <StaggerItem key={it.title} className="flex items-center gap-4 bg-[#0c0c0c]/90 p-6 transition-colors hover:bg-[#141414]">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/5 text-2xl">{it.icon}</span>
            <div>
              <h3 className="font-bold text-white">{it.title}</h3>
              <p className="mt-0.5 text-sm text-white/55">{it.text}</p>
            </div>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}
