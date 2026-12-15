import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const ShopContext = createContext(null)

export const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

// Was Header, Themenkacheln, Katalog und Modals gemeinsam brauchen: aktiver Filter, Suche, offenes Produkt, Rechtstexte.
export function ShopProvider({ children }) {
  const [filter, setFilter] = useState('alle')
  const [query, setQuery] = useState('')
  const [product, setProduct] = useState(null) // { item, rect }
  const [legal, setLegal] = useState(null) // 'impressum' | 'datenschutz'

  const showCatalog = useCallback((next) => {
    setFilter(next.filter || 'alle')
    setQuery(next.query || '')
    requestAnimationFrame(() => scrollToId('sortiment'))
  }, [])

  // Impressum und Datenschutz sind auch direkt verlinkbar: /#impressum, /#datenschutz
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1)
      setLegal(id === 'impressum' || id === 'datenschutz' ? id : null)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const closeLegal = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setLegal(null)
  }, [])

  const openProduct = useCallback((item, rect) => setProduct({ item, rect }), [])
  const closeProduct = useCallback(() => setProduct(null), [])

  const value = useMemo(
    () => ({ filter, setFilter, query, setQuery, showCatalog, product, openProduct, closeProduct, legal, closeLegal }),
    [filter, query, showCatalog, product, openProduct, closeProduct, legal, closeLegal],
  )
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

export const useShop = () => useContext(ShopContext)
