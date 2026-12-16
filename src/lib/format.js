// Macht aus den Kassennamen lesbare Produktnamen, z. B. "ColaZero1,5l" -> "Cola Zero 1,5 l".
// Die Originalnamen in products.json bleiben unverändert, bereinigt wird nur die Anzeige.

// Schreibweise aus der Kasse -> Einheit auf der Seite
const UNITS = {
  kg: 'kg', k: 'kg', g: 'g', gg: 'g', gr: 'g', gz: 'g',
  l: 'l', li: 'l', le: 'l', lt: 'l', liter: 'l', cl: 'cl', ml: 'ml', mle: 'ml', m: 'ml', mg: 'mg',
  st: 'Stk.', stk: 'Stk.', d: 'Dragees', cm: 'cm', mm: 'mm',
}
const UNIT_RE = /(\d+(?:,\d+)?)\s*(kg|gg|gr|gz|g|liter|li|le|lt|l|cl|mle|ml|mg|mm|cm|m|k|stk|st|d)\b\.?/gi

// Zusammengeschriebenes und eindeutige Tippfehler (Wortgrenzen, Groß-/Kleinschreibung egal)
const FIXES = [
  ['3nutmix', '3 Nut Mix'], ['caprisun', 'Capri Sun'], ['redbull', 'Red Bull'], ['icetea', 'Ice Tea'], ['eis tea', 'Eistee'],
  ['blackt(?:ea|ee)', 'Black Tea'], ['greentea', 'Green Tea'], ['doghazaltee', 'Doghazal Tee'], ['doghezal|do ghazal', 'Doghazal'],
  ['chickenwings', 'Chicken Wings'], ['chickensamosas', 'Chicken Samosas'], ['chanadal|chana dall', 'Chana Dal'],
  ['blackpepperwhole', 'Black Pepper Whole'], ['blackpepper', 'Black Pepper'], ['haldipowder', 'Haldi Powder'],
  ['hotpepperpaste', 'Hot Pepper Paste'], ['limozitrone', 'Limo Zitrone'], ['tortinamilk', 'Tortina Milk'], ['tortinastrawberry', 'Tortina Strawberry'],
  ['chupachups|chuppa chups', 'Chupa Chups'], ['energydrink', 'Energy Drink'], ['riobasaft', 'Rioba Saft'], ['darinainstant', 'Darina Instant'],
  ['faragellococtail', 'Faragello Cocktail'], ['faragelloananas', 'Faragello Ananas'], ['faragellomangue', 'Faragello Mango'], ['faragelloorange', 'Faragello Orange'],
  ['torschimakhlotdoroschtbazaiton', 'Torschi Makhlot Doroscht ba Zaiton'], ['lobiachiti', 'Lobia Chiti'], ['sabziqorma', 'Sabzi Qorma'],
  ['qormasabzi|ghormasabzi', 'Qorma Sabzi'], ['sabziaasche', 'Sabzi Aasche'], ['qemabadonjan', 'Qema Badonjan'], ['zeitonparwarda', 'Zeiton Parwarda'],
  ['bubble milk tea', 'Bubble Milk Tea'], ['burger', 'Burger'], ['cevap cici', 'Cevapcici'], ['samakmaqtq', 'Samak Maqtq'],
  ['checken|schicken', 'Chicken'], ['vegatable', 'Vegetable'], ['sause|saus|suce', 'Sauce'], ['kechap|ketschap', 'Ketchup'],
  ['kischerbsen|kircherbsen|kichererbssen', 'Kichererbsen'], ['linzen', 'Linsen'], ['dateln', 'Datteln'], ['milsch', 'Milch'], ['köte', 'Köfte'],
  ['kreuzkümel', 'Kreuzkümmel'], ['ppulver', 'Pulver'], ['mandekerne', 'Mandelkerne'], ['caschewkerne', 'Cashewkerne'], ['hänchenfüße', 'Hähnchenfüße'],
  ['miniralwasser', 'Mineralwasser'], ['durstlüscher|durstlösche', 'Durstlöscher'], ['bluberry', 'Blueberry'], ['pineappele|pinne apple', 'Pineapple'],
  ['wattermelon', 'Watermelon'], ['wassermilonre', 'Wassermelone'], ['joice', 'Juice'], ['origenal', 'Original'],
  ['weißenrießenbohnen', 'Weiße Riesenbohnen'], ['wachtebohnen|wachtel bohnen', 'Wachtelbohnen'], ['schwarzebohnen', 'Schwarze Bohnen'],
  ['schwarz augenbohnen', 'Schwarzaugenbohnen'], ['weißebohnen|weisse bohnen', 'Weiße Bohnen'], ['black eye jeans', 'Black Eye Beans'],
  ['nooodles', 'Noodles'], ['nodel', 'Nudeln'], ['nodelsuppe|noodelsuppe', 'Nudelsuppe'], ['rahmen', 'Ramen'], ['ramenmild', 'Ramen Mild'],
  ['cookis', 'Cookies'], ['kiks', 'Keks'], ['eingelges', 'Eingelegtes'], ['schnittzel|shnettzel', 'Schnitzel'], ['schokolad', 'Schokolade'],
  ['stäbschen', 'Stäbchen'], ['trockenflaumen', 'Trockenpflaumen'], ['peparoni', 'Peperoni'], ['tomatten', 'Tomaten'], ['ägepten', 'Ägypten'],
  ['früchtaufstrch', 'Fruchtaufstrich'], ['fruchtaufstriech', 'Fruchtaufstrich'], ['hühnschen', 'Hühnchen'], ['cocunut', 'Coconut'], ['cocon pudding', 'Coconut Pudding'],
  ['rasberry', 'Raspberry'], ['stawberry', 'Strawberry'], ['stronmint', 'Strongmint'], ['smirnof', 'Smirnoff'], ['heiniken|henken|heinken', 'Heineken'],
  ['krombach er', 'Krombacher'], ['a f', 'Alkoholfrei'], ['tyske', 'Tyskie'], ['popkorn', 'Popcorn'], ['donkel', 'Dunkel'], ['raps öil', 'Rapsöl'], ['ölivenoil', 'Olivenöl'],
  ['sweat corn', 'Sweet Corn'], ['seasame', 'Sesame'], ['capuccino', 'Cappuccino'], ['check peas', 'Chick Peas'],
  ['pealed', 'Peeled'], ['vorn flour pan', 'Corn Flour P.A.N.'], ['suchi', 'Sushi'], ['fabanese', 'Japanese'], ['tunfisch', 'Thunfisch'], ['mixed pickel', 'Mixed Pickle'],
  ['indien basmati', 'Indian Basmati'], ['zucker landis', 'Zucker Kandis'], ['dzucker', 'Zucker'], ['strawberry flour', 'Strawberry Flavour'], ['apple flavius', 'Apple Flavour'],
  ['cummin', 'Cumin'], ['safaran', 'Safran'], ['magi', 'Maggi'], ['namber wan', 'Number One'], ['othelo', 'Othello'], ['walnus', 'Walnut'], ['cava beans', 'Fava Beans'], ['favabeans', 'Fava Beans'], ['favabohen', 'Favabohnen'],
  ['früchtges', 'Fruchtig'], ['bonduelle', 'Bonduelle'], ['cardamon', 'Cardamom'], ['kardamon', 'Kardamom'], ['curuba', 'Curuba'], ['tull fruit', 'Full Fruit'],
  ['zucker frei', 'zuckerfrei'], ['soja mehrkorn v soy pk', 'Soja Mehrkorn V-Soy'], ['lippin wasser im glass', 'Lupinen in Wasser im Glas'],
  ['marsh mallow', 'Marshmallow'], ['entstein', 'entsteint'], ['sunreis', 'Sunrise'], ['topokki', 'Topokki'], ['speise stärke', 'Speisestärke'], ['getrockneter? spinat', 'Getrockneter Spinat'],
  ['getrockneter krauter', 'Getrocknete Kräuter'], ['trs', 'TRS'], ['hh', ''], ['grün(?= salkini)', 'Grüne'], ['ger und ges', 'geröstet und gesalzen'], ['ger und unges', 'geröstet und ungesalzen'],
  ['milch3,5 fett|milch 3,5 fett', 'Milch 3,5 % Fett'], ['tom sauce', 'Tomatensauce'], ['sojaöil', 'Sojaöl'], ['erdnussöil', 'Erdnussöl'], ['von pflanzlichen', 'von pflanzlichen'], ['roh zucker', 'Rohzucker'],
].map(([from, to]) => [new RegExp(`(?<![\\p{L}\\d])(?:${from})(?![\\p{L}])`, 'giu'), to])

