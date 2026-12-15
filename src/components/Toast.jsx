import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { PHONE_DISPLAY } from '../config.js'
import { PhoneIcon } from './Icons.jsx'

const EVENT = 'said:toast'

// Synchron kopieren: Beim Klick auf einen tel:-Link verliert die Seite sofort den Fokus,
// die asynchrone Clipboard-API schlägt dann fehl.
function copySync(text) {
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

// Als onClick an <a href="tel:..."> hängen. Kein preventDefault: der tel:-Link bleibt voll funktionsfähig.
export function notifyCall() {
  let copied = copySync(PHONE_DISPLAY)
  if (!copied && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(PHONE_DISPLAY).catch(() => {})
    copied = true
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { id: Date.now(), copied } }))
}

export default function ToastHost() {
  const [toast, setToast] = useState(null)
  const id = toast?.id

  useEffect(() => {
    let timer
    const show = (e) => {
      setToast(e.detail)
      clearTimeout(timer)
      timer = setTimeout(() => setToast(null), 4500)
    }
    window.addEventListener(EVENT, show)
    return () => {
      window.removeEventListener(EVENT, show)
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4" aria-live="polite" role="status">
      <AnimatePresence>
        {id && (
          <motion.div
            key={id}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-ink py-3 pl-4 pr-5 text-[14px] font-medium text-white shadow-[0_20px_40px_-16px_rgba(0,0,0,0.5)]"
          >
            <PhoneIcon className="h-4 w-4 shrink-0" />
            <span>{PHONE_DISPLAY}{toast.copied && <span className="text-white/70"> ist kopiert</span>}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
