// Stellt die Backwaren der Supermärkte zusammen: Auswahl und Gewicht von Hand, Nährwerte aus Open Food Facts (ODbL).
// Aufruf: node scripts/shops.mjs <Auszug.tsv mit den Spalten von Open Food Facts>
import { createReadStream } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'

/** [Name, Strichcode, Gramm je Stück]. frisch: aus der Backecke, pack: aus der Packung zum Aufbacken. */
const SHOPS = {
  Kaufland: { pack: [
    ['Weizenbrötchen', '4337185624612', 60], ['Weizenmischbrötchen', '4337185624629', 60], ['Landbrötchen', '4009097021222', 70], ['Kaiserbrötchen', '4009097020065', 55],
    ['Baguettebrötchen', '4337185441530', 50], ['Steinofenbrötchen', '4337185577024', 75], ['Gemischte Brötchen', '4068445000081', 90], ['Roggenbrötchen', '4063367385322', 70],
    ['Proteinbrötchen', '4009097021239', 75], ['Milchbrötchen', '4337185590146', 40], ['Buttercroissant', '5901730646788', 50], ['Nougatcroissant', '4101540410970', 48],
    ['Sesam-Bagel', '4337185590351', 85], ['Schokomuffin', '5709152012361', 90],
  ] },
  Lidl: { pack: [
    ['Weizenbrötchen', '4056489405832', 70], ['Baguettebrötchen', '4056489124160', 75], ['Rosenbrötchen', '4056489236191', 85], ['Steinofenbrötchen', '4056489452263', 90],
    ['Brunchmix-Brötchen', '4056489250111', 90], ['Saatenbrötchen', '4056489452270', 95], ['Dinkelbrötchen', '4056489103967', 60], ['Maisbrötchen', '20899134', 60],
    ['Laugenbrötchen', '4335619230866', 70], ['Laugenbrezel', '4056489423867', 87], ['Laugenstange', '4056489423874', 85], ['Milchbrötchen', '4056489025047', 40],
    ['Rosinenbrötchen', '4056489680574', 75], ['Croissant', '20006259', 50], ['Nougatcroissant', '20399412', 48], ['Haselnuss-Croissant', '4056489100072', 85],
    ['Pistazien-Croissant', '4335619243163', 50], ['Spinat-Käse-Schnecke', '4056489264576', 125], ['Flammkuchenschnecke', '4056489707509', 135], ['Schokomuffin', '40879895', 90],
  ] },
  Aldi: { pack: [
    ['Sonntagsbrötchen', '4061458024990', 70], ['Weizenbrötchen', '23392472', 70], ['Kaiserbrötchen', '26080413', 55], ['Baguettebrötchen', '4061458037785', 75],
    ['Steinofenbrötchen', '4061461945459', 70], ['Kerniges Steinofenbrötchen', '4061458037730', 75], ['Rosenbrötchen', '4061458221481', 85], ['Mehrkornbrötchen', '29065844', 90],
    ['Landbrötchen', '4068706471896', 62.5], ['Dinkelbrötchen', '2009010178578', 60], ['Vollkornbrötchen', '4069365562130', 75], ['Proteinbrötchen', '4061463060327', 75],
    ['Laugenstange', '4061458038317', 102], ['Laugen-Brioche', '4061459698992', 67], ['Milchbrötchen', '4061464955394', 40], ['Schokobrötchen', '4061458018944', 45],
    ['Schoko-Nuss-Croissant', '4061459707205', 90], ['Körner-Bagel', '4061458186667', 85], ['Schweineohr', '29046881', 37], ['Stracciatella-Muffin', '4061458018906', 90],
  ] },
  Rewe: { frisch: [
    ['Käsebrezel', '2733755001197', 90], ['Butterbrezel', '2700010001797', 100], ['Laugenstange', '2702838001492', 100], ['Käse-Laugenstange', '2270770000694', 100],
    ['Kürbiskernbrötchen', '2109398000987', 75], ['Dunkles Kartoffelbrötchen', '2107158000598', 80], ['Kartoffelbrötchen', '2713482000458', 80], ['Berliner', '2272657002494', 74],
    ['Berliner Nuss-Nougat', '2195829001982', 75], ['Streuselschnecke', '2735866001561', 180], ['Donut Black & White', '2130136005001', 75],
  ], pack: [
    ['Bäckerbrötchen', '4337256737944', 60], ['Sonntagsbrötchen', '4337256231756', 70], ['Landbrötchen', '4337256530200', 62.5], ['Bauernbrötchen', '4337256724586', 60],
    ['Mehrkornbrötchen', '4337256110143', 75], ['Weltmeisterbrötchen', '4337256739276', 85], ['Vollkornbrötchen', '4337256712194', 85], ['Roggenbrötchen', '4337256314312', 70],
    ['Chiabrötchen', '4388844232860', 80], ['Krustibrötchen', '4388844039001', 110], ['Ciabattabrötchen', '4337256165211', 70], ['Laugenbrötchen', '4337256178853', 90],
    ['Croissant', '4337256091183', 57], ['Schokobrötchen', '4337256846158', 45], ['Milchbrötchen', '4337256125574', 40], ['Sesam-Bagel', '4337256739085', 85], ['Stracciatella-Muffin', '4337256356343', 90],
  ] },
  Edeka: { pack: [
    ['Weizenbrötchen', '4311501735701', 70], ['Bauernbrötchen', '4311501659274', 60], ['Kerniges Landbrötchen', '4311501038031', 70], ['Rosenbrötchen', '4311501011171', 85],
    ['Mehrkornbrötchen', '4311501134030', 90], ['Weltmeisterbrötchen', '4311501498552', 60], ['Kürbiskernbrötchen', '4311501667170', 80], ['Dinkelbrötchen', '4311501690376', 75],
    ['Roggenbrötchen', '4311501735732', 70], ['Proteinbrötchen', '4311501122495', 75], ['Ciabattabrötchen', '4311501115596', 70], ['Laugenstange', '4311501621615', 100],
    ['Franzbrötchen', '4311501160435', 115], ['Buttercroissant', '4311501680803', 60], ['Nougathörnchen', '4311501423028', 48], ['Schokobrötchen', '4311501766088', 45],
    ['Milchbrötchen', '4311501652640', 40], ['Schoko-Donut', '4311501440322', 57.5],
  ] },
  Penny: { pack: [
    ['Weizenbrötchen', '22972750', 60], ['Baguettebrötchen', '22018694', 50], ['Mehrkorn-Landbrötchen', '21937552', 70], ['Mehrkornbrötchen', '4009249018743', 71],
    ['Roggenbrötchen', '21873676', 70], ['Croissant', '21885372', 58], ['Schokobrötchen', '26268682', 45], ['Schokomuffin', '21326967', 90], ['Marmormuffin', '26330907', 90],
  ] },
  Netto: { pack: [
    ['Sonntagsbrötchen', '4316268667227', 70], ['Bäckerbrötchen', '4316268529723', 60], ['Bauernbrötchen', '4316268728171', 60], ['Kaiserbrötchen', '4316268728195', 55],
    ['Baguettebrötchen', '4316268546355', 75], ['Vital-Mehrkornbrötchen', '4316268667258', 90], ['Mehrkornbrötchen', '4316268490955', 70], ['Laugenbrezel', '4316268587297', 87],
    ['Laugenstange', '4316268550543', 102], ['Croissant', '4316268575010', 57], ['Donut', '4316268575768', 49], ['Nougat-Donut', '4316268575898', 68],
  ] },
  Globus: { frisch: [
    ['Brötchen', '2001609657020', 50], ['Saatenbrötchen', '2070000557802', 75], ['Kürbiskernbrötchen', '2070000557901', 80], ['Roggenbrötchen', '2070000133181', 70],
    ['Laugenecke', '2070000480490', 90], ['Laugenzöpfli', '2002701235017', 113], ['Käse-Speck-Stange', '2001893202012', 105], ['Butter-Schokobrötchen', '2001609706018', 67],
    ['Berliner Nuss-Nougat', '2070000742437', 80], ['Kirschplunder', '2001610393009', 100], ['Apfelplunder', '2001610413004', 110], ['Streuselchen', '2002410169016', 150],
    ['Amerikaner', '2003291783018', 100], ['Vanille-Donut', '2002120240005', 70], ['Nuss-Nougat-Donut', '2002120241002', 60], ['Karamell-Donut', '2070000237582', 69], ['Cheesecake-Muffin', '2070000192195', 100],
  ] },
}
/** Hier weicht die Lebensmittelliste stark von allem ab, was es zu kaufen gibt. Dafür steht ein echtes Produkt nahe am Mittelwert. */
const TYPICAL = { Franzbrötchen: '2000004581022', Donut: '4056489569510', Quarkbällchen: '4056489485940', Mohnschnecke: '4056489294719', Börek: '91001179' }
const FIELDS = ['energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g', 'sugars_100g', 'fiber_100g', 'saturated-fat_100g', 'salt_100g']
const wanted = new Set(Object.values(SHOPS).flatMap((s) => Object.values(s).flat().map(([, code]) => code)).concat(Object.values(TYPICAL)))
const found = new Map()
let head
for await (const line of createInterface({ input: createReadStream(process.argv[2], 'utf8') })) {
  const cells = line.split('\t')
  if (!head) head = cells
  else if (wanted.has(cells[0])) found.set(cells[0], Object.fromEntries(head.map((h, i) => [h, cells[i]])))
}
const value = (text) => (text === '' || text === undefined || !Number.isFinite(Number(text)) ? null : Math.round(Number(text) * 100) / 100)
const lines = []
/** Alle Werte einer Zeile oder null, wenn sie sich nicht zu den Kalorien aufrechnen. */
function read(name, code) {
  const row = found.get(code)
  if (!row) return console.error(`fehlt: ${name} ${code}`), null
  const v = FIELDS.map((f) => value(row[f]))
  const [kcal, protein, carbs, fat] = v
  const sum = 4 * protein + 4 * carbs + 9 * fat
  if ([kcal, protein, carbs, fat].includes(null) || Math.abs(sum - kcal) / kcal > 0.12) return console.error(`unstimmig: ${name} ${code} ${kcal} kcal, Rechnung ${Math.round(sum)}`), null
  return `[${v.map(String).join(', ')}]`
}
for (const [shop, kinds] of Object.entries(SHOPS)) {
  lines.push(`  ['${shop}', [`)
  for (const kind of ['frisch', 'pack']) for (const [name, code, grams] of kinds[kind] ?? []) {
    const values = read(`${shop} ${name}`, code)
    if (!values) continue
    if (process.env.LISTE) console.log([shop, name, grams, ...['product_name', 'quantity', 'serving_size'].map((k) => found.get(code)[k]), values].join(' | '))
    lines.push(`    ['${name}', ${grams}, '${code}', ${kind === 'frisch'}, ${values}],`)
  }
  lines.push('  ]],')
}
await writeFile('src/data/shops.ts', `// Erzeugt mit scripts/shops.mjs. Nährwerte: Open Food Facts, ODbL.
type Values = readonly [kcal: number, protein: number, carbs: number, fat: number, sugar: number | null, fiber: number | null, satFat: number | null, salt: number | null]
export type ShopItem = readonly [name: string, grams: number, code: string, fresh: boolean, per100: Values]
/** Typische Produkte für Sorten, bei denen die Lebensmittelliste stark abweicht. */
export const TYPICAL: Readonly<Record<string, Values>> = {
${Object.entries(TYPICAL).map(([name, code]) => `  '${code}': ${read(name, code)}, // ${name}`).join('\n')}
}
export const SHOPS: readonly (readonly [shop: string, items: readonly ShopItem[]])[] = [
${lines.join('\n')}
]
`)
console.log(`${lines.filter((l) => l.startsWith('    ')).length} Backwaren`)