const SMALL = new Set(['mit', 'und', 'in', 'im', 'ohne', 'von', 'aus', 'zum', 'zur', 'with', 'of', 'and', 'e', 'ba', 'o', 'dar', 'se'])
const KEEP_CAPS = new Set(['ASD', 'TRS', 'BBQ', 'TK', 'II', 'XL'])
const KEEP_CAMEL = /KitKat/i

function fixUnit(number, unit, name) {
  let u = UNITS[unit.toLowerCase()]
  let n = number
  const value = Number(n.replace(',', '.'))
  if (unit.toLowerCase() === 'li' || unit.toLowerCase() === 'le') { if (/^0\d\d$/.test(n)) n = `0,${n.slice(1)}` } // 075li
  if (u === 'mg' && value >= 20) u = /pfeffer|powder|pulver/i.test(name) ? 'g' : 'ml' // Kasse schreibt "mg" für ml
  if (u === 'ml' && value < 1) { n = String(Math.round(value * 1000)) }               // 0,330 ml
  if (u === 'g' && value < 1) u = 'l'                                                // 0,75 g Eistee
  if (u === 'kg' && value >= 100) u = 'g'                                            // 2200 kg Torshi
  if (u === 'l') n = n.replace(/^(\d+,\d*?[1-9])0+$/, '$1')                          // 0,330 l -> 0,33 l
  return `${n} ${u}`
}

