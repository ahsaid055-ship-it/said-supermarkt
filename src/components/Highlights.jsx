import { useEffect, useRef, useState } from 'react'
import { animate, useInView } from 'framer-motion'
import { Stagger, StaggerItem } from './Reveal.jsx'
import { useProducts } from '../products.js'

function CountUp({ to }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -40px 0px' })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView || !to) return
    const c = animate(0, to, { duration: 1.6, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [inView, to])
  return <span ref={ref}>{n.toLocaleString('de-DE')}</span>
}

export default function Highlights() {
  const { items } = useProducts()
  const facts = [
    { big: items ? <CountUp to={items.length} /> : '1.900+', small: 'Produkte online mit Preis' },
    { big: '9–24', small: 'Uhr geöffnet, jeden Tag' },
    { big: 'GLS & DPD', small: 'Paketshop im Laden' },
  ]
  return (
    <section className="px-5 py-10 md:py-16">
      <Stagger className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-3">
        {facts.map((f) => (
          <StaggerItem key={f.small} className="glass rounded-[1.75rem] px-7 py-8 text-center">
            <p className="text-4xl font-semibold tracking-[-0.04em] text-paper md:text-5xl">{f.big}</p>
            <p className="mt-2 text-[15px] text-mute">{f.small}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}
