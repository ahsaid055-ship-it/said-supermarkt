import { useEffect } from 'react'
import Lenis from 'lenis'
import Background from './components/Background.jsx'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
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
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true, anchors: { offset: -80 } })
    let raf
    const loop = (t) => {
      lenis.raf(t)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
    }
  }, [])

  return (
    <CartProvider>
    <div className="noise relative min-h-screen">
      <Background />
      <Navbar />
      <main className="relative z-10">
        <Hero />
        <Highlights />
        <Sortiment />
        <Produkte />
        <Paketshop />
        <About />
        <Faq />
      </main>
      <Footer />
      <ToastHost />
      <Warenkorb />
    </div>
    </CartProvider>
  )
}
