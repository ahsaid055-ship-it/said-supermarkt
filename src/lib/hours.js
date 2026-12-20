import { useEffect, useState } from 'react'
import { CLOSE_HOUR, OPEN_HOUR } from '../config.js'

const clock = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const hh = (h) => `${String(h).padStart(2, '0')}:00`
export const OPEN_TIME = hh(OPEN_HOUR)
export const CLOSE_TIME = hh(CLOSE_HOUR)
export const HOURS_RANGE = `${OPEN_TIME} – ${CLOSE_TIME} Uhr`

// Immer die Uhrzeit in Essen, egal wo das Gerät steht.
export function statusAt(date) {
  const [h, m] = clock.format(date).split(':').map(Number)
  const now = h * 60 + m
  const open = now >= OPEN_HOUR * 60 && now < CLOSE_HOUR * 60
  if (open) {
    const left = CLOSE_HOUR * 60 - now
    return { open, title: left <= 30 ? `Schließt in ${left} Min.` : 'Jetzt geöffnet', detail: `Heute bis ${hh(CLOSE_HOUR)} Uhr` }
  }
  return { open, title: 'Geschlossen', detail: `${now >= CLOSE_HOUR * 60 ? 'Morgen ab' : 'Ab'} ${hh(OPEN_HOUR)} Uhr geöffnet` }
}

export function useStatus() {
  const [status, setStatus] = useState(() => statusAt(new Date()))
  useEffect(() => {
    const tick = () => setStatus(statusAt(new Date()))
    const id = setInterval(tick, 20_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return status
}
