import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dishCount, dishesAt, PLACE_PICTURES, pictureFor, toneOf } from '../../src/lib/places.ts'
import type { Favorite } from '../../src/lib/types.ts'

describe('Stammlokale', () => {
  it('findet zum Namen das passende Bild, sonst den Döner', () => {
    for (const [name, picture] of [['Dönerbude am Eck', 'doner'], ['Pizzeria Napoli', 'pizza'], ['Peters Burgerladen', 'cheeseburger'], ['Taverna Kreta', 'gyros'], ['Asia Wok', 'ramen'], ['Gasthaus zur Linde', 'schnitzel'],
      ['Kantine', 'bento'], ['Café Müller', 'coffee'], ['Bäckerei Schmidt', 'coffee'], ['Bei Heinz', 'doner'], ['', 'doner']]) expect(pictureFor(name), name).toBe(picture)
  })
  it('hat jedes Bild und zu jedem eine Farbe', () => {
    for (const { picture } of PLACE_PICTURES) {
      expect(existsSync(`src/assets/food/${picture}.webp`), picture).toBe(true)
      expect(picture).toMatch(/^[a-z]{1,40}$/)
      expect(toneOf(picture)).toBeTruthy()
    }
    expect(new Set(PLACE_PICTURES.map((p) => p.picture)).size).toBe(12)
    expect(toneOf('unbekannt')).toBe('red')
  })
  it('trennt Gerichte und Lieblinge ohne Lokal', () => {
    const list: Favorite[] = [{ id: '1', name: 'Döner', items: [], place_id: 'a' }, { id: '2', name: 'Müsli', items: [], place_id: null }, { id: '3', name: 'Von früher', items: [] }]
    expect(dishesAt(list, 'a').map((f) => f.id)).toEqual(['1'])
    expect(dishesAt(list, null).map((f) => f.id)).toEqual(['2', '3'])
    expect(dishesAt(undefined, null)).toEqual([])
    expect([0, 1, 4].map(dishCount)).toEqual(['Noch leer', '1 Gericht', '4 Gerichte'])
  })
})
