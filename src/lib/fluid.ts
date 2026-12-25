// Was aus dem Tagebuch in den Wasserzähler gehört: alles, was man trinkt. Suppe, Soße, Öl und Eis zählen nicht, auch wenn sie in Millilitern stehen.
import type { Entry } from './types.ts'

type Sip = Pick<Entry, 'name' | 'unit' | 'source' | 'source_ref' | 'amount' | 'kcal_100'>

/** Trockenes Pulver mitten unter den Getränken der Lebensmittelliste. */
const DRY = new Set(['N420900', 'N440900', 'N500900', 'N540900', 'N503900'])
/** Dazu Kokoswasser und Eiskaffee, die woanders einsortiert sind. */
const DRINKS = /^[NP]|^H151000$|^Y997043$/
const JUICE = /^([FG]...[67]00|F03[2-4]600)$/
/** Zitrone und Limette landen im Essen, nicht im Glas. */
const SOUR = /^F60[12]/
/** Milch, Kefir, Molke, Milch- und Pflanzendrinks, kein Joghurt zum Löffeln. */
const MILK = /^(M0[12]1|M11[1-4]|M130[1-3]|M150|M16[12]|M1A[357]|M20[068]|M231|M25[29]|M260|M2A[0-267]|M2[HIQ]|M2J7|M2L2|M2S8|C6[56]0|H800|H84[12])/

/** Öl, Essig, Sirup und Würze: nie ein Getränk. */
const SPICE = /öl\b|\böl|\boils?\b|huile|\boli[ov]|aceite|azeite|\bulei\b|essig|vinaig|vinegar|balsami|aceto|senf|mustard|sirup|sirop|syrup|sciroppo|zerup|cordial|diluer|grenadine|teisseire|antésite|so(ß|ss)e|sauce|\bsos\b|sojasaus|soja sauce|shoyu|ketjap|salsa|ketchup|sriracha|chipotle|\bbbq\b|remoulade|hollandaise|bolognese|pesto|ma[yij]o|miracel|dressing|\bdip\b|maggi|würze|\barom|extrakt|marinade|kondensmilch|kaffeesahne|kaffeeweißer|kokos(nuss)?milch|coconut milk|glaze|cuisine|cooking|cremefine|cremfine|kochen|thunfisch|schwein|gehackte|milch ?reis/
const FOOD = /(?<!r)eis\b|\beis|\bice cream|gelati|glace\b|häagen|ben & jerry|langnese|stracciatella|halo top|\bice pops|sorbet|parfait|sahne|rahm|cr[eè]me?\b|cream\b|suppe|eintopf|brühe|bouillon|fond\b|soup\b|cremissimo|solero|magnum|velouté|gazpacho|passiert|tomaten|konzentrat|concentr|pudding|quark|skyr|joghurt|dessert|honig|pulver|bohnen|kuchen|butter\b|käse|brot\b|brötchen|penne|pasta|riegel|kapseln?\b|teebeutel/
/** Nennt sich so, dann ist es eins, auch wenn sonst etwas Festes im Namen steht, etwa Tomatensaft oder Eistee. */
const SURE = /saft\b|nektar\b|schorle|drink|getränk|shake|smoothie|energy|red ?bull|\blimo|eistee|ice ?tea|iced|eiskaffee|bier\b|irish cream/
/** Steht es in Gramm da, muss der Name es verraten. */
const NAMED = /(wasser|cola|kola|coke|pepsi|limo|limonade|schorle|saft|nektar|smoothie|tee|kaffee|espresso|cappuccino|macchiato|latte|bier|radler|pils|\bweizen|(?<!sch)wein|sekt|prosecco|aperol|(?<!alpen|alpenvoll)milch|kakao|schokolade|kefir|ayran|lassi|shake|drink|getränk|energy|\bmate|spezi|fanta|sprite|red ?bull|monster)\b/
/** kcal je 100 g. Mehr haben nur Schokolade, Pulver und Gebäck. */
const THIN = 110
/** kcal je 100 ml. Mehr als Sahnelikör hat nur Öl. */
const THICK = 360

/** Milch im Müsli oder Teig isst man mit. */
const SOAKED = /müsli|flocken|flakes|granola|porridge|brei\b|mehl|grieß|milchreis|teig|pudding|suppe|auflauf|püree|rührei|omelett|pfannkuchen|waffel|crêpe|risotto|soße|curry/
const GLASS = 100

/** poured: Milch oder Saft kann auch eine Zutat sein, dann entscheidet der Rest der Mahlzeit. */
function kindOf({ name, unit, source, source_ref: ref, kcal_100: kcal }: Sip): 'drink' | 'poured' | null {
  if (source === 'bls' && ref) return DRY.has(ref) || SOUR.test(ref) ? null : DRINKS.test(ref) ? 'drink' : JUICE.test(ref) || MILK.test(ref) ? 'poured' : null
  const text = name.toLowerCase()
  if (SPICE.test(text) || (FOOD.test(text) && !SURE.test(text))) return null
  if (unit === 'ml') return kcal <= THICK ? 'drink' : null
  return NAMED.test(text) && kcal <= THIN ? 'poured' : null
}

/** Milliliter eines Eintrags, 0 heißt: nichts zu trinken. meal: alles, was zur selben Mahlzeit gehört. */
export function fluid(e: Sip, meal: readonly { name: string }[] = []): number {
  const kind = kindOf(e)
  if (kind === null) return 0
  if (kind === 'poured' && e.unit === 'g' && meal.length > 1 && (e.amount < GLASS || meal.some((o) => SOAKED.test(o.name.toLowerCase())))) return 0
  return e.amount
}

/** Alles Getrunkene in Millilitern. Ein Gramm zählt als ein Milliliter. */
export const fluidOf = (entries: readonly Entry[]): number =>
  entries.reduce((sum, e) => sum + fluid(e, entries.filter((o) => o.group_id === e.group_id)), 0)
