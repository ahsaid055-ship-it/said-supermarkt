// Re-download photos that are marked ok in the cache but whose file is missing
// (e.g. deleted by an earlier, stricter filter), so they can be reviewed again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const UA = 'SaidSupermarktShop/1.0 (product photos for a local shop website)'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const cache = JSON.parse(readFileSync('tools/image-cache.json', 'utf8'))
const missing = Object.keys(cache).filter((c) => cache[c].ok && !existsSync(`public/img/p/${c}.jpg`))
console.log('missing files:', missing.length)

for (let i = 0; i < missing.length; i += 40) {
  const batch = missing.slice(i, i + 40)
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/search?code=${batch.join(',')}&fields=code,image_front_small_url&page_size=100`, { headers: { 'User-Agent': UA } })
  if (!res.ok) { console.log('http', res.status, '- retry in 20 s'); await sleep(20000); i -= 40; continue }
  const data = await res.json()
  for (const p of data.products || []) {
    if (!batch.includes(String(p.code)) || !p.image_front_small_url) continue
    const img = await fetch(p.image_front_small_url, { headers: { 'User-Agent': UA } })
    if (img.ok) writeFileSync(`public/img/p/${p.code}.jpg`, Buffer.from(await img.arrayBuffer()))
  }
  console.log(`${Math.min(i + 40, missing.length)}/${missing.length}`)
  await sleep(8000)
}
console.log('still missing:', Object.keys(cache).filter((c) => cache[c].ok && !existsSync(`public/img/p/${c}.jpg`)).length)
