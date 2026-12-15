// Ordnet die Kassenartikel Warengruppen und Themenwelten zu. Die Kasse kennt nur "Lebensmittel" und
// "Getränke", deshalb entscheidet der (bereinigte) Produktname. Reihenfolge = Priorität.
import { formatName } from './format.js'

// klein + ohne Akzente, damit "Getränk" auch "getrank" findet
export const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const DEPARTMENTS = [
  { id: 'obst-gemuese', label: 'Obst, Gemüse & Kräuter', badge: 'Obst & Gemüse' },
  { id: 'reis-getreide', label: 'Reis, Nudeln & Getreide', badge: 'Reis & Getreide' },
  { id: 'huelsenfruechte', label: 'Hülsenfrüchte', badge: 'Hülsenfrüchte' },
  { id: 'gewuerze', label: 'Gewürze & Safran', badge: 'Gewürze' },
  { id: 'eingelegtes', label: 'Eingelegtes & Oliven', badge: 'Eingelegtes' },
  { id: 'saucen-oele', label: 'Saucen, Öle & Tomatenmark', badge: 'Saucen & Öle' },
  { id: 'aufstriche', label: 'Marmelade, Honig & Sirup', badge: 'Aufstriche & Sirup' },
  { id: 'kraeuterwasser', label: 'Blüten- & Kräuterwasser', badge: 'Kräuterwasser' },
  { id: 'fertiggerichte', label: 'Fertiggerichte & Suppen', badge: 'Fertiggericht' },
  { id: 'asia', label: 'Ramen & Asia-Küche', badge: 'Asia-Küche' },
  { id: 'fleisch-fisch', label: 'Fleisch, Wurst & Fisch', badge: 'Fleisch & Fisch' },
  { id: 'milch-kaese', label: 'Käse, Joghurt & Eier', badge: 'Milch & Käse' },
  { id: 'brot-backen', label: 'Brot, Teig & Backzutaten', badge: 'Brot & Backen' },
  { id: 'tee-kaffee', label: 'Tee & Kaffee', badge: 'Tee & Kaffee' },
  { id: 'suesses', label: 'Süßes, Gebäck & Chips', badge: 'Süßes & Snacks' },
  { id: 'nuesse', label: 'Nüsse, Kerne & Trockenfrüchte', badge: 'Nüsse & Trockenobst' },
  { id: 'eis', label: 'Eis & Desserts', badge: 'Eis' },
  { id: 'getraenke', label: 'Getränke', badge: 'Getränke' },
  { id: 'haushalt', label: 'Haushalt & Pflege', badge: 'Haushalt' },
  { id: 'lebensmittel', label: 'Weitere Lebensmittel', badge: 'Lebensmittel' },
]
export const DEPARTMENT = Object.fromEntries(DEPARTMENTS.map((d) => [d.id, d]))

