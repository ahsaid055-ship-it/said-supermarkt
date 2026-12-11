import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import Background from './components/Background.jsx'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import ProductMarquee from './components/ProductMarquee.jsx'
import Highlights from './components/Highlights.jsx'
import Sortiment from './components/Sortiment.jsx'
import Produkte from './components/Produkte.jsx'
import Paketshop from './components/Paketshop.jsx'
import About from './components/About.jsx'
import Faq from './components/Faq.jsx'
import Footer from './components/Footer.jsx'
import ToastHost from './components/Toast.jsx'
import Warenkorb from './components/Warenkorb.jsx'
import { CartProvider } from './cart.jsx'

export default function App() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true, anchors: { offset: -80 } })
    window.__lenis = lenis
    let raf
    const loop = (t) => {
      lenis.raf(t)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
      delete window.__lenis
    }
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <CartProvider>
        <div className="relative min-h-screen">
          <Background />
          <Navbar />
          <main className="relative z-10">
            <Hero />
            <ProductMarquee />
            <Highlights />
            <Produkte />
            <Sortiment />
            <Paketshop />
            <About />
            <Faq />
          </main>
          <Footer />
          <ToastHost />
          <Warenkorb />
        </div>
      </CartProvider>
    </MotionConfig>
  )
}
