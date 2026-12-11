import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { SectionHead, Stagger, StaggerItem } from './Reveal.jsx'

const values = [
  { title: 'Große Vielfalt', text: 'Ein echter Mix Markt: persische, afghanische, indische, pakistanische, koreanische, asiatische und internationale Produkte.' },
  { title: 'Persönlich & herzlich', text: 'Wir beraten gern und helfen Ihnen, genau das Richtige zu finden.' },
  { title: 'Alles an einem Ort', text: 'Lebensmittel, Getränke, Haushaltsartikel und Paketservice unter einem Dach.' },
]

const photos = [
  { src: '/images/laden-aussen.png', alt: 'Außenansicht von Said Supermarkt mit Leuchtschrift und GLS-Paketshop-Schild', caption: 'Unser Laden in der Frankfurter Straße' },
  { src: '/images/laden-regal.png', alt: 'Kassenbereich und Regale mit Snacks und Süßigkeiten im Said Supermarkt', caption: 'Snacks, Süßigkeiten & mehr direkt an der Kasse' },
]

function Photo({ p, i }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1.15, 1])
  const y = useTransform(scrollYProgress, [0, 1], [i ? 40 : 0, i ? -20 : 0])
  return (
    <motion.figure ref={ref} style={{ y }} className="glass overflow-hidden rounded-[1.75rem] p-2">
      <div className="aspect-[3/4] overflow-hidden rounded-[1.35rem]">
        <motion.img style={{ scale }} src={p.src} alt={p.alt} loading="lazy" className="h-full w-full object-cover" />
      </div>
      <figcaption className="px-3 pb-2 pt-3 text-[14px] text-mute">{p.caption}</figcaption>
    </motion.figure>
  )
}

export default function About() {
  return (
    <section id="ueber-uns" className="px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHead
          eyebrow="Über uns"
          title="Ihr Mix Markt mit Weltgeschmack."
          text="Said Supermarkt vereint Spezialitäten aus Persien, Afghanistan, Indien, Pakistan, Korea und ganz Asien mit internationalen Lebensmitteln – und ist gleichzeitig Ihr GLS & DPD Paketshop."
        />

        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2">
          {photos.map((p, i) => <Photo key={p.src} p={p} i={i} />)}
        </div>

        <Stagger className="mt-16 grid gap-10 border-t hairline pt-12 md:grid-cols-3">
          {values.map((v) => (
            <StaggerItem key={v.title}>
              <h3 className="text-xl font-semibold tracking-[-0.02em] text-paper">{v.title}</h3>
              <p className="mt-2 leading-relaxed text-mute">{v.text}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