const RULES = [
  ['kraeuterwasser', /^(?:araq|arake|golab|rosenwasser|blumenwasser|bahare? narenj)/],
  // Einzelfälle, bei denen ein Wortteil in die falsche Gruppe führen würde
  ['suesses', /bebeto|mocha coffee|gharibeh|ajili geb|maamoul|nutella (?:&|bis)|^nuts|^nut bari|gharaghorut|caretta/],
  ['huelsenfruechte', /^durra fava|edemama|lupinen|kidney kavak/],
  ['eingelegtes', /^torshi|^torschi|^turshi|oliven mit|parwarde?|khiar schor/],
  ['saucen-oele', /hazarjazira|oliven oil$|sonnenblumenol|erdnussol|tamarind paste|durra hot chilli/],
  ['aufstriche', /moraba|morabba|morava|marmelade|fruchtaufstrich|honig|^hanim|^asaale|nutella|erdnussbutter|syrup|sirup|^shire |^sira |feigen 430|dura feigen/],
  ['obst-gemuese', /sabzi naana/],
  ['brot-backen', /nane lawash/],
  ['milch-kaese', /steinhauer/], // gezuckerte Kondensmilch
  ['tee-kaffee', /^hamwi/],
  ['nuesse', /nut mix/],
  ['fertiggerichte', /ashe shla/],
  ['gewuerze', /biryani(?! rice)|maggi chicken|par gul/],
  ['fleisch-fisch', /kofte yogurt|golden pomfret/],
  ['haushalt', /shampoo|saboon|butan|^gaz$|hookah|^henna|switflasche|^aspand/],
  ['eis', /magnum|calippo|flutsch|bastani|mochi ice|mochis glace|melona|kulfi|ice cream|ice bar|shiryakh|stieleis|eissandwich|faloo?da|faloodeh|wassereis|monte ice/],
  ['suesses', /kratzdrink|cake|kek\b|pop kik|eti (?!.*(chili|crax))|sut burger|fruit burger|super fruit bite/],
  ['eingelegtes', /mischgemuse|weißkohl|eingelegte?s? (?!.*(tunfisch))/],
  ['getraenke', /mango drink|s(?:c)?harbat|^smoothies|^cool cola|trinketto|instant drink|^darina/],
  ['milch-kaese', /labn[ae]|penir|peynir|paneer|\bpaner\b|panir|puck|kiri\b|kase\b|schafskase|ziegenkase|kaymak|yogurt 1|yogurt$(?<!katjes yoghurt)|hellim|cheese$|cecil|khadra|msanara|mshalale|boreklik beyaz|boreklik kombi|beyaz boreklik|teksut|kashk (?!ba)|kaschk|eier \d|kondenmilch|nido|sahne creme|\bh-milch|^milch |ghee|butterfett|tokhme? morgh|khama|sutat/],
  ['fertiggerichte', /khoresh?[ct]?h?t?e?\b|khoresch|khorsht|kansarwe? (?!khiar|robe|sabzi|lob|bademj)|kansarwe khor|ash reshta|aash? reshte|asch reshte|ashe? shl?[ao]le?|halim|ghe?ymeh|qh?ema|qima|qimah|fesenjon|fasenjan|me?i?rza ?qas|mirsaq|abgoo|lobia palaw|lobia chiti dar|qaboli|kofte tabrezi|kofta tabrezi|kofte tabrezii|joja kabab|baba ghan|kashk badem|kachke baden|badenjan 1&1|babemjon|bademjan$|qelya|ghalieh|qelyaye|dolma|linsen suppe|nudelsuppe|zafaran reis|mutton biryani|qormeh? sabzi|qorma sabzi hilda|qorma sabzi hani|kamchin (?!gebr|peaze)|gebratene auberg|gefullte auberg|badenjane kababi|foul |reis gekocht|baqla qatoq|koserv adassi|sarachpaz 250/],
  ['asia', /ramen|ramyun|indomi|yum yum|^mama|neoguri|^shin|noodle|udon|shirataki|topokki|gyoza|mochi|kimchi|sushi|soy |sojasauce|sriracha|oyster|seetang|rice paper|rice vermicelli|reisnudeln|konjac|jelly|gelee stab|daifuku|dalgona|corndog|rice cake|mock duck|reiscracker|sambal|teriyaki|curry japanese|sesam balls|wasabi|reis essig|coconut milk|kokosmilch|fruhlingsrolle|coconut young|lychee|boba|tteok|turtle chips|bento|strong chicken|teigblatter|golden pomfret|fufu|happy swing/],
  ['reis-getreide', /bulgur|burgul|reis\b|berenj (?!i)|basmati|rice\b|pirinc|^biryani rice|couscous|cous cous|reshte|reshta|rechte|spaghetti|makarn|nudeln|freekeh|green wheat|gandome? post|parake? gand|jawe? parak|jo parak|haferflocken|maiskorn|asurilik|weizen(?!mehl)|teigfaden|vermicelli/],
  ['fleisch-fisch', /adana|kebab|kebap|kabab|kababe|sucuk|salam\b|sosis|kofte\b|kofte |chicken (?!.*(flavo|curry))|hahnchen|huhner|wings|nugget|lamm|lahm|\brind|doner|pasterma|schnitzel|tenders|hot dog|sardin|thunfisch|tone mahi|garnele|shrimp|ebifrei|bonito|pangas|fisch|^zwan|wurst|cevapcici|wachteln|tavuk|burger|pasteta|alraii|al raii|samak|samaq|steak|chtour lun/],
  ['tee-kaffee', /\btee\b|\btea\b|\bchaye?\b|\bchaie\b|\bcay[i]?\b|coffee|cafe|cafi|kaffee|koffie|nescafe|cappuccino|doghazal|^mate$|teba[gk]|capuc|pipore|sahlab/],
  ['nuesse', /ajil|badam\b(?! zamini kar)|peste shor|pistazien 85|pistachio 128|mandel[kn]|mandeln gerostet|scheiben mandel|^almond$|cashew|caschew|haselnusskerne|walnuss|erdnuss(?!butter|ol)|erdnusse|kerne\b|tokhme?h? (?:af|ja|kado|kh|na)|tokhm |tockmeh|magh se|elite mix|deluxe mix|power mix|bombay mix|nakhodchi (?:beryan|shor)|fibay|khorma|khorme|datteln|dates|rutab|ratab|trockenpflaumen|aalo ?bokhara|alu bukhara|aalo bukhara|aalobalo khosch?k|aalobalo tawfiq|alobalo|albalo khoshk|aalocha|aloche?h?|alocha|onab|anab|zardalo|aprikosen|zoghal|incir ceviz|dried mixed|zereschk|zereshk(?! yakhi)|zreshk(?! yakhi)|lawas[ch]|lawasch|lwashak|lawash(?:ak)|torschake|feigen$|khalale|tamara|par gul|^nut|datteln|hello cashew|mixed fruit|zeresch|goje? khosh/],
  ['suesses', /schoko|chocolate|choco|milka|snickers|twix|mars|duplo|kinder|kitkat|lion|balisto|knoppers|bueno|hanuta|nuts|mentos|haribo|bebeto|katjes|fritt|hubba|center shock|airwaves|^extra |falim|marshmallow|pinko mallow|funny bears|gommi|toffee|candy|kandis|nabat|gaz |noghl|noqle|pashmak|sohan|halawa|halwa|shirini|sherini|baghlawa|baslogh|shakar|gebak|geback|cookie|biscuit|biskuit|beskwet|keks|petit b|oreo|prinzen|leibniz|croissant|wafer|gofret|kofret|biscolatta|biskrem|eti |tutk|crax|gong|chips|chitoz|ceet|lays|takis|pringles|tuc|cracker|nacho|pufuletis|popcorn|pop mais|bugles|maamoul|ma amoul|gharibeh|kolocha|klocha|nane berinji|qandi|saqa|tortina|capino|dolce mio|riesenhappen|knabber|mikado|othello|7days|karuzo|brown(?:i|ie)|nadi (?:luxury|sahne)|pasta nut|bourbon|milk bikis|spur cherry|pastry|chupa|dubaco|qara|sonati nargeli|khanagi|perfetta|bonimo|frit sticks|mocha|bastogne|patata|tietop|alpenmilch|karamel|par wan|tasko|rosso bianco|give me|almond bar|cin 96|rangarang|carina|parma|al helwin|keranchi|jelibon|kak |tasty treat|pop kek|stoffe|sponge|tiramisu|puf 18|snack/],
  ['gewuerze', /masala|curry powder|madras curry powder|haldi|turmeric|kurkuma|pepper (?:powder|whole|100)|black pepper|pfeffer|paprika (?:100|pulver)|paprika pulver|chil+[iy] (?:powder|pulver|extra)|chili pulver|crushed chil|cardamom|kardamom|hele? sab|cloves 50|kreuz|cumin|zira|darchin|dalchine|chob darch|safran(?! kandis)|zafran|zafaran|sumac|sumak|zaatar|zaarar|saater|golpar|advi?e|adwia|star anis|kalonjee|sesam(?:e)?(?: seeds|$)|gental sesam|salz(?!gurk|wasser)|jodsalz|aweshan|aaweschan|maggi gewurz|vegeta |knoblauchpulver|garlic powder|ginger powder|koriander|gashniz|podare felfel|red pepper powder|food colour|zitronensaure|limo (?:aomani|omani)|omani|\blume\b|limo esleis|shanbalela|nana nik|shawid|basilikum|dill|krauter|goleg|gole (?:g|m)|ghonche|rosenblut|barge? mo |malve|hibis|khakshir|khackshir|khockshir|kunder|senf$|hamwi tab|felefel|garlic minced|ingwer|feferoni|karam gurme|ma cumin|jwani|tokhm|par gul|joshe/],
  ['eingelegtes', /khiar?r?s|khiars|khiarsch|torshi|torschi|turshi|turschi|tursu|gurke|kornison|cucumber|oliven(?! ?ol|trester)|olives|zeytin|zaiton|zeitun|zeiton|ziton|olive |pickle|pickled|jalapeno$|jalapeno biber|peperoni|chilischoten|chilischotten|makdous|mokhalel|weinblatter|barge|parwarda|shor makhl|schor e|ghora (?:gh|shor)|bandari|mosir|mosiir|felfel jal|setalkal|set alkel|salad masch|salad mashhadi|knoblauchzehen|sefasi|steckrub|wild cuc|litte|liteh|melis|kafis|grune oliven|biber turs|dowlat salz/],
  ['saucen-oele', /sauce|\bsos\b|\bsose\b|ketchup|mayo|dressing|tabasco|tahin|\barde\b|arda shir|senf|sirke|serke|essig|abghor|aabghor|aab ghor|ghoreh$|ablimo|aab ?e? limo|aabe limo|ab narenj|granat ?apfel|granatapfe|rob |robe? |tomaten ?mark|tomatenpasta|tomate 830|tomato|biber|pepper paste|peppa|oncu|oil\b|\bol\b|olol|olivenol|rapsol|sonnenblumenol|erdnussol|tresterol|pflanzlichen|syrup|sirup|shire |sira |honig|hanim \d|marmelade|fruchtaufstrich|moraba|morabba|morava|erdnussbutter|nutella|chutney|curry paste|korma|vindaloo|tamarind|maggi ar|puree|hummus|humus|ganella|paste|mangopu|zucker kulor|gala |fruit spread|golab|golabe|blumenwasser|rosenwasser|bahare? nar|araq|arake|foladah|marmela|khorma 320|mark\b/],
  ['huelsenfruechte', /bohnen|bohn|beans?|linsen|lentil|mercimek|adas|addas|addase|lob[iy]a|kichererbsen|chick ?peas|chickpeas|nohut|nakho|chana|\bdal\b|\bdall\b|mash\b|masch|lape|lapa|lope|baqla|bajela|barbunya|fasul|erbsen|soja|soya|toor|mung|split|foul|rosecoco/],
  ['brot-backen', /brot|barbari|sangak|lawash|naan|yufka|durum|chapatti|paratha|parathe|papadum|pappadum|burak|teigtasch|mehl|flour|\bard\b|aarde|atta|starke|neshaste|neshayeste|nshaeste|ferni|sokhari|crumbs|baking|zucker|qand|kokos|maisgrieß|samano|samanaw|soda|hefe|pudding|gram flour|nane |soya?e|darina|tortilla|samosa|falafel/],
  ['obst-gemuese', /sabzi|molokhia|bam[iy]|bamja|ocra|spinat|knoblauch|garlic|gemuse|mais\b|corn\b|champignon|tomaten?|aubergine|badenjan|bademjan|badenjane|mango|erdbeer|himbeer|makros|alphonso|goldmais|peaze|pealed|peeled|sorkhsch?od|sorkh sch?od|ghoreh|zereshk yakhi|zreshk yakhi|jalapeno|chilli 310|green chilli|bittermelone|gojeh|narenj|sir[e]? |coconut|patates|kartoffel|yakhi|kizilay|hawij/],
]

