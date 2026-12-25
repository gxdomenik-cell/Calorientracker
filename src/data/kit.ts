import type { Values } from './drinks.ts'

/** Wie eine Zutat im Bild aussieht, gezeichnet in components/KitStage.tsx. */
export type Look = 'patty' | 'crispy' | 'chicken' | 'doner' | 'gyros' | 'falafel' | 'ham' | 'salami' | 'bacon' | 'tuna' | 'egg' | 'mince' | 'lettuce' | 'rocket' | 'spinach' | 'tomato' | 'cucumber' | 'pickle' | 'onion' | 'friedonion' | 'redcabbage' | 'cabbage'
  | 'corn' | 'olive' | 'pineapple' | 'pepper' | 'jalapeno' | 'mushroom' | 'feta' | 'mozzarella' | 'cheddar' | 'gouda' | 'blue' | 'parmesan' | 'fries' | 'halloumi' | 'avocado' | 'ketchup' | 'mayo' | 'mustard' | 'bbq' | 'hot' | 'herbs' | 'garlic' | 'honey' | 'tomatosauce' | 'oil'
/** [Name, Eintrag, Gramm je Portion, Aussehen, Bild]. Ein Strichcode statt des Eintrags steht in TYPICAL_PARTS. */
export type Part = readonly [name: string, code: string, grams: number, look: Look, picture: string]
/** factor: So viel mehr Belag passt darauf. */
export interface Base { name: string; code: string | null; grams: number; form: 'pocket' | 'wrap' | 'tray' | 'bun' | 'salad' | 'pizza' | 'sub' | 'longsub'; tone?: 'dark' | 'brioche'; factor?: number }
export interface Kit { id: string; name: string; picture: string; bases: readonly Base[]; groups: readonly (readonly [title: string, parts: readonly Part[]])[]; start: readonly string[] }

const SALAD: Part = ['Eisbergsalat', 'G103100', 30, 'lettuce', 'lettuce'], TOMATO: Part = ['Tomate', 'G561100', 35, 'tomato', 'tomato'], CUCUMBER: Part = ['Gurke', 'G520100', 35, 'cucumber', 'cucumber'], ONION: Part = ['Zwiebeln', 'G480100', 15, 'onion', 'onion']
const JALAPENO: Part = ['Jalapeños', '20484804', 15, 'jalapeno', 'jalapenos'], PICKLE: Part = ['Gewürzgurke', 'G520802', 15, 'pickle', 'gurkenscheiben'], FRIED: Part = ['Röstzwiebeln', '4337256119818', 10, 'friedonion', 'roestzwiebeln']
const CORN: Part = ['Mais', 'G570902', 30, 'corn', 'corn'], OLIVES: Part = ['Oliven', 'H510802', 20, 'olive', 'olive'], PEPPER: Part = ['Paprika', 'G543100', 30, 'pepper', 'pepper']
const KETCHUP: Part = ['Ketchup', 'R141100', 15, 'ketchup', 'ketchup'], MAYO: Part = ['Mayo', 'Q991000', 15, 'mayo', 'mayo'], BBQ: Part = ['BBQ-Soße', 'X384143', 20, 'bbq', 'bbqsosse'], HOT: Part = ['Scharfe Soße', 'R146100', 10, 'hot', 'scharf']
const HERBS: Part = ['Kräutersoße', 'X3A9020', 40, 'herbs', 'kraeutersosse'], GARLIC: Part = ['Tsatsiki', 'X476512', 40, 'garlic', 'knoblauchsosse'], AIOLI: Part = ['Aioli', 'X344260', 20, 'mayo', 'knoblauchsosse']
const CHEDDAR: Part = ['Cheddar', 'M303700', 20, 'cheddar', 'kaesescheibe'], GOUDA: Part = ['Gouda', 'M402600', 25, 'gouda', 'cheese'], BACON: Part = ['Bacon', 'W415000', 15, 'bacon', 'bacon']

