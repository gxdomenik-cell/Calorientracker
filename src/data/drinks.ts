/**
 * Getränke mit dem Eintrag im Bundeslebensmittelschlüssel. Marken stehen mit ihrem Strichcode und den Werten von der Packung in PACKED (Open Food Facts, ODbL).
 * [Name, Eintrag, Größen in Milliliter, andere Namen]. Die erste Größe gilt zuerst.
 */
export type Drink = readonly [name: string, code: string, sizes: readonly number[], also?: string]
export const DRINKS: readonly (readonly [title: string, list: readonly Drink[]])[] = [
  ['Kaffee & Tee', [
    ['Kaffee', 'N410100', [200, 300, 400, 150], 'Filterkaffee Becher Americano Café Crème schwarz'],
    ['Kaffee mit Milch', 'N410200', [200, 300, 400, 150], 'Milchkaffee'],
    ['Kaffee mit Milch und Zucker', 'N410300', [200, 300, 400, 150], 'Zuckerkaffee'],
    ['Cappuccino', 'N414000', [200, 300, 400], 'Flat White'],
    ['Latte macchiato', 'N418000', [300, 400, 200], 'Café Latte Milchkaffee'],
    ['Espresso', 'N411100', [60, 120, 30], 'Doppelter Espresso Mokka'],
    ['Eiskaffee', 'Y997043', [300, 400], 'Iced Coffee'],
    ['Kaffee ohne Koffein', 'N415000', [200, 300, 400], 'Entkoffeinierter Kaffee koffeinfrei decaf'],
    ['Kakao', 'M206300', [200, 300, 400], 'Heiße Schokolade Trinkschokolade'],
    ['Schwarzer Tee', 'N630000', [200, 300, 400], 'Schwarztee Earl Grey'],
    ['Grüner Tee', 'N610100', [200, 300, 400], 'Grüntee'],
    ['Kräutertee', 'N720100', [200, 300, 400], 'Früchtetee Pfefferminztee Kamillentee'],
  ]],
  ['Cola & Limo', [
    ['Coca-Cola', '5449000214911', [330, 500, 1000, 200], 'Cola Coke'],
    ['Cola Zero', '5449000131836', [330, 500, 1000, 200], 'Coca-Cola Zero Cola light ohne Zucker Coke'],
    ['Pepsi', '4062139001620', [330, 500, 1000, 200], 'Cola'],
    ['Pepsi Zero', '4062139025114', [330, 500, 1000, 200], 'Cola Max'],
    ['Spezi', '4066600103448', [330, 500, 1000], 'Cola-Mix Mezzo Mix Schwip Schwap Paulaner'],
    ['Fritz-Kola', '4260107220015', [330, 500, 200], 'Cola'],
    ['Orangenlimo', 'N310300', [330, 500, 1000, 200], 'Fanta Orangenlimonade Limonade'],
    ['Sprite', '5449000017932', [330, 500, 1000, 200], 'Zitronenlimo Zitronenlimonade Limonade 7up'],
    ['Eistee', 'N019000', [330, 500, 1000, 200], 'Ice Tea Pfirsich Zitrone'],
    ['Club-Mate', '4029764001807', [500, 330], 'Mate'],
    ['Mio Mio Mate', '4002846034504', [500, 330], 'Mate'],
    ['Tonic Water', 'N314000', [200, 330], 'Bitter Lemon'],
    ['Ginger Ale', 'N315000', [200, 330], 'Ingwerlimonade'],
  ]],
  ['Energy', [
    ['Monster Energy', '5060335635228', [500, 250], 'Energydrink Original'],
    ['Monster Energy Ultra', '5060337500401', [500, 250], 'Energydrink Zero White'],
    ['Monster Mango Loco', '5060517888510', [500, 250], 'Energydrink'],
    ['Monster Pipeline Punch', '5060517883607', [500, 250], 'Energydrink'],
    ['Red Bull', '9002490100070', [250, 355, 473], 'Energydrink'],
    ['Red Bull Sugarfree', '90457517', [250, 355], 'Energydrink Zero ohne Zucker'],
    ['Rockstar', '4062139004454', [500, 250], 'Energydrink Original'],
    ['Booster', '4311596490332', [330, 500, 250], 'Energydrink Original Edeka'],
  ]],
  ['Bier', [
    ['Pils', 'P163000', [330, 500, 300, 200], 'Pilsener Bier Pilsner'],
    ['Helles', 'P162000', [500, 330, 1000], 'Export Bier hell Maß'],
    ['Weizen', 'P151100', [500, 300], 'Weißbier Hefeweizen Weizenbier Bier'],
    ['Kölsch', 'P154000', [200, 300, 500], 'Bier'],
    ['Altbier', 'P153000', [200, 300, 500], 'Alt Bier'],
    ['Schwarzbier', 'P167000', [330, 500], 'Dunkles Bier'],
    ['Radler', 'P192000', [500, 330, 300], 'Alster Alsterwasser Bier'],
    ['Alkoholfreies Pils', 'P163100', [330, 500], 'Bier alkoholfrei'],
    ['Alkoholfreies Weizen', 'P151110', [500, 330], 'Weißbier Bier alkoholfrei'],
    ['Alkoholfreies Radler', 'P1A3100', [500, 330], 'Bier alkoholfrei'],
    ['Malzbier', 'P122000', [330, 500], 'Vitamalz Malzgetränk Karamalz'],
  ]],
  ['Wein & Drinks', [
    ['Rotwein', 'P2A3000', [200, 100, 250], 'Wein trocken'],
    ['Weißwein', 'P210000', [200, 100, 250], 'Wein trocken'],
    ['Rosé', 'P273000', [200, 100, 250], 'Wein Rosewein'],
    ['Weinschorle', 'P285000', [250, 500], 'Weißweinschorle Schorle'],
    ['Sekt', 'P2A6000', [100, 200], 'Prosecco Schaumwein Champagner'],
    ['Glühwein', 'P281000', [200, 300], 'Punsch'],
    ['Hugo', 'P9A8100', [250, 400], 'Cocktail Spritz'],
    ['Mojito', 'P9A7110', [300, 400], 'Cocktail'],
    ['Caipirinha', 'P9A9000', [250, 300], 'Cocktail'],
    ['Gin Tonic', 'P9A4000', [250, 300], 'Longdrink'],
    ['Cuba Libre', 'P9A7100', [250, 300], 'Longdrink Rum Cola'],
    ['Piña Colada', 'P9A7000', [250, 300], 'Cocktail Pina Colada'],
    ['Tequila Sunrise', 'P9A6000', [250, 300], 'Cocktail'],
  ]],
  ['Saft & Milch', [
    ['Apfelschorle', 'N256000', [330, 500, 200, 1000], 'Schorle Saftschorle'],
    ['Apfelsaft', 'F110600', [200, 330, 500], 'Saft'],
    ['Orangensaft', 'F603600', [200, 330, 500], 'Saft O-Saft'],
    ['Multivitamin\u00adsaft', 'F014600', [200, 330, 500], 'Saft Multisaft'],
    ['Smoothie', 'F033600', [250, 330], 'Fruchtsmoothie'],
    ['Milch 3,5 %', 'M111300', [200, 300, 500], 'Vollmilch'],
    ['Milch 1,5 %', 'M111200', [200, 300, 500], 'Fettarme Milch'],
    ['Haferdrink', 'C660000', [200, 300, 500], 'Hafermilch'],
    ['Milchshake', 'M2H7300', [300, 400, 200], 'Shake'],
    ['Ayran', 'M2S8300', [250, 330], 'Joghurtdrink'],
  ]],
]

