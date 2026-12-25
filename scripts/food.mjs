// Erzeugt die Essensbilder aus dem Paket @lobehub/fluent-emoji-3d (Microsoft Fluent Emoji, MIT).
// Aufruf: npm pack @lobehub/fluent-emoji-3d, entpacken, dann: node scripts/food.mjs <Ordner "package/assets">
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const FILES = {
  apple: '1f34e', pear: '1f350', orange: '1f34a', lemon: '1f34b', banana: '1f34c', melon: '1f349', grapes: '1f347', strawberry: '1f353', blueberry: '1fad0',
  cherry: '1f352', peach: '1f351', mango: '1f96d', pineapple: '1f34d', coconut: '1f965', kiwi: '1f95d', tomato: '1f345', avocado: '1f951', broccoli: '1f966',
  lettuce: '1f96c', cucumber: '1f952', pepper: '1fad1', corn: '1f33d', carrot: '1f955', olive: '1fad2', garlic: '1f9c4', onion: '1f9c5', potato: '1f954',
  mushroom: '1f344', beans: '1fad8', peanuts: '1f95c', chestnut: '1f330', croissant: '1f950', baguette: '1f956', bread: '1f35e', pretzel: '1f968', bagel: '1f96f',
  pancakes: '1f95e', waffle: '1f9c7', cheese: '1f9c0', chicken: '1f357', steak: '1f969', bacon: '1f953', burger: '1f354', fries: '1f35f', pizza: '1f355',
  hotdog: '1f32d', sandwich: '1f96a', taco: '1f32e', burrito: '1f32f', doner: '1f959', egg: '1f95a', friedegg: '1f373', pan: '1f958', pot: '1f372', bowl: '1f963',
  salad: '1f957', popcorn: '1f37f', butter: '1f9c8', salt: '1f9c2', bento: '1f371', rice: '1f35a', curry: '1f35b', ramen: '1f35c', spaghetti: '1f35d',
  sushi: '1f363', shrimp: '1f364', dumpling: '1f95f', icecream: '1f368', donut: '1f369', cookie: '1f36a', cake: '1f370', chocolate: '1f36b', candy: '1f36c',
  honey: '1f36f', milk: '1f95b', coffee: '2615', tea: '1f375', juice: '1f9c3', soda: '1f964', beer: '1f37a', wine: '1f377', water: '1f4a7', plate: '1f37d-fe0f',
  fish: '1f41f', jar: '1fad9', mate: '1f9c9', softeis: '1f366', bubbletea: '1f9cb', bell: '1f514', friends: '1f465', menu: '1f4cb', herb: '1f33f', heart: '2764-fe0f', wave: '1f44b', camera: '1f4f7', memo: '1f4dd',
  feather: '1fab6', balance: '2696-fe0f', muscle: '1f4aa', couch: '1f6cb-fe0f', shoe: '1f45f', bike: '1f6b2', weights: '1f3cb-fe0f', snail: '1f40c', turtle: '1f422', rabbit: '1f407', leopard: '1f406',
  fire: '1f525', trophy: '1f3c6', calendar: '1f4c5', target: '1f3af', sun: '2600-fe0f', moon: '1f319', cloud: '2601-fe0f',
}
const from = process.argv[2]
await mkdir('src/assets/food', { recursive: true })
await Promise.all(Object.entries(FILES).map(([name, code]) => sharp(join(from, `${code}.webp`)).resize(168, 168, { fit: 'contain', background: '#0000' })
  .webp({ quality: 78, alphaQuality: 85, effort: 6 }).toFile(`src/assets/food/${name}.webp`)))
console.log(`${Object.keys(FILES).length} Bilder`)
