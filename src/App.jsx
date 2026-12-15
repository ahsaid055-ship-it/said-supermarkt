import { MotionConfig } from 'framer-motion'
import { CartProvider } from './cart.jsx'
import { ShopProvider } from './shop.jsx'
import About from './components/About.jsx'
import CartDrawer from './components/CartDrawer.jsx'
import Catalog from './components/Catalog.jsx'
import Faq from './components/Faq.jsx'
import Footer from './components/Footer.jsx'
import Header, { CategoryNav } from './components/Header.jsx'
import Hero, { ThemeTiles } from './components/Hero.jsx'
import LegalDialog from './components/LegalDialog.jsx'
import ProductDialog from './components/ProductDialog.jsx'
import Service from './components/Service.jsx'
import ToastHost from './components/Toast.jsx'
import TopBar from './components/TopBar.jsx'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <CartProvider>
        <ShopProvider>
          <a href="#sortiment" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-white">Zum Sortiment springen</a>
          <TopBar />
          <Header />
          <CategoryNav />
          <main>
            <Hero />
            <ThemeTiles />
            <Catalog />
            <About />
            <Service />
            <Faq />
          </main>
          <Footer />
          <ProductDialog />
          <CartDrawer />
          <LegalDialog />
          <ToastHost />
        </ShopProvider>
      </CartProvider>
    </MotionConfig>
  )
}
