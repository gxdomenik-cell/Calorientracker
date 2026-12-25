/**
 * Was es am Imbiss gibt, mit dem Eintrag im Bundeslebensmittelschlüssel. Ein Strichcode meint ein typisches Produkt aus TYPICAL_SNACKS.
 * [Name, Eintrag, Größen in Gramm, andere Namen]. Die erste Größe gilt zuerst. Alle Größen sind übliche Werte und lassen sich beim Eintragen ändern.
 */
import type { SizeInput } from '../lib/pieces.ts'
import type { Values } from './drinks.ts'

export type Snack = readonly [name: string, code: string, sizes: readonly SizeInput[], also?: string]
export const SNACKS: readonly (readonly [title: string, list: readonly Snack[]])[] = [
  ['Döner & Co.', [
    ['Döner', 'Y921062', [[350, 'normal'], [450, 'groß'], [220, 'klein']], 'Kebab Döner Kebap Fleisch Kalb Rind Dönertasche'],
    ['Hähnchendöner', 'Y921162', [[350, 'normal'], [450, 'groß'], [220, 'klein']], 'Chicken Döner Geflügel Kebab'],
    ['Vegetarischer Döner', 'Y9A1040', [[350, 'normal'], [450, 'groß']], 'Veggie Döner Schafskäse Kebab'],
    ['Falafel im Brot', 'Y9A1060', [[300, 'normal'], [400, 'groß']], 'Falafeltasche Falafel Döner vegan'],
    ['Lahmacun', 'Y9A1070', [180], 'Türkische Pizza'],
    ['Lahmacun mit Salat', 'Y9A1090', [320], 'Türkische Pizza Sauce'],
    ['Lahmacun mit Fleisch', 'Y9A1080', [400], 'Türkische Pizza Dönerfleisch'],
    ['Gyros', 'Y384112', [[200, 'Portion'], [300, 'groß']], 'Gyrosteller Grieche'],
    ['Falafel', 'Y9A1050', [[20, '1 Stück'], [100, '5 Stück']], 'Kichererbsenbällchen'],
  ]],
  ['Burger', [
    ['Hamburger', 'Y911060', [[110, 'klein'], [220, 'groß']], 'Burger Beef'],
    ['Cheeseburger', 'Y911160', [[120, 'klein'], [240, 'groß']], 'Käseburger'],
    ['Doppel-Cheeseburger', 'Y911260', [165], 'Double Cheeseburger doppelter'],
    ['Doppelburger', 'Y911360', [215], 'Doppeldecker Double Burger'],
    ['Chickenburger', 'Y9A1000', [180], 'Hähnchenburger Chicken Burger'],
    ['Fischburger', 'Y9A1010', [140], 'Fishburger'],
    ['Veggieburger', 'Y9A1030', [200], 'Veganer Burger Tofuburger vegetarisch'],
  ]],
  ['Wurst & Fleisch', [
    ['Currywurst', 'Y943032', [[180, 'normal'], [300, 'doppelt']], 'Curry Wurst'],
    ['Currywurst mit Pommes', 'Y944062', [[400, 'normal'], [550, 'groß']], 'Curry Wurst Pommes Manta Platte'],
    ['Currywurst mit Brötchen', 'Y943062', [250], 'Curry Wurst'],
    ['Bratwurst im Brötchen', 'Y942062', [170], 'Bratwurstbrötchen Bratwurstsemmel'],
    ['Rostbratwurst im Brötchen', 'Y945062', [170], 'Thüringer Nürnberger Rostbratwurst Bratwurst'],
    ['Bockwurst mit Brötchen', 'Y913062', [180], 'Heiße Wurst'],
    ['Hotdog', 'Y021512', [140], 'Hot Dog'],
    ['Leberkäsbrötchen', 'X041910', [160], 'Leberkässemmel Leberkäs Fleischkäse Fleischkäsebrötchen Leberkäsweck'],
    ['Schnitzel mit Panade', 'Y332132', [[160, 'normal'], [250, 'groß']], 'Schweineschnitzel paniert Wiener Art'],
    ['Halbes Hähnchen', 'Y560322', [350], 'Brathähnchen Hendl Broiler Gockel'],
    ['Chicken Wings', 'V417172', [[30, '1 Stück'], [180, '6 Stück']], 'Hähnchenflügel Flügel'],
    ['Chicken Nuggets', '4250241209724', [[110, '6 Stück'], [165, '9 Stück'], [18, '1 Stück']], 'Hähnchennuggets Nuggets'],
    ['Schaschlik mit Pommes', 'Y946162', [400], 'Fleischspieß Spieß'],
  ]],
  ['Pommes & Beilagen', [
    ['Pommes', 'X654042', [[150, 'mittel'], [220, 'groß'], [100, 'klein']], 'Pommes frites Fritten Fries'],
    ['Pommes mit Ketchup', 'Y910030', [[180, 'mittel'], [260, 'groß'], [120, 'klein']], 'Pommes rot Fritten'],
    ['Pommes mit Mayo', 'Y910060', [[180, 'mittel'], [260, 'groß'], [120, 'klein']], 'Pommes weiß Mayonnaise Fritten'],
    ['Kroketten', 'X652912', [150], 'Kartoffelkroketten'],
    ['Zwiebelringe', 'X548812', [100], 'Onion Rings'],
    ['Kartoffelpuffer', 'X655112', [250], 'Reibekuchen Reiberdatschi mit Apfelmus'],
    ['Krautsalat', 'X238310', [120], 'Weißkrautsalat Coleslaw'],
    ['Kartoffelsalat', 'X1A2020', [200], 'mit Mayo Mayonnaise'],
  ]],
  ['Pizza', [
    ['Pizza Margherita', 'X912033', [[420, 'ganz'], [210, 'halb'], [105, 'Stück']], 'Käsepizza'],
    ['Pizza Salami', 'X914133', [[450, 'ganz'], [225, 'halb'], [112, 'Stück']], 'Salame'],
    ['Pizza Schinken', 'X912412', [[450, 'ganz'], [225, 'halb'], [112, 'Stück']], 'Prosciutto'],
    ['Pizza Hawaii', 'X9A5010', [[470, 'ganz'], [235, 'halb'], [117, 'Stück']], 'Ananas'],
    ['Pizza Funghi', 'X912133', [[450, 'ganz'], [225, 'halb'], [112, 'Stück']], 'Pilze Champignons'],
    ['Pizza Tonno', 'X915233', [[470, 'ganz'], [235, 'halb'], [117, 'Stück']], 'Thunfisch'],
    ['Pizza Spezial', 'X9A5020', [[480, 'ganz'], [240, 'halb'], [120, 'Stück']], 'Speciale'],
    ['Pizza Quattro Formaggi', 'X912233', [[430, 'ganz'], [215, 'halb'], [107, 'Stück']], 'Vier Käse'],
    ['Flammkuchen', 'X934412', [300], 'Elsässer'],
  ]],
  ['Fisch, Asia & mehr', [
    ['Fischbrötchen Matjes', 'Y610512', [150], 'Matjesbrötchen Fischsemmel'],
    ['Backfischbrötchen', 'Y610712', [200], 'Backfisch Fischbrötchen'],
    ['Fish and Chips', 'Y693932', [350], 'Backfisch mit Pommes'],
    ['Fischstäbchen', 'Y695112', [[90, '3 Stück'], [150, '5 Stück']], 'Fish Fingers'],
    ['Calamares', 'Y686132', [150], 'Tintenfischringe Calamari'],
    ['Sushi mit Lachs', 'Y627112', [[180, '6 Stück'], [30, '1 Stück'], [360, '12 Stück']], 'Maki Nigiri'],
    ['Gebratene Nudeln', 'X891212', [400], 'Bami Goreng Bratnudeln Asia Nudeln Hähnchen'],
    ['Gebratener Reis', 'X891133', [400], 'Nasi Goreng Bratreis Asia'],
    ['Frühlingsrollen', 'X9A3030', [[90, '1 große'], [80, '4 kleine']], 'Frühlingsrolle'],
    ['Burrito mit Fleisch', 'X9A4000', [300], 'Burrito Rind Hackfleisch Wrap'],
    ['Burrito mit Gemüse', 'X9A4010', [300], 'Burrito vegetarisch Wrap'],
  ]],
]

/** Typische Produkte für Sorten, die der Lebensmittelliste fehlen (Open Food Facts, ODbL), je 100 g. */
export const TYPICAL_SNACKS: Readonly<Record<string, Values>> = {
  '4250241209724': [263, 14, 26, 11, 0.5, 1.8, 1.3, 0.97], // Chicken Nuggets Classic
}
