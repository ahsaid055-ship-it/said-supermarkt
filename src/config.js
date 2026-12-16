export const PHONE_DISPLAY = '+49 178 5788505'
export const PHONE_HREF = 'tel:+491785788505'
export const EMAIL = 'saidsaidahmad821@gmail.com' // nur fürs Impressum (§ 5 DDG)
export const WA_BASE = 'https://wa.me/491785788505'
export const WA_HELLO = `${WA_BASE}?text=${encodeURIComponent('Hallo Said Supermarkt, ich habe eine Frage:')}`

export const STREET = 'Frankfurter Straße 4'
export const CITY = '45145 Essen'
export const MAPS_HREF = 'https://maps.google.com/?q=Frankfurter+Straße+4,+45145+Essen'

// Öffnungszeiten, jeden Tag gleich (Stunden, Ortszeit Essen). Auch in index.html (JSON-LD) eintragen.
export const OPEN_HOUR = 9
export const CLOSE_HOUR = 24

// Mindestbestellwert und Express-Schwelle (in Cent)
export const MIN_ORDER_CENTS = 500
export const EXPRESS_CENTS = 2500

const img = (id, w, h) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${h}&q=75`
export const unsplash = (id, w, h) => ({ src: img(id, w, h), srcSet: `${img(id, w, h)} 1x, ${img(id, Math.round(w * 1.7), Math.round(h * 1.7))} 2x` })
export const PHOTOS = {
  hero: '1596040033229-a9821ebd058d',
  frisch: '1597362925123-77861d3fbac7',
  persisch: '1506368249639-73a05d6f6488',
  halal: '1603360946369-dc9bb6258143',
  asia: '1569718212165-3a8278d5f624',
  getraenke: '1497534446932-c925b458314e',
}
