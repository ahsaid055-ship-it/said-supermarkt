import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEPARTMENT, THEME } from './lib/catalog.js'

const ShopContext = createContext(null)

export const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

function readCatalogParams() {
  const sp = new URLSearchParams(window.location.search)
  const rawFilter = sp.get('kat') || 'alle'
  const validFilter = rawFilter === 'alle' || DEPARTMENT[rawFilter] || (rawFilter.startsWith('thema:') && THEME[rawFilter.slice(6)])
  return { filter: validFilter ? rawFilter : 'alle', query: sp.get('q') || '' }
}

// Was Header, Themenkacheln, Katalog und Modals gemeinsam brauchen: aktiver Filter, Suche, offenes Produkt, Rechtstexte.
export function ShopProvider({ children }) {
  const [filter, setFilter] = useState(() => readCatalogParams().filter)
  const [query, setQuery] = useState(() => readCatalogParams().query)
  const [product, setProduct] = useState(null) // { item, rect }
  const [legal, setLegal] = useState(null) // 'impressum' | 'datenschutz'

  const showCatalog = useCallback((next) => {
    const nextFilter = next.filter || 'alle'
    const nextQuery = next.query || ''
    setFilter(nextFilter)
    setQuery(nextQuery)
    const sp = new URLSearchParams(window.location.search)
    if (nextFilter !== 'alle') sp.set('kat', nextFilter)
    else sp.delete('kat')
    if (nextQuery) sp.set('q', nextQuery)
    else sp.delete('q')
    const qs = sp.toString()
    const url = window.location.pathname + (qs ? `?${qs}` : '')
    if (url !== window.location.pathname + window.location.search) {
      window.history.pushState(null, '', url)
    }
    requestAnimationFrame(() => scrollToId('sortiment'))
  }, [])

  useEffect(() => {
    const onPop = () => {
      const { filter: f, query: q } = readCatalogParams()
      setFilter(f)
      setQuery(q)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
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
