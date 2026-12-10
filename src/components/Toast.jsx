import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { PHONE_DISPLAY } from '../config.js'

const EVENT = 'said:toast'

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback für Browser ohne Clipboard-API / unsicheren Kontext
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

// Als onClick an <a href="tel:..."> hängen. Kein preventDefault: der tel:-Link bleibt voll funktionsfähig.
export function notifyCall() {
  copyText(PHONE_DISPLAY).then((ok) => {
    if (ok) window.dispatchEvent(new CustomEvent(EVENT, { detail: Date.now() }))
  })
}

export default function ToastHost() {
  const [id, setId] = useState(null)

  useEffect(() => {
    let timer
    const show = (e) => {
      setId(e.detail)
      clearTimeout(timer)
      timer = setTimeout(() => setId(null), 4500)
    }
    window.addEventListener(EVENT, show)
    return () => {
      window.removeEventListener(EVENT, show)
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex justify-center px-4" aria-live="polite" role="status">
      <AnimatePresence>
        {id && (
          <motion.div
            key={id}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="glass pointer-events-auto max-w-md rounded-2xl bg-black/70 px-5 py-3.5 text-sm font-medium text-white"
          >
            <span className="mr-2 text-white/80">✓</span>
            Nummer kopiert: {PHONE_DISPLAY} – Jetzt anrufen oder per WhatsApp bestellen
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