// Themenwelten von der Startseite
const PERSIAN =
  /khanu?o?m|khanoma|da?ow?lat|dawlat|1&1|yak o yak|\bhani\b|kamchin|kansarw|khiar|torsc?hi|sabzi|khores|lawash(?!$)|lawas|moraba|morabba|morava|nabat|noghl|noqle|\bgaz\b|sohan|pashmak|\baash?\b|\bash\b|\basch\b|reshte|resht|rechte|dogh|dough|doch |aabali|abali|shar?bat|scharbat|araq|arake|golab|safran|safaran|zafran|zafaran|zere?s|zreshk|khorma|lob[iy]a|\bmash\b|masch|kashk|kaschk|bastani|shirini|sherini|\bnik\b|sobhan|hilda|kadbano|ahmad|basmati|ajil|tokhm|tockm|qand|golpar|gole|\bnadi\b|delgato|tabrez|gulha|golha|saqa|\bard\b|aarde|\bnaz\b|barbari|sangak|yazd|lavash|nane|aalo|alob|albalo|aloch|abgh|aabgh|ablimo|limo (?:om|aom)|khak|khack|khock|ghor|badenjan|bademj|badenj|qorma|qormeh|qima|qema|fesenj|fasenj|halim|anar|robe?\b|serke|shire|zira|darchin|chob|badam|peste|lap[ae]\b|lope|adas|addas|adwia|aweshan|aawesch|mosi|parward|zaiton|mehram|momtaz|chitoz|ceeto|istak|sunich|chaye|jwani|samano|samanaw|kolocha|klocha|khorasan|irani|shanbalela|shawid|soya|par gul|\bkak\b|baghlaw|faloo|shiryakh|qaraq|gharagh|pudre|podare|nesha|koko|qelya|panir|pagah|sedr|kasni|shahtara|darband|choopan|doghazal|khorsht|tone mahi|qatoq|felfel|keranchi|oqab|magh se|zoghal/