export type Values = readonly [kcal: number, protein: number, carbs: number, fat: number, sugar: number | null, fiber: number | null, satFat: number | null, salt: number | null]
/** Werte je 100 ml von der Packung. */
export const PACKED: Readonly<Record<string, Values>> = {
  '5449000214911': [42, 0, 10.6, 0, 10.6, null, 0, 0], // Coca-Cola Original
  '5449000131836': [0, 0, 0, 0, 0, 0, 0, 0.05], // Coca-Cola Zero
  '4062139001620': [28, 0, 7, 0, 7, null, 0, 0.01], // Pepsi
  '4062139025114': [1, 0, 0, 0, 0, 0, 0, 0.01], // Cola Zero Zucker
  '4066600103448': [37, 0, 10, 0, 9.2, null, 0, 0.04], // Spezi
  '4260107220015': [40, 0, 9.9, 0, 9.9, null, 0, 0], // Fritz-Kola
  '5449000017932': [33, 0, 8.1, 0, 8, 0, 0, 0.01], // Sprite Zitrone-Limette
  '4029764001807': [20, 0, 5, 0, 5, 0, 0, 0], // Club Mate
  '4002846034504': [24, 0, 5.7, 0, 5.7, null, 0, 0.03], // Mio Mio Mate Original
  '5060335635228': [47, 0, 12, 0, 11, 0, 0, 0.19], // Monster Energy Original
  '5060337500401': [2, 0, 0.9, 0, 0, 0, 0, 0.2], // Monster Energy Ultra
  '5060517888510': [48, 0, 12, 0, 11, 0, 0, 0.05], // Monster Juiced - Mango Loco
  '5060517883607': [36, 0, 9, 0, 8.5, null, 0, 0.04], // Pineline Punch
  '9002490100070': [46, 0, 11, 0, 11, null, 0, 0.1], // Energy Drink
  '90457517': [3, 0, 0, 0, 0, 0, 0, 0.04], // Red Bull Sugarfree
  '4062139004454': [19, 0, 4.3, 0, 4.2, 1, 0, 0.17], // Rockstar Original
  '4311596490332': [44, 0, 10.4, 0, 10.4, null, 0, 0.17], // Booster Original
}
