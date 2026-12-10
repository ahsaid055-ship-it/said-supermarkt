import { SectionHead, Stagger, StaggerItem } from './Reveal.jsx'
import { ORDER_HREF } from '../config.js'
import { notifyCall } from './Toast.jsx'

const cats = [
  {
    title: 'Persisch & Afghanisch', emoji: '🌾', span: 'md:col-span-3 md:row-span-2', big: true,
    text: 'Authentische Zutaten für die klassische Küche des Orients – von festlichen Reisgerichten bis zum frischen Fladenbrot.',
    tags: ['Basmati-Reis', 'Safran', 'Trockenfrüchte', 'Traditionelle Gewürze', 'Fladenbrot'],
  },
  {
    title: 'Indisch & Pakistanisch', emoji: '🍛', span: 'md:col-span-3',
    text: 'Aromatisch, würzig, vielfältig.',
    tags: ['Curry-Mischungen', 'Linsen', 'Chutneys', 'Snacks', 'Basmati & Chai'],
  },
  {
    title: 'Asiatisch & Koreanisch', emoji: '🍜', span: 'md:col-span-3',
    text: 'Von Ramen bis Bubble Tea – Klassiker und Trendprodukte.',
    tags: ['Ramen', 'Saucen', 'Snacks', 'Bubble Tea / Getränke', 'Tiefkühlspezialitäten'],
  },
  {
    title: 'Frisches Obst & Gemüse', emoji: '🥬', span: 'md:col-span-3',
    text: 'Frische Ware für Ihre Küche – von Kräutern und Gemüse bis zu Obst, passend zu den Rezepten aus aller Welt.',
    tags: ['Frisches Gemüse', 'Frisches Obst', 'Frische Kräuter', 'Salate'],
  },
  {
    title: 'Halal-Tiefkühlprodukte', emoji: '🥩', span: 'md:col-span-3', image: '/images/tiefkuehl-halal.png', imageAlt: 'Halal-Tiefkühlprodukte: Pommes, Köfte und Adana Kebab',
    text: 'Praktisch für zu Hause: Halal-Tiefkühlware für schnelle Gerichte.',
    tags: ['Adana Kebab', 'Köfte', 'Cevapcici', 'Pommes', 'Halal'],
  },
  {
    title: 'Internationale Getränke', emoji: '🥤', span: 'md:col-span-3',
    text: 'Erfrischung aus aller Welt – traditionelle Klassiker und exotische Entdeckungen, gut gekühlt.',
    tags: ['Doogh', 'Ayran', 'Aloe Vera', 'Exotische Säfte', 'Kalte Getränke'],
  },
  {
    title: 'Internationale Lebensmittel', emoji: '🌍', span: 'md:col-span-3',
    text: 'Nicht nur Asien und der Orient: Auch bekannte internationale Produkte für Ihren Alltag und besondere Rezepte aus aller Welt.',
    tags: ['Konserven', 'Nudeln & Reis', 'Öle & Soßen', 'Backzutaten', 'Spezialitäten'],
  },
  {
    title: 'Täglicher Bedarf & Snacks', emoji: '🍫', span: 'md:col-span-3',
    text: 'Alles für zwischendurch und den Alltag.',
    tags: ['Snacks', 'Süßigkeiten', 'Haushaltsartikel'],
  },
]

export default function Sortiment() {
  return (
    <section id="sortiment" className="px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Sortiment"
          title="Ein echter Mix Markt – alles unter einem Dach"
          text="Persisch, afghanisch, indisch, pakistanisch, koreanisch, asiatisch und international: Bei uns finden Sie die Zutaten für Ihre Lieblingsküche."
        />
        <Stagger className="grid gap-4 md:grid-cols-6">
          {cats.map((c) => (
            <StaggerItem key={c.title} className={c.span}>
              <article className="glass glass-hover group relative h-full overflow-hidden rounded-2xl">
                {c.image && (
                  <div className="relative h-44 overflow-hidden border-b border-white/10 sm:h-52">
                    <img src={c.image} alt={c.imageAlt} loading="lazy" className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  </div>
                )}
                <div className="relative p-6 sm:p-8">
                  {!c.image && <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl transition-all duration-700 group-hover:scale-125 group-hover:bg-white/15" />}
                  <div className="relative flex h-full flex-col">
                    <span className="text-5xl transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">{c.emoji}</span>
                    <h3 className={`mt-5 font-extrabold text-white ${c.big ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}>{c.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/60">{c.text}</p>
                    <ul className="mt-auto flex flex-wrap gap-2 pt-6">
                      {c.tags.map((t) => (
                        <li key={t} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/85 transition-colors group-hover:border-white/40">{t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
        <div className="mt-10 text-center">
          <a href={ORDER_HREF} onClick={notifyCall} className="btn-primary inline-flex rounded-xl px-8 py-4">Jetzt bestellen</a>
        </div>
      </div>
    </section>
  )
}