const INDIAN = /masala|curry|shani|swad|\btrs\b|pickle|chutney|biryani|papad|pappad|samosa|paratha|parathe|chapatti|atta|dal\b|haldi|ghee|gram flour|chana|shezan|kulfi|bombay|tandori|korma|cardamom|garam|cloves|turmeric|chil+i|pepper|star anis|cumin|kreuz|kurkuma|kalonjee|ginger|ingwer|garlic powder|paneer|maaza|milk bikis/

const BEER = /\bbier\b|(?<!ginger )\bbeer\b|pils|\bbecks?\b|krombacher(?! (?:alkoholfrei|0,0))|stauder|veltins|warsteiner|heineken|corona|desperados|^jelen|mixery|paderborner|salitos|tsingtao|tyskie/
const SPIRITS = /vodka|wodka|bacardi|jack daniels|jim beam|captain morgan|jagermeister|smirnoff|weinbrand|gorbatschow|absolut|buchter|three sixty/

// Artikel, die in der Kasse unter "Getränke" liegen, aber keine sind
const DRINK_RULES = [
  ['haushalt', /shampoo|saboon|butan|^gaz$|hookah|switflasche/],
  ['kraeuterwasser', /^araq/],
  ['eis', /wassereis/],
  ['eingelegtes', /mischgemuse|weißkohl/],
]

