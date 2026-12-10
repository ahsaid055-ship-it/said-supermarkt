import { SectionHead, Stagger, StaggerItem } from './Reveal.jsx'

const values = [
  { icon: '🌍', title: 'Große Vielfalt', text: 'Ein echter Mix Markt: persische, afghanische, indische, pakistanische, koreanische, asiatische und internationale Produkte.' },
  { icon: '🤝', title: 'Persönlich & herzlich', text: 'Wir beraten gern und helfen Ihnen, genau das Richtige zu finden.' },
  { icon: '⚡', title: 'Alles an einem Ort', text: 'Lebensmittel, Getränke, Haushaltsartikel und Paketservice unter einem Dach.' },
]

const photos = [
  { src: '/images/laden-aussen.png', alt: 'Außenansicht von Said Supermarkt mit roter Leuchtschrift und GLS-Paketshop-Schild', caption: 'Said Supermarkt – GLS Paketshop' },
  { src: '/images/laden-regal.png', alt: 'Kassenbereich und Regale mit Snacks und Süßigkeiten im Said Supermarkt', caption: 'Snacks, Süßigkeiten & mehr direkt an der Kasse' },
]

export default function About() {
  return (
    <section id="ueber-uns" className="px-4 py-16 sm:px-6 md:py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Über uns"
          title="Ihr Mix Markt mit Weltgeschmack"
          text="Said Supermarkt vereint Spezialitäten aus Persien, Afghanistan, Indien, Pakistan, Korea und ganz Asien mit internationalen Lebensmitteln – und ist gleichzeitig Ihr GLS & DPD Paketshop."
        />
        <Stagger className="grid gap-4 md:grid-cols-3">
          {values.map((v) => (
            <StaggerItem key={v.title}>
              <div className="glass glass-hover h-full rounded-2xl p-7">
                <span className="text-4xl">{v.icon}</span>
                <h3 className="mt-4 text-lg font-bold text-white">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{v.text}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>

        <Stagger className="mx-auto mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
          {photos.map((p) => (
            <StaggerItem key={p.src}>
              <figure className="glass glass-hover group overflow-hidden rounded-2xl">
                <div className="aspect-[3/4] overflow-hidden">
                  <img src={p.src} alt={p.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
                <figcaption className="border-t border-white/10 px-5 py-3 text-sm font-medium text-white/75">{p.caption}</figcaption>
              </figure>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
