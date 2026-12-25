import type { Group } from './nutrition.ts'
import type { Icon, Item, Product } from './types.ts'

const files = import.meta.glob<string>('../assets/food/*.webp', { eager: true, query: '?url', import: 'default' })
const urls = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]))
export const picture = (name: string): string => urls[name] ?? urls.plate

/** Welches Bild zu welchem Wort passt. Die erste passende Zeile gewinnt, Gerichte stehen vor Zutaten. */
const ROLL = '(?:brötchen|broetchen|semmel(?!kn|br|m)|weck(?:en|le)?\\b|krusti)'
/** „Mohnbrötchen“ und „Brötchen mit Mohn“ */
const roll = (what: string) => new RegExp(`(?:${what})[^ ]*[- ]?${ROLL}|${ROLL}.* (?:${what})`)
const WORDS: [RegExp, string][] = [
  // Ketten nennen ihre Gerichte selten beim Namen
  [/whopper|breakfast king/, 'burger'], [/big king|big tasty|bacon king|king’s (steakhouse|cheesy)|x-tra long|triple cheese/, 'doppelburger'], [/(crispy|long) chicken$|nugget burger|zinger|tower burger/, 'chickenburger'], [/wings$/, 'chicken'], [/mcmuffin|toasty/, 'sandwich'],
  [/chicken tenders|^tenders/, 'tenders'], [/(chicken|cheese|beef) tortilla|^twister|(?<=.) wrap$/, 'wraprolle'], [/mcflurry|mcsundae|king (fusion|sundae)/, 'softeis'], [/king shake/, 'milchshake'], [/brownie|blondie/, 'cake'],
  [/(tuna|thunfisch).* sub$/, 'subthunfisch'], [/(vegan|veggie|plant).* sub$/, 'subveggie'], [/(b\.m\.t\.|salami|schinken) sub$/, 'subwurst'], [/(beef|bbq|rib|steak).* sub$/, 'subrind'], [/(?<=.) sub$/, 'subhuhn'], [/(teriyaki|fajita|rotisserie|tandoori|tuna|b\.m\.t\.|rib|nacho chicken|philly|gouda chicken|delite|spicy vegan)[^(]* salat$|^(salami|schinken|king) salat$/, 'salad'], [/(chicken|cheddar) bites|filet bites/, 'nuggets'], [/mac & cheese/, 'spaghetti'], [/fries\b/, 'fries'],
  [/(chocolate|rainbow|macadamia|raspberry)[^(]* cookie/, 'cookie'], [/apfeltüte/, 'apple'], [/^(sweet & sour|curry|sour cream|xxl chili cheese) dip/, 'jar'], [/^pommes-sauce/, 'mayo'],
  [/lahmacun/, 'lahmacun'], [/(back)?fisch-?(brötchen|semmel|burger)|matjes-?(brötchen|semmel)|bismarckbrötchen|filet-o-fish|fish ?burger/, 'fischbroetchen'], [/(döner|kebab|kebap)-?fleisch|drehspieß/, 'doenerfleisch'], [/gyros(?!.*(pita|brot|tasche))/, 'gyros'], [/falafel(?!.*(tasche|brot|döner|dürüm|wrap|sandwich))/, 'falafel'],
  [/burger-?(brötchen|bun)|burger buns|brioche burger|^brioche$/, 'burgerbun'], [/fladenbrot/, 'fladenbrot'], [/dürüm-fladen/, 'wrap'], [/pizzateig/, 'pizzateig'], [/sub-brot|^sub$/, 'subbrot'],
  [/bitburger|krombacher|veltins|warsteiner|radeberger|jever|heineken|flensburger|\bpils/, 'pils'], [/radler|alsterwasser/, 'radler'], [/^(alkoholfreies |hefe)?weizen$|(weizen|weiß)bier|hefeweizen/, 'weizen'], [/kölsch/, 'koelsch'], [/altbier|(schwarz|dunkel)bier|guinness|stout/, 'dunkles'], [/malzbier|malztrunk|vitamalz|karamalz/, 'malzbier'], [/^helles|helles bier|lagerbier|augustiner/, 'helles'],
  [/glühwein|punsch(?!.*(torte|krapfen))/, 'gluehwein'], [/wein-?schorle/, 'weinschorle'], [/weißwein|riesling|chardonnay|grauburgunder/, 'weisswein'], [/^ros[eé]$|rosé|rosewein/, 'rose'], [/sekt\b|prosecco|champagner|schaumwein/, 'sektglas'], [/\bhugo\b|aperol|\bspritz\b/, 'hugo'], [/mojito/, 'mojito'], [/caipi/, 'caipirinha'], [/gin ?tonic|tonic ?water|bitter lemon/, 'gintonic'], [/cuba libre/, 'cola'], [/pi[nñ]a colada/, 'milchshake'], [/tequila sunrise/, 'saftglas'],
  [/eiskaffee|iced? coffee|frappu/, 'eiskaffee'], [/espresso(?!.*(macchiato|bohnen))/, 'espresso'], [/cappuccino|flat white/, 'cappuccino'], [/latte macchiato|caff?[eéè] latte|macchiato|milchkaffee|^latte\b/, 'latte'], [/^kakao( |$)|heiße schokolade|trinkschokolade/, 'kakao'], [/schwarz(er |-)?tee|earl grey/, 'schwarztee'], [/grün(er |-)?tee|matcha/, 'gruentee'], [/(kräuter|früchte|pfefferminz|kamillen|fenchel|rooibos|hagebutten)-?tee/, 'kraeutertee'], [/bubble ?tea/, 'bubbletea'], [/softeis|mcflurry|mcsundae/, 'softeis'],
  [/eistee|ice ?tea/, 'eistee'], [/\bspezi\b|mezzo ?mix|schwip|cola-?mix/, 'colamix'], [/fanta\b|orangenlimo|mirinda/, 'orangenlimo'], [/sprite|zitronenlimo|\b7 ?up\b|ginger ale/, 'zitronenlimo'], [/(coca-|^|\b(vita|pepsi|afri|sinalco) ?)cola\b(?!.*(kracher|flasche|gummi))|^cola\b|\bpepsi\b|fritz-kola/, 'cola'], [/\bmate\b/, 'mate'],
  [/monster.*(mango|loco)|booster/, 'doseblau'], [/monster.*punch/, 'dosepink'], [/monster.*(ultra|zero|white)|red bull.*(sugarfree|zero|ohne)/, 'doseweiss'], [/monster (energy|juiced|rehab|reserve|nitro)|^monster\b/, 'dose'], [/red bull/, 'dosegelb'], [/rockstar|energy ?drink|\benergy\b/, 'doserot'],
  [/(hafer|soja|mandel)(drink|milch)/, 'milk'], [/schorle/, 'schorle'], [/apfelsaft/, 'apfelsaft'], [/(orangen|multi|o-)[^ ]*saft/, 'saftglas'], [/smoothie(?!.*bowl)/, 'smoothie'], [/milch-?shake|milk ?shake|mcshake/, 'milchshake'], [/ayran|lassi/, 'ayran'],
  [/doppel-?(cheese)?burger|double|big mac|big king/, 'doppelburger'], [/(chicken|hähnchen)-?burger|mcchicken/, 'chickenburger'], [/cheese-?burger|käse-?burger/, 'cheeseburger'], [/currywurst/, 'currywurst'], [/nuggets?\b/, 'nuggets'], [/zwiebelringe|onion rings/, 'zwiebelringe'], [/frühlingsrolle/, 'fruehlingsrolle'], [/kroketten/, 'kroketten'], [/calamar|tintenfischring/, 'zwiebelringe'], [/krautsalat|coleslaw/, 'krautsalat'], [/pommes (mit|rot|weiß)/, 'pommesschale'], [/schnitzel(?!.*(brötchen|burger))/, 'schnitzel'],
  [/(leberkäs|fleischkäs|fisch|matjes|schinken|salami|mozzarella|frikadelle|\bei(?!w))[^ ]*[- ]?(brötchen|semmel|weck|baguette)|(brötchen|semmel)[^ ]* mit (fleisch|leber|tomate|parma|salami|ei\b|kochsch|kabeljau)/, 'belegt'],
  [/pizza ?-?(stange|schnecke|zunge|donut)/, 'pizzastange'], [/käse-speck-stange/, 'kaesebroetchen'], [/laugen-?ecke?\b/, 'laugenecke'], [/(?<!salz|mini )breze[ln]?/, 'pretzel'], [/laugen[^ ]*(stange|zopf|zöpf)|käse-?stange/, 'laugenstange'], [/laugen[^ ]*[- ]?(brötchen|semmel|weck|brioche)/, 'laugenbroetchen'],
  [/croissant|(nuss|nougat|nougat-|schoko|mandel|plunder|schinken)hörnchen/, 'croissant'], [/franzbrötchen/, 'franzbroetchen'], [/pudding-?(schnecke|brezel|plunder)|plunder|quark-?tasche/, 'puddingschnecke'], [/apfel-?tasche/, 'apfeltasche'], [/börek|(käse|spinat|blätterteig)-?tasche/, 'blaetterteig'],
  [/mohn-?schnecke/, 'mohnschnecke'], [/nu(ss|ß)-?schnecke/, 'nussschnecke'], [/(?<!wurst|grill)schnecken?\b/, 'schnecke'], [/nuss-?ecke/, 'nussecke'], [/schweine?s?-?ohr/, 'schweineohr'], [/quarkbällchen/, 'quarkbaellchen'], [/amerikaner|streuselchen/, 'amerikaner'],
  [/donut|doughnut/, 'donut'], [/muffin/, 'muffin'], [/\bberliner\b(?! (wei|land|pils|kindl|luft|curry))|krapfen|kreppel/, 'berliner'],
  [/milch-?(brötchen|semmel)|brioche/, 'milchbroetchen'], [roll('rosinen'), 'rosinenbroetchen'], [roll('schoko'), 'schokobroetchen'], [roll('kürbis'), 'kuerbiskern'], [roll('sonnenblumen'), 'sonnenblume'], [roll('mohn'), 'mohnbroetchen'], [roll('sesam'), 'sesambroetchen'],
  [roll('zwiebel'), 'zwiebelbroetchen'], [roll('käse'), 'kaesebroetchen'], [roll('mehrkorn|körner|saaten|weltmeister|fitness|vital|brunch|protein|eiweiß|kernig|chia|ölsamen'), 'koerner'], [/kernige.*(brötchen|semmel)|mehrkorn-landbrötchen/, 'koerner'],
  [/röggelchen/, 'roggen'], [roll('roggen|dunkles'), 'roggen'], [/dunkles kart/, 'roggen'], [roll('vollkorn'), 'vollkorn'], [roll('dinkel|misch|land|bauern|krusten|steinofen'), 'dinkel'], [roll('kaiser|rosen'), 'kaiser'],
  [/(skyr|joghurt|quark|smoothie|müsli|porridge)[- ]?bowl/, 'bowl'], [/bowl|bento/, 'bento'], [/döner|doner|kebab|falafel|pita/, 'doner'], [/burrito|wrap|dürüm/, 'burrito'], [/taco|tortilla/, 'taco'], [/burger/, 'burger'],
  [/röstzwiebel/, 'roestzwiebeln'], [/jalape/, 'jalapenos'], [/(gewürz|essig|saure |salz)-?gurke|cornichon/, 'gurkenscheiben'], [/rotkohl|blaukraut/, 'rotkohl'], [/^(feta|hirtenkäse|schafskäse)/, 'feta'], [/^mozzarella( |$)/, 'mozzarella'], [/^(cheddar|chester|schmelzkäse|scheibletten)/, 'kaesescheibe'], [/^salami( |$)/, 'salami'], [/^(koch)?schinken( |$)/, 'schinken'],
  [/honig-senf|senf-honig/, 'honigsenf'], [/^[^ ]*ketchup/, 'ketchup'], [/^(mayo|remoulade|aioli|salatmayo|burgersoße)/, 'mayo'], [/^[^ ]*senf\b/, 'senf'], [/^(barbecue|bbq|grillsauce)/, 'bbqsosse'], [/^(scharfe (soße|sauce)|sambal|sriracha|chilisauce|tabasco)/, 'scharf'], [/^kräutersoße|joghurt-dip/, 'kraeutersosse'], [/tsatsiki|zaziki|tzatziki|^knoblauchsoße|^joghurtsoße|^joghurt-dressing/, 'knoblauchsosse'], [/^tomaten(soße|sauce)/, 'tomatensosse'],
  [/hot ?dog|bratwurst|wiener|würstchen|currywurst/, 'hotdog'], [/pizza|flammkuchen/, 'pizza'], [/pommes|kroketten/, 'fries'], [/sushi|maki|nigiri/, 'sushi'],
  [/ramen|nudelsuppe|pho\b/, 'ramen'], [/maultasche|gyoza|teigtasche|tortellini|ravioli/, 'dumpling'], [/sandwich|toast|belegt/, 'sandwich'],
  [/curry/, 'curry'], [/suppe|eintopf|gulasch|chili|brühe/, 'pot'], [/salat/, 'salad'], [/haferriegel|müsliriegel|müsli-riegel/, 'cookie'], [/porridge|oats|müsli|haferflocken|hafer ?flocken|cornflakes|granola/, 'bowl'],
  [/pfannkuchen|pancake|eierkuchen|crêpe/, 'pancakes'], [/waffel/, 'waffle'], [/spiegelei|rührei|omelett/, 'friedegg'],
  [/spaghetti|nudel|pasta|penne|teigwaren|lasagne|bolognese|spätzle|gnocchi/, 'spaghetti'], [/risotto|\breis\b|reis /, 'rice'], [/paella|(?<!\()pfanne|auflauf|shakshuka/, 'pan'], [/(pell|brat|back|ofen|salz)kartoffel/, 'potato'],
  [/schoko|choco|kakao|nutella|riegel|milka|toffifee|lindt|ritter sport|snickers|\bmars\b|twix|bounty|kitkat|merci|kinder (bueno|country|joy)|raffaello|rocher/, 'chocolate'], [/eiscreme|speiseeis|\beis\b|gelato/, 'icecream'], [/keks|cookie|plätzchen|waffeln/, 'cookie'],
  [/kuchen|torte|gebäck|tiramisu/, 'cake'], [/bonbon|gummi|süßigkeit|haribo/, 'candy'], [/chips|popcorn|flips/, 'popcorn'], [/honig|marmelade|konfitüre|sirup/, 'honey'],
  [/bubble/, 'juice'], [/kaffee|espresso|cappuccino|latte/, 'coffee'], [/\btee\b/, 'tea'], [/bier\b|radler/, 'beer'], [/(?<!sch)wein\b|sekt|aperol/, 'wine'], [/(?<!eigenen )saft|schorle|smoothie|shake|lassi/, 'juice'],
  [/wasser(?!melone)/, 'water'], [/(?<!cho|ru)cola|limo|fanta|sprite|energy|monster|red bull|drink(?!.*hafer)|eistee/, 'soda'],
  [/kokosmilch|kokosnuss/, 'coconut'], [/milch|haferdrink|joghurt|quark|skyr|kefir|sahne|pudding/, 'milk'], [/käse|halloumi|mozzarella|gouda|feta|parmesan|camembert/, 'cheese'], [/butter|margarine/, 'butter'], [/\böl\b|öl\//, 'olive'],
  [/croissant|hörnchen/, 'croissant'], [/brezel|laugen/, 'pretzel'], [/bagel/, 'bagel'], [/baguette|ciabatta/, 'baguette'], [new RegExp(`${ROLL}|schrippe`), 'broetchen'], [/brot/, 'bread'],
  [/hähnchen|huhn|pute|geflügel|chicken/, 'chicken'], [/speck|schinken|bacon|wurst|salami|aufschnitt/, 'bacon'], [/rind|steak|schwein|hack|fleisch|schnitzel|lamm|frikadelle/, 'steak'],
  [/garnele|shrimp|krabbe/, 'shrimp'], [/lachs|fisch|thunfisch|forelle|kabeljau|hering/, 'fish'], [/\bei\b|\beier\b|hühnerei/, 'egg'],
  [/mandel|nuss|nüsse|cashew|pistazie|kerne\b|sesam|leinsamen|chia/, 'peanuts'], [/dattel|marone/, 'chestnut'], [/bohne|linse|kichererbse|hummus|tofu/, 'beans'], [/avocado|guacamole/, 'avocado'],
  [/erdbeer|himbeer/, 'strawberry'], [/heidelbeere|blaubeere|beeren/, 'blueberry'], [/kirsche/, 'cherry'], [/banane/, 'banana'], [/apfel/, 'apple'], [/birne/, 'pear'],
  [/orange|mandarine|clementine/, 'orange'], [/zitrone|limette/, 'lemon'], [/melone/, 'melon'], [/traube|rosine/, 'grapes'], [/pfirsich|nektarine|aprikose/, 'peach'],
  [/mango/, 'mango'], [/ananas/, 'pineapple'], [/kokos/, 'coconut'], [/kiwi/, 'kiwi'], [/kartoffel/, 'potato'], [/tomate|ketchup/, 'tomato'], [/broccoli|brokkoli|blumenkohl/, 'broccoli'],
  [/rucola/, 'herb'], [/spinat|kohl|schnittlauch|petersilie|basilikum/, 'lettuce'], [/gurke|zucchini/, 'cucumber'], [/paprika|peperoni/, 'pepper'], [/mais/, 'corn'], [/karotte|möhre/, 'carrot'], [/olive/, 'olive'],
  [/knoblauch/, 'garlic'], [/zwiebel/, 'onion'], [/pilz|champignon/, 'champignon'], [/soße|sauce|dressing|dip|mayo|senf|pesto|essig/, 'jar'], [/salz|gewürz/, 'salt'],
]
const BY_ICON: Record<Icon, string> = {
  bowl: 'bowl', bread: 'bread', fruit: 'apple', vegetable: 'broccoli', meat: 'steak', fish: 'fish', egg: 'egg', dairy: 'milk', pasta_rice: 'spaghetti', soup: 'pot',
  salad: 'salad', fastfood: 'burger', sweet: 'cookie', nuts: 'peanuts', drink: 'soda', other: 'plate',
}
export function pictureName(name: string, icon: Icon = 'other'): string {
  // „King Pommes (Burger King)“ ist kein Burger
  const text = name.toLowerCase().replace(/ \((burger king|mcdonald’s|subway|kfc)\)$/, '')
  return WORDS.find(([rule]) => rule.test(text))?.[1] ?? BY_ICON[icon]
}
export const foodPicture = (name: string, icon?: Icon) => picture(pictureName(name, icon))

/** Packungsbild einer Mahlzeit, falls sie nur aus einem Produkt besteht. */
export function groupImage(group: Group, products: Product[] | undefined): string | null {
  const [entry] = group.entries
  if (group.entries.length !== 1 || entry.source !== 'product' || !entry.source_ref) return null
  return products?.find((p) => p.barcode === entry.source_ref)?.image_url ?? null
}
/** Kleines Stillleben zu einem Rezept: das Gericht und ein paar Zutaten, die man darin erkennt. */
export function stillLife(name: string, icon: Icon, items: Pick<Item, 'name' | 'amount' | 'per100'>[], count = 2): string[] {
  const main = pictureName(name, icon)
  const parts = [...items].sort((a, b) => (b.per100.kcal ?? 0) * b.amount - (a.per100.kcal ?? 0) * a.amount).map((i) => pictureName(i.name))
  return [main, ...[...new Set(parts)].filter((p) => ![main, 'plate', 'olive', 'jar', 'salt', 'water', 'garlic'].includes(p)).slice(0, count)]
}
export const MEAL_PICTURES = { fruehstueck: 'croissant', mittag: 'spaghetti', abend: 'sandwich', snack: 'apple' } as const