function departmentOf(f, isDrink) {
  if (isDrink) {
    const hit = DRINK_RULES.find(([, re]) => re.test(f))
    if (hit) return hit[0]
    if (/milch /.test(f)) return 'milch-kaese'
    return 'getraenke'
  }
  return RULES.find(([, re]) => re.test(f))?.[0] || 'lebensmittel'
}

export const THEMES = [
  {
    id: 'frisch', dept: 'obst-gemuese', title: 'Frisches Obst & Gemüse', short: 'Obst & Gemüse',
    note: 'Frisches Obst, Gemüse und Kräuter finden Sie direkt im Markt. Hier können Sie Tiefgekühltes, Getrocknetes und Konserven vorbestellen.',
    test: (p) => p.dept === 'obst-gemuese' || (p.dept === 'nuesse' && /datteln|dates|khorma|aprikosen|pflaumen|mixed fruit|zardalo/.test(p.f)) || (p.dept === 'gewuerze' && /koriander$|ingwer|dill|basilikum|krauter/.test(p.f)),
  },
  {
    id: 'persisch', title: 'Persische & Afghanische Spezialitäten', short: 'Persisch & Afghanisch',
    test: (p) => PERSIAN.test(p.f) && !['fleisch-fisch', 'asia'].includes(p.dept),
  },
  {
    id: 'halal', title: 'Halal Tiefkühl- & Grill-Highlights', short: 'Halal, Grill & Tiefkühl',
    note: 'Sie möchten zu einem Artikel die Halal-Angabe wissen? Wir schauen für Sie gern auf die Packung.',
    test: (p) => p.dept === 'fleisch-fisch' || /samosa|fruhlingsrolle|gyoza|falafel 1000|teigtaschen|burak|corndog/.test(p.f),
  },
  {
    id: 'asia', title: 'Asiatische Ramen, Gewürze & Streetfood', short: 'Ramen, Asia & Gewürze',
    test: (p) => p.dept === 'asia' || (p.c !== 'Getränke' && INDIAN.test(p.f) && !/durra|oncu|maggi/.test(p.f) && !['suesses', 'fleisch-fisch', 'nuesse', 'aufstriche'].includes(p.dept)) || /bubble milk|matcha|macha|milkis|maaza/.test(p.f),
  },
  {
    id: 'getraenke', title: 'Internationale Getränke & Doogh-Bar', short: 'Getränke & Doogh',
    test: (p) => p.dept === 'getraenke',
  },
]
export const THEME = Object.fromEntries(THEMES.map((t) => [t.id, t]))

export function enrich(raw) {
  const title = formatName(raw.n)
  const f = fold(title)
  const isDrink = raw.c === 'Getränke'
  const p = { ...raw, title, f: `${f} ${fold(raw.n)}`, dept: departmentOf(f, isDrink) }
  const name = { ...p, f }
  p.themes = THEMES.filter((t) => t.test(name)).map((t) => t.id)
  if (isDrink && SPIRITS.test(f)) p.age = 18
  else if (isDrink && BEER.test(f)) p.age = 16
  return p
}