const cache = new Map()

export function formatName(raw) {
  if (cache.has(raw)) return cache.get(raw)
  let s = String(raw).normalize('NFC').replace(/\\/g, ' ').replace(/\s+/g, ' ').trim()

  s = s
    .replace(/1&\s*1(\d{3})(?=\s*g)/g, '1&1 $1')                        // "1& 1700 g" -> "1&1 700 g"
    .replace(/(\d)'\s*(\d)/g, '$1,$2')                                  // 1'5 -> 1,5
    .replace(/(\d)\s+,\s+(\d)/g, '$1,$2')                               // 0 , 1 -> 0,1
    .replace(/(\d)\.(\d)/g, '$1,$2')                                    // 0.33 -> 0,33
    .replace(/(?<=[a-zA-Z]|^|\s)\d{11,14}$/g, '')                       // angehängte Barcodes
    .replace(/(?<=\p{L}{3})(\d+&\d)/gu, ' $1')                          // Hawij1&1
    .replace(/(\p{L}{2,})(\d+(?:,\d+)?)(?!\s*in\s*1|days)/giu, '$1 $2')       // Cola1 -> Cola 1
    .replace(/(?<=\p{L})\s*3\s*in\s*1/giu, ' 3in1')
  if (!KEEP_CAMEL.test(s)) s = s.replace(/(\p{Ll}{2})(\p{Lu})/gu, '$1 $2') // ColaZero -> Cola Zero

  s = s
    .replace(UNIT_RE, (m, n, u) => fixUnit(n, u, s) + ' ')
    .replace(/(\p{L}{2,})\.(?=\s)/gu, (m, w) => (w === 'Stk' ? m : w))  // "Sütat. Böreklik"
    .replace(/\s*([&+])\s*(?=\p{L})/gu, ' $1 ')
    .replace(/(\d)\s*\+\s*(\d)/g, '$1 + $2')
    .replace(/(\d)\s*%/g, '$1 %')
    .replace(/\s+/g, ' ')
    .trim()

  for (const [re, to] of FIXES) s = s.replace(re, to)
  s = s.replace(/(?<![\p{L}\d,])0,\d\d?$/u, '$& l')                     // "Aouta 0,24"

  const words = s.replace(/\s+/g, ' ').trim().split(' ')
  s = words
    .map((w, i) => {
      const low = w.toLowerCase()
      if (i > 0 && SMALL.has(low)) return low
      if (words[i - 1] === '&' || words[i - 1] === '+') return w[0].toUpperCase() + w.slice(1)
      if (/^\p{Lu}{2,}$/u.test(w) && !KEEP_CAPS.has(w)) return w.length <= 2 && i > 0 ? w : w[0] + low.slice(1)
      if (/^BÖ/.test(w)) return 'Bö' + w.slice(2)
      if (/^\p{Ll}/u.test(w) && i === 0) return w[0].toUpperCase() + w.slice(1).toLowerCase()
      return w.replace(/-(\p{Ll})(?=\p{L}{2})/gu, (m, c) => `-${c.toUpperCase()}`)
    })
    .join(' ')
  cache.set(raw, s)
  return s
}

const SIZE_RE = /\b(\d+(?:,\d+)?\s*(?:kg|g|l|cl|ml|mg|Stk\.))(?![\p{L}\d])/iu
export function extractSize(title) {
  return title.match(SIZE_RE)?.[1] || null
}
