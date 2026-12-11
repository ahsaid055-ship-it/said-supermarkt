import { useMemo } from 'react'
import { SectionHead, Stagger, StaggerItem } from './Reveal.jsx'
import { useProducts, search, startSearch } from '../products.js'
import { ChevronIcon } from './Icons.jsx'

const cats = [
  {
    title: 'Persisch & Afghanisch', wide: true,
    text: 'Authentische Zutaten für die klassische Küche des Orients – von festlichen Reisgerichten bis zum frischen Fladenbrot.',
    tags: ['Basmati-Reis', 'Safran', 'Trockenfrüchte', 'Traditionelle Gewürze', 'Fladenbrot'],
  },
  { title: 'Indisch & Pakistanisch', text: 'Aromatisch, würzig, vielfältig.', tags: ['Curry-Mischungen', 'Linsen', 'Chutneys', 'Snacks', 'Basmati & Chai'] },
  { title: 'Asiatisch & Koreanisch', text: 'Von Ramen bis Bubble Tea – Klassiker und Trendprodukte.', tags: ['Ramen', 'Saucen', 'Snacks', 'Bubble Tea / Getränke', 'Tiefkühlspezialitäten'] },
  { title: 'Frisches Obst & Gemüse', text: 'Frische Ware für Ihre Küche – von Kräutern und Gemüse bis zu Obst, passend zu den Rezepten aus aller Welt.', tags: ['Frisches Gemüse', 'Frisches Obst', 'Frische Kräuter', 'Salate'] },
  { title: 'Halal-Tiefkühlprodukte', text: 'Praktisch für zu Hause: Halal-Tiefkühlware für schnelle Gerichte.', tags: ['Adana Kebab', 'Köfte', 'Cevapcici', 'Pommes', 'Halal'] },
  { title: 'Internationale Getränke', text: 'Erfrischung aus aller Welt – traditionelle Klassiker und exotische Entdeckungen, gut gekühlt.', tags: ['Doogh', 'Ayran', 'Aloe Vera', 'Exotische Säfte', 'Kalte Getränke'] },
  { title: 'Internationale Lebensmittel', text: 'Nicht nur Asien und der Orient: Auch bekannte internationale Produkte für Ihren Alltag und besondere Rezepte aus aller Welt.', tags: ['Konserven', 'Nudeln & Reis', 'Öle & Soßen', 'Backzutaten', 'Spezialitäten'] },
  { title: 'Täglicher Bedarf & Snacks', wide: true, text: 'Alles für zwischendurch und den Alltag.', tags: ['Snacks', 'Süßigkeiten', 'Haushaltsartikel'] },
]

// What a tag searches for in the product list (only shown as a link if it finds something).
const TERMS = {
  'Basmati-Reis': 'basmati', 'Traditionelle Gewürze': 'gewürz', Fladenbrot: 'brot',
  'Curry-Mischungen': 'curry', Chutneys: 'chutney', 'Basmati & Chai': 'chai', Snacks: 'chips',
  Saucen: 'sauce', 'Bubble Tea / Getränke': 'bubble', 'Adana Kebab': 'adana',
  'Aloe Vera': 'aloe', 'Exotische Säfte': 'saft', 'Nudeln & Reis': 'nudel', Süßigkeiten: 'schoko',
  'Frisches Gemüse': null, 'Frisches Obst': null, 'Frische Kräuter': null, Salate: null, 'Kalte Getränke': null,
  Konserven: null, 'Öle & Soßen': null, Backzutaten: null, Spezialitäten: null, Haushaltsartikel: null,
  Trockenfrüchte: null, Tiefkühlspezialitäten: null, Halal: null,
}

function Tag({ label, term }) {
  if (!term) {
    return <li className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-[13px] text-paper/70">{label}</li>
  }
  return (
    <li>
      <button
        type="button"
        onClick={() => startSearch(term)}
        className="group/tag inline-flex items-center gap-1 rounded-full bg-white/[0.1] px-3.5 py-1.5 text-[13px] font-medium text-paper transition hover:bg-paper hover:text-black active:scale-95"
      >
        {label}
        <ChevronIcon className="h-3 w-3 opacity-60 transition-transform group-hover/tag:translate-x-0.5" />
      </button>
    </li>
  )
}

export default function Sortiment() {
  const { items } = useProducts()
  const termFor = useMemo(() => {
    const map = {}
    for (const c of cats) for (const t of c.tags) {
      const term = t in TERMS ? TERMS[t] : t.toLowerCase()
      map[t] = items && term && search(items, term).length > 0 ? term : null
    }
    return map
  }, [items])

  return (
    <section id="sortiment" className="px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Sortiment"
          title="Ein echter Mix Markt."
          text="Persisch, afghanisch, indisch, pakistanisch, koreanisch, asiatisch und international: Bei uns finden Sie die Zutaten für Ihre Lieblingsküche. Tippen Sie auf eine Kategorie, um direkt die Produkte zu sehen."
        />
        <Stagger className="grid gap-3 md:grid-cols-2">
          {cats.map((c) => (
            <StaggerItem key={c.title} className={c.wide ? 'md:col-span-2' : ''}>
              <article className="glass glass-hover flex h-full flex-col rounded-[1.75rem] p-7 sm:p-9">
                <h3 className={`font-semibold tracking-[-0.03em] text-paper ${c.wide ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>{c.title}</h3>
                <p className={`mt-3 leading-relaxed text-mute ${c.wide ? 'max-w-2xl text-lg' : 'text-[15px]'}`}>{c.text}</p>
                <ul className="mt-auto flex flex-wrap gap-2 pt-7">
                  {c.tags.map((t) => <Tag key={t} label={t} term={termFor[t]} />)}
                </ul>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