export const KITS: readonly Kit[] = [
  { id: 'doener', name: 'Döner', picture: 'doner', start: ['Hähnchen', 'Eisbergsalat', 'Tomate', 'Rotkohl', 'Kräutersoße'],
    bases: [{ name: 'Fladenbrot', code: 'B782100', grams: 130, form: 'pocket' }, { name: 'Dürüm', code: 'B783012', grams: 110, form: 'wrap' }, { name: 'Box mit Pommes', code: 'X654042', grams: 150, form: 'tray' }],
    groups: [
      ['Fleisch & mehr', [['Hähnchen', 'V422072', 120, 'doner', 'doenerfleisch'], ['Gyros', 'Y384112', 120, 'gyros', 'gyros'], ['Falafel', 'Y9A1050', 100, 'falafel', 'falafel'], ['Halloumi', 'M524572', 80, 'halloumi', 'feta'], ['Hackfleisch', 'U020182', 100, 'mince', 'patty']]],
      ['Salat', [SALAD, TOMATO, CUCUMBER, ONION, ['Rotkohl', 'G341100', 35, 'redcabbage', 'rotkohl'], ['Weißkohl', 'G342100', 35, 'cabbage', 'krautsalat'], CORN, JALAPENO]],
      ['Soße', [HERBS, GARLIC, HOT, AIOLI]],
      ['Extras', [['Feta', 'M012200', 40, 'feta', 'feta'], ['Pommes', 'X654042', 60, 'fries', 'fries']]],
    ] },
  { id: 'burger', name: 'Burger', picture: 'cheeseburger', start: ['Rindfleisch', 'Cheddar', 'Eisbergsalat', 'Tomate', 'Ketchup'],
    bases: [{ name: 'Burger-Brötchen', code: '21169779', grams: 75, form: 'bun' }, { name: 'Brioche', code: '4311501497128', grams: 63, form: 'bun', tone: 'brioche' }, { name: 'Ohne Brötchen', code: null, grams: 0, form: 'salad' }],
    groups: [
      ['Patty', [['Rindfleisch', 'Y036610', 120, 'patty', 'patty'], ['Hähnchen knusprig', 'Y5A1000', 120, 'crispy', 'nuggets'], ['Pute', 'Y036410', 120, 'chicken', 'haehnchenstreifen'], ['Tofu', 'X572412', 100, 'halloumi', 'feta'], ['Gemüse-Bratling', 'X5A1050', 100, 'falafel', 'falafel']]],
      ['Käse & Extras', [CHEDDAR, ['Schmelzkäse', 'M771600', 20, 'gouda', 'cheese'], BACON, ['Spiegelei', 'Y710142', 55, 'egg', 'friedegg'], FRIED, ['Avocado', 'F502100', 40, 'avocado', 'avocado']]],
      ['Salat', [['Eisbergsalat', 'G103100', 15, 'lettuce', 'lettuce'], TOMATO, PICKLE, ONION, JALAPENO, ['Pilze gebraten', 'K701182', 30, 'mushroom', 'champignon'], ['Rucola', 'G130100', 10, 'rocket', 'herb']]],
      ['Soße', [KETCHUP, MAYO, ['Senf', 'R132000', 10, 'mustard', 'senf'], BBQ, ['Burgersoße', 'Q999000', 20, 'honey', 'honigsenf']]],
    ] },
  { id: 'pizza', name: 'Pizza', picture: 'pizza', start: ['Tomatensoße', 'Mozzarella', 'Salami'],
    bases: [{ name: 'Normal, 30 cm', code: 'D079062', grams: 230, form: 'pizza' }, { name: 'Klein, 26 cm', code: 'D079062', grams: 170, form: 'pizza', factor: 0.75 }, { name: 'Groß, 36 cm', code: 'D079062', grams: 330, form: 'pizza', factor: 1.44 }],
    groups: [
      ['Soße & Käse', [['Tomatensoße', 'X331353', 80, 'tomatosauce', 'tomatensosse'], ['Mozzarella', 'M032100', 100, 'mozzarella', 'mozzarella'], ['Gouda', 'M402600', 60, 'gouda', 'cheese'], ['Gorgonzola', 'M5B1600', 40, 'blue', 'feta'], ['Parmesan', 'M306400', 15, 'parmesan', 'cheese'], ['Feta', 'M012200', 50, 'feta', 'feta']]],
      ['Fleisch & Fisch', [['Salami', 'W140000', 40, 'salami', 'salami'], ['Schinken', 'W424000', 60, 'ham', 'schinken'], ['Dönerfleisch', 'V422072', 80, 'doner', 'doenerfleisch'], ['Hackfleisch', 'U020182', 70, 'mince', 'patty'], ['Hähnchen', 'V416172', 70, 'chicken', 'haehnchenstreifen'], ['Thunfisch', 'T121902', 60, 'tuna', 'fish'], ['Speck', 'W415000', 30, 'bacon', 'bacon'], ['Ei', 'Y710142', 55, 'egg', 'friedegg']]],
      ['Gemüse', [['Champignons', 'K701100', 50, 'mushroom', 'champignon'], PEPPER, ONION, ['Mais', 'G570902', 40, 'corn', 'corn'], OLIVES, ['Ananas', 'F501902', 60, 'pineapple', 'pineapple'], ['Tomaten', 'G561100', 50, 'tomato', 'tomato'], ['Rucola', 'G130100', 20, 'rocket', 'herb'], ['Spinat', 'G211100', 50, 'spinach', 'lettuce'], JALAPENO]],
      ['Obendrauf', [['Olivenöl', 'Q120000', 5, 'oil', 'olive'], ['BBQ-Soße', 'X384143', 30, 'bbq', 'bbqsosse'], HOT]],
    ] },
  { id: 'sub', name: 'Sub', picture: 'subbrot', start: ['Hähnchenbrust', 'Cheddar', 'Eisbergsalat', 'Tomate', 'Honig-Senf'],
    bases: [{ name: 'Hell, 15 cm', code: 'B781200', grams: 80, form: 'sub' }, { name: 'Hell, 30 cm', code: 'B781200', grams: 160, form: 'longsub', factor: 2 }, { name: 'Vollkorn, 15 cm', code: 'B781500', grams: 80, form: 'sub', tone: 'dark' }, { name: 'Vollkorn, 30 cm', code: 'B781500', grams: 160, form: 'longsub', tone: 'dark', factor: 2 }],
    groups: [
      ['Fleisch & mehr', [['Hähnchenbrust', 'V416172', 70, 'chicken', 'haehnchenstreifen'], ['Putenbrust', 'V486172', 60, 'ham', 'schinken'], ['Schinken', 'W424000', 60, 'ham', 'schinken'], ['Salami', 'W140000', 35, 'salami', 'salami'], ['Thunfisch', 'T121902', 70, 'tuna', 'fish'], BACON, ['Falafel', 'Y9A1050', 80, 'falafel', 'falafel']]],
      ['Käse', [CHEDDAR, GOUDA, ['Mozzarella', 'M032100', 30, 'mozzarella', 'mozzarella'], ['Feta', 'M012200', 30, 'feta', 'feta']]],
      ['Salat', [['Eisbergsalat', 'G103100', 20, 'lettuce', 'lettuce'], TOMATO, CUCUMBER, ONION, PEPPER, PICKLE, OLIVES, JALAPENO, ['Spinat', 'G211100', 15, 'spinach', 'lettuce'], ['Avocado', 'F502100', 40, 'avocado', 'avocado']]],
      ['Soße', [['Honig-Senf', 'X3A8020', 20, 'honey', 'honigsenf'], BBQ, MAYO, ['Joghurtsoße', 'X357340', 20, 'garlic', 'knoblauchsosse'], AIOLI, HOT, KETCHUP]],
    ] },
]

/** Typische Produkte für Zutaten, die der Lebensmittelliste fehlen (Open Food Facts, ODbL), je 100 g. */
export const TYPICAL_PARTS: Readonly<Record<string, Values>> = {
  '21169779': [293, 9, 51, 5.3, 6.6, 3.2, 0.5, 0.98], // Burger Buns Sesam
  '4311501497128': [306, 9.4, 52, 7.6, 8.7, 4, 3.2, 1.1], // Brioche Burger Buns
  '20484804': [12, 0.6, 1.6, 0.1, 0.3, 0.9, 0.1, 2], // Jalapeños
  '4337256119818': [590, 6, 40, 44, 9, 2.4, 21, 1.2], // Röstzwiebeln
}
