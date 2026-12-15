import { useCallback } from 'react'

// onPointerMove für Elemente mit der Klasse "sheen": schreibt die Mausposition in CSS-Variablen (kein React-Render).
export function useSheen() {
  return useCallback((e) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }, [])
}

export const SheenLight = () => <span aria-hidden="true" className="sheen-light" />
