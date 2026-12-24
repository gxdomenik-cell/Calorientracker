/**
 * Was beim Bäcker in der Theke liegt, mit dem Eintrag im Bundeslebensmittelschlüssel.
 * [Name, Eintrag, Gramm je Stück, andere Namen]. Ein Strichcode statt des Eintrags meint ein typisches Produkt aus TYPICAL. Das Gewicht ist der übliche Wert aus Packungsangaben und lässt sich beim Eintragen ändern.
 */
export type Bake = readonly [name: string, code: string, grams: number, also?: string]
export const BAKERY: readonly (readonly [title: string, list: readonly Bake[]])[] = [
  ['Brötchen', [
    ['Brötchen', 'B511000', 60, 'Semmel Schrippe Weck Wecken Weckle Weckla Rundstück Schnittbrötchen Tafelbrötchen Wasserbrötchen Weizenbrötchen Doppelbrötchen Sonntagsbrötchen Frühstücksbrötchen'],
    ['Kaiserbrötchen', 'B511000', 55, 'Kaisersemmel'],
    ['Körnerbrötchen', 'B591000', 75, 'Mehrkornbrötchen Saatenbrötchen Weltmeisterbrötchen Fitnessbrötchen Vitalbrötchen Körnersemmel'],
    ['Kürbiskernbrötchen', 'B516700', 80, 'Kürbiskernsemmel'],
    ['Mohnbrötchen', 'B516400', 60, 'Mohnsemmel Mohnweckle'],
    ['Sesambrötchen', 'B516300', 60, 'Sesamsemmel'],
    ['Sonnenblumenbrötchen', 'B516500', 75, 'Sonnenblumenkernbrötchen'],
    ['Roggenbrötchen', 'B521000', 70, 'Röggelchen Roggensemmel'],
    ['Mischbrötchen', 'B551000', 70, 'Bauernbrötchen Landbrötchen Krustenbrötchen Weizenmischbrötchen'],
    ['Dinkelbrötchen', 'B561000', 75, 'Dinkelsemmel'],
    ['Vollkornbrötchen', 'B401000', 75, 'Vollkornsemmel'],
    ['Dinkelvollkornbrötchen', 'B491000', 75],
    ['Zwiebelbrötchen', 'B515500', 70],
    ['Baguettebrötchen', 'B781300', 75, 'Partybaguette'],
    ['Eiweißbrötchen', 'B881200', 75, 'Proteinbrötchen'],
  ]],
  ['Laugengebäck', [
    ['Laugenbrezel', 'B723000', 85, 'Breze Brezn Brezel Brezen Laugenbreze'],
    ['Butterbrezel', 'X061410', 100, 'Brezel mit Butter Butterbreze'],
    ['Laugenstange', 'B723000', 100, 'Laugenstangerl'],
    ['Laugenbrötchen', 'B723000', 75, 'Laugensemmel Laugenweckle'],
    ['Käse-Laugenstange', 'B723500', 100, 'Käsestange Laugenstange mit Käse'],
  ]],
  ['Süßes', [
    ['Croissant', 'D771600', 55, 'Hörnchen Buttercroissant Gipfel'],
    ['Schokocroissant', 'D771700', 75, 'Nougatcroissant Nusscroissant'],
    ['Franzbrötchen', '2000004581022', 90],
    ['Berliner', 'D7A6400', 75, 'Krapfen Pfannkuchen Kreppel'],
    ['Donut', '4056489569510', 65, 'Doughnut'],
    ['Zimtschnecke', 'D7A5300', 95, 'Zimtrolle'],
    ['Nussschnecke', 'D7A5100', 110, 'Nußschnecke'],
    ['Mohnschnecke', '4056489294719', 110],
    ['Puddingschnecke', 'D7A5200', 110],
    ['Streuselschnecke', 'D750200', 150, 'Streuseltaler Streusler'],
    ['Quarkplunder', 'D7A7500', 90, 'Quarkteilchen'],
    ['Quarktasche', 'D471700', 90, 'Topfentasche'],
    ['Apfeltasche', 'D7A7800', 115],
    ['Milchbrötchen', 'D7A5400', 40, 'Milchsemmel'],
    ['Rosinenbrötchen', 'D7A5500', 75, 'Rosinensemmel Rosinenweckle'],
    ['Schokobrötchen', 'D7A5600', 45],
    ['Schokomuffin', 'D400400', 75, 'Muffin'],
    ['Quarkbällchen', '4056489485940', 30],
    ['Amerikaner', 'D750100', 100],
    ['Nussecke', 'D733600', 60],
    ['Schweineohr', 'D770300', 70],
  ]],
  ['Herzhaft', [
    ['Börek', '91001179', 120, 'Börekstange'],
    ['Spinat-Käse-Tasche', 'X9A3000', 120, 'Spinattasche Blätterteigtasche'],
    ['Schinken-Käse-Tasche', 'X9A3010', 120, 'Käsetasche Blätterteigtasche'],
    ['Schinken-Käse-Croissant', 'D4A7000', 95, 'Schinkenhörnchen Käsehörnchen Schinkencroissant'],
    ['Leberkäsebrötchen', 'X041910', 150, 'Leberkässemmel Leberkäsweck Fleischkäsebrötchen Fleischkäseweck'],
    ['Schinken-Käse-Baguette', 'X060060', 200, 'Schinkenbrötchen belegtes Brötchen'],
    ['Salami-Baguette', 'X060030', 200, 'Salamibrötchen belegtes Brötchen'],
    ['Tomate-Mozzarella-Baguette', 'X060160', 200, 'Mozzarellabrötchen belegtes Brötchen'],
    ['Ei-Baguette', 'X023310', 200, 'Eibrötchen belegtes Brötchen'],
    ['Backfischbrötchen', 'Y610712', 200, 'Fischbrötchen'],
    ['Matjesbrötchen', 'Y610512', 150, 'Fischbrötchen'],
  ]],
]

/**
 * Was laut Internetseite des Marktes frisch in der Backecke liegt (Stand Dezember 2026).
 * Nährwerte zu loser Ware nennen diese Märkte dort nicht, deshalb gelten die üblichen Werte der Sorte vom Bäcker.
 * [Name, Sorte aus BAKERY, Gramm je Stück]. Die Gewichte bei Lidl stammen aus einer Sortimentsliste von Lidl, sonst gilt das übliche Gewicht.
 */
export const FRESH: readonly (readonly [shop: string, list: readonly (readonly [name: string, like: string, grams?: number])[]])[] = [
  ['Kaufland', [
    ['Weizenbrötchen', 'Brötchen'], ['Rosenbrötchen', 'Kaiserbrötchen'], ['Bauernbrötchen', 'Mischbrötchen'], ['Weltmeisterbrötchen', 'Körnerbrötchen'], ['Dinkelvollkornbrötchen', 'Dinkelvollkornbrötchen'],
    ['Laugenbrezel', 'Laugenbrezel'], ['Buttercroissant', 'Croissant'], ['Franzbrötchen', 'Franzbrötchen'], ['Börek', 'Börek'],
  ]],
  ['Lidl', [
    ['Weizenbrötchen', 'Brötchen', 75], ['Kaiserbrötchen', 'Kaiserbrötchen', 65], ['Bauernbrötchen', 'Mischbrötchen'], ['Weltmeisterbrötchen', 'Körnerbrötchen', 80], ['Kürbiskernbrötchen', 'Kürbiskernbrötchen'],
    ['Dinkelbrötchen', 'Dinkelbrötchen'], ['Dinkelvollkornbrötchen', 'Dinkelvollkornbrötchen'], ['Vollkornbrötchen', 'Vollkornbrötchen'], ['Laugenbrezel', 'Laugenbrezel', 88], ['Laugenbrötchen', 'Laugenbrötchen'],
    ['Käse-Laugenstange', 'Käse-Laugenstange', 100], ['Buttercroissant', 'Croissant', 57], ['Nuss-Nougat-Croissant', 'Schokocroissant', 85], ['Schinken-Käse-Croissant', 'Schinken-Käse-Croissant', 95],
    ['Börekstange', 'Börek'], ['Franzbrötchen', 'Franzbrötchen'], ['Schokobrötchen', 'Schokobrötchen', 70], ['Apfeltasche', 'Apfeltasche'], ['Berliner', 'Berliner'],
  ]],
  ['Aldi', [
    ['Bäckerbrötchen', 'Brötchen'], ['Rosenbrötchen', 'Kaiserbrötchen'], ['Fitnessbrötchen', 'Körnerbrötchen'], ['Weltmeister-Chia-Brötchen', 'Körnerbrötchen'], ['Vollkornbrötchen', 'Vollkornbrötchen'],
    ['Käse-Laugenzopf', 'Käse-Laugenstange'], ['Buttercroissant', 'Croissant'], ['Nuss-Nougat-Croissant', 'Schokocroissant'], ['Berliner', 'Berliner'],
  ]],
]
