import { afterEach, describe, expect, it, vi } from 'vitest'
import { createConfirmer, expandUpcE, normalizeBarcode, validCheckDigit } from '../../src/lib/barcode.ts'
import { cropOf, inside, viewOf } from '../../src/lib/crop.ts'
import { entriesToCsv } from '../../src/lib/csv.ts'
import { addDays, addMonths, berlin, dayTitle, fromBerlin, monthDays, suggestMeal, weekdayShort, weekStart } from '../../src/lib/dates.ts'
import { grams, int, parseNumber, plain } from '../../src/lib/format.ts'
import { average, sumByDay } from '../../src/lib/history.ts'
import { ballOf, layout, neck, newDrops, shape, step } from '../../src/lib/liquid.ts'
import { defaultName, EMPTY, groupEntries, iconFor, looksWrong, portion, shares, total, pieceOf, whole } from '../../src/lib/nutrition.ts'
import type { Entry } from '../../src/lib/types.ts'
import { streak } from '../../src/lib/streak.ts'
import { niceMax } from '../../src/views/History.tsx'
import { entry } from '../../e2e/mock.ts'
import { readFileSync } from 'node:fs'
import { buildCatalog } from '../../demo/catalog.ts'
import { arrange } from '../../src/lib/find.ts'
import type { OffProduct } from '../../src/lib/api.ts'
import type { Food } from '../../src/lib/types.ts'

describe('Marken und Lebensmittel', () => {
  const foods = (...names: string[]) => names.map((name) => ({ name }) as Food)
  const products = (...list: [name: string, brand: string | null][]) => list.map(([name, brand]) => ({ name, brand }) as OffProduct)
  it('stellt nach vorn, was gemeint ist', () => {
    // Milka ist keine Milch
    expect(arrange('Milka', foods('Milch', 'Milchreis'), products(['Alpenmilch', 'Milka']))).toEqual({ foods: [], brandsFirst: true })
    expect(arrange('mil', foods('Milch'), products(['Alpenmilch', 'Milka']))).toMatchObject({ brandsFirst: true, foods: [{ name: 'Milch' }] })
    expect(arrange('milka schokolade', foods('Schokolade'), products(['Alpenmilch', 'Milka']))).toMatchObject({ brandsFirst: true, foods: [{ name: 'Schokolade' }] })
    expect(arrange('Skyr', foods('Skyr'), products(['Skyr', 'Danone'])).brandsFirst).toBe(false)
    expect(arrange('Toffifee', foods('Toffee'), products(['Toffifee', 'Storck']))).toEqual({ foods: [], brandsFirst: true })
  })
  it('lässt Grundnahrungsmittel stehen, auch bei Tippfehlern und Alltagswörtern', () => {
    expect(arrange('Nudeln', foods('Teigwaren'), products(['Nudeln', 'Barilla']))).toMatchObject({ brandsFirst: false, foods: [{ name: 'Teigwaren' }] })
    expect(arrange('Bananne', foods('Banane'), products(['Banane', 'Chiquita']))).toMatchObject({ brandsFirst: false, foods: [{ name: 'Banane' }] })
    expect(arrange('Reis', foods('Reis'), [])).toMatchObject({ brandsFirst: false, foods: [{ name: 'Reis' }] })
  })
  it('sucht in der Testversion wie in der echten App', () => {
    const { search: find, find: byCode } = buildCatalog(readFileSync(new URL('../../data/products.tsv', import.meta.url), 'utf8'))
    expect(byCode('7622210449283')?.name).toContain('Prince')
    expect(byCode('4006381333931')).toBeNull()
    expect(find('Milka').slice(0, 3).map((p) => p.brand)).toEqual(['Milka', 'Milka', 'Milka'])
    expect(find('Milka Alpenmilch')[0].name).toBe('Milka Alpenmilch')
    expect(find('Milca')[0].brand).toBe('Milka')
    expect(find('Nutela')[0].name).toContain('Nutella')
    expect(find('xqzw')).toEqual([])
  })
})

afterEach(() => { vi.useRealTimers() })

describe('Portionen und Summen', () => {
  it('rechnet 60 g Haferflocken aus den Werten je 100 g', () => {
    expect(portion(348, 60)).toBeCloseTo(208.8)
    expect(portion(13.22, 60)).toBeCloseTo(7.932)
  })
  it('macht aus unbekannt nie 0', () => {
    expect(portion(null, 60)).toBeNull()
    expect(grams(total([null, null]))).toBe('k. A.')
    expect(grams(total([null, 61.7]))).toBe('mind. 62\u00a0g')
    expect(grams(total([0, 0]))).toBe('0\u00a0g')
    expect(grams(total([]))).toBe('0\u00a0g')
  })
  it('rundet erst bei der Anzeige', () => {
    const t = total([0.4, 0.4, 0.4])
    expect(t.value).toBeCloseTo(1.2)
    expect(int(t.value)).toBe('1')
    expect(int(1430)).toBe('1.430')
  })
  it('warnt bei unstimmigen Kalorien, aber nicht bei echten Lebensmitteln', () => {
    const v = (kcal: number | null, protein: number | null, carbs: number | null, fat: number | null, fiber: number | null = null) => looksWrong({ ...EMPTY, kcal, protein, carbs, fat, fiber })
    expect(v(500, 5, 10, 1)).toBe(true)
    expect(v(348, 13.22, 53.3, 6.65, 10)).toBe(false)
    expect(v(900, 0, 0, 100)).toBe(false)
    expect(v(20, 1, 3, 0)).toBe(false)
    expect(v(500, null, 10, 1)).toBe(false)
  })
})

describe('Zahlen eingeben', () => {
  it.each([['12,5', 12.5], ['12.5', 12.5], ['2.500', 2500], ['1.234,5', 1234.5], ['0.500', 0.5], [' 60 ', 60], ['60,', 60], [',5', 0.5]])('%s', (text, n) => expect(parseNumber(text)).toBe(n))
  it.each(['', 'abc', '1,2,3', '-5', ',', '1.2.3'])('lehnt „%s“ ab', (text) => expect(parseNumber(text)).toBeNull())
  it('zeigt Dezimalkomma', () => { expect(plain(12.5)).toBe('12,5'); expect(parseNumber(plain(1234.5))).toBe(1234.5) })
})

describe('Datum in Berlin', () => {
  it('ordnet spät abends dem richtigen Tag zu', () => {
    expect(berlin('2026-07-01T22:30:00Z')).toEqual({ day: '2026-07-02', time: '00:30' })
    expect(berlin('2026-12-31T22:59:00Z')).toEqual({ day: '2026-12-31', time: '23:59' })
    expect(berlin('2026-12-31T23:00:00Z')).toEqual({ day: '2027-01-01', time: '00:00' })
  })
  it('rechnet auch an den Tagen der Zeitumstellung hin und zurück', () => {
    for (const day of ['2026-03-28', '2026-03-29', '2026-10-24', '2026-10-25', '2026-12-22'])
      for (const time of ['00:00', '01:30', '04:00', '12:45', '23:59']) expect(berlin(fromBerlin(day, time))).toEqual({ day, time })
    expect(fromBerlin('2026-07-01', '12:00')).toBe('2026-07-01T10:00:00.000Z')
    expect(fromBerlin('2026-12-01', '12:00')).toBe('2026-12-01T11:00:00.000Z')
  })
  it('kennt Wochen und Monate', () => {
    expect(weekStart('2026-12-22')).toBe('2026-12-21')
    expect(weekStart('2026-12-27')).toBe('2026-12-21')
    expect(weekStart('2027-01-01')).toBe('2026-12-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(monthDays('2028-02-10')).toHaveLength(29)
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01')
    expect(weekdayShort('2026-12-22')).toBe('Di')
    expect(dayTitle('2026-12-22', '2026-12-22')).toBe('Heute')
    expect(dayTitle('2026-12-21', '2026-12-22')).toBe('Gestern')
    expect(dayTitle('2026-12-01', '2026-12-22')).toBe('Di., 1. Dezember')
  })
  it.each([['05:00', 'fruehstueck'], ['10:00', 'fruehstueck'], ['10:30', 'snack'], ['11:30', 'mittag'], ['14:30', 'mittag'], ['16:00', 'snack'], ['17:30', 'abend'], ['21:00', 'abend'], ['21:01', 'snack']])(
    'schlägt um %s %s vor', (time, meal) => expect(suggestMeal(time)).toBe(meal))
})

describe('Barcodes', () => {
  it('prüft die Prüfziffer', () => {
    expect(validCheckDigit('4006381333931')).toBe(true)
    expect(validCheckDigit('4006381333932')).toBe(false)
    expect(validCheckDigit('96385074')).toBe(true)
  })
  it('vereinheitlicht UPC auf 13 Stellen', () => {
    expect(normalizeBarcode('036000291452')).toBe('0036000291452')
    expect(expandUpcE('04252614')).toBe('042100005264')
    expect(normalizeBarcode('04252614', 'upc_e')).toBe('0042100005264')
    expect(normalizeBarcode('4006 3813 3393 1')).toBe('4006381333931')
    expect(normalizeBarcode('123')).toBeNull()
  })
  it('braucht zwei gleiche Lesungen hintereinander', () => {
    const read = createConfirmer()
    expect(read('4006381333931', 'ean_13')).toBeNull()
    expect(read('96385074', 'ean_8')).toBeNull()
    expect(read('4006381333931', 'ean_13')).toBeNull()
    expect(read('4006381333932', 'ean_13')).toBeNull()
    expect(read('4006381333931', 'ean_13')).toBe('4006381333931')
  })
})

describe('Mahlzeiten', () => {
  const day = '2026-12-22'
  const three = ['Reis', 'Lachs', 'Avocado'].map((name, i) => entry({ day, name, time: '12:45', kcal: [256, 270.4, 100.3][i], group: 'g', groupName: 'Lachs-Bowl', meal: 'mittag', icon: 'fish' }))
  it('zeigt drei Zutaten als einen Eintrag mit richtiger Summe', () => {
    const groups = groupEntries([...three, entry({ day, name: 'Apfel', time: '10:00', kcal: 60 })])
    expect(groups.map((g) => g.name)).toEqual(['Apfel', 'Lachs-Bowl'])
    expect(groups[1].entries).toHaveLength(3)
    expect(groups[1].kcal).toBeCloseTo(626.7)
  })
  it('teilt die Kalorien auf die Nährstoffe auf, Unbekanntes bleibt offen', () => {
    expect(shares(400, { protein: 25, carbs: 50, fat: 0 })).toEqual({ protein: 0.25, carbs: 0.5, fat: 0 })
    const s = shares(100, { protein: 10, carbs: 20, fat: 10 })
    expect(s.protein + s.carbs + s.fat).toBeCloseTo(1)
    expect(shares(0, { protein: 0, carbs: 0, fat: 0 })).toEqual({ protein: 0, carbs: 0, fat: 0 })
  })
  it('zählt die Serie, auch wenn heute noch nichts eingetragen ist', () => {
    const days = ['2026-12-21', '2026-12-20', '2026-12-19', '2026-12-10', '2026-12-09', '2026-12-08', '2026-12-07']
    expect(streak(days, '2026-12-22')).toEqual({ current: 3, best: 4 })
    expect(streak(['2026-12-22', ...days], '2026-12-22')).toEqual({ current: 4, best: 4 })
    expect(streak(days, '2026-12-23')).toEqual({ current: 0, best: 4 })
    expect(streak([], '2026-12-23')).toEqual({ current: 0, best: 0 })
  })
  it('schlägt Namen und Symbole vor', () => {
    expect(defaultName([{ name: 'Hafer Flocken' }])).toBe('Hafer Flocken')
    expect(defaultName([{ name: 'Reis poliert, gekocht' }, { name: 'Lachs, roh' }])).toBe('Reis poliert & Lachs')
    expect(iconFor([{ source: 'bls', source_ref: 'T410111', unit: 'g' }])).toBe('fish')
    expect(iconFor([{ source: 'product', source_ref: '1', unit: 'ml' }])).toBe('drink')
  })
})

describe('Verlauf', () => {
  it('mittelt nur Tage mit Einträgen und kennzeichnet Lücken', () => {
    const days = sumByDay([
      entry({ day: '2026-12-01', name: 'a', time: '08:00', kcal: 1000, protein: 50 }), entry({ day: '2026-12-01', name: 'b', time: '12:00', kcal: 1000, protein: 30 }),
      entry({ day: '2026-12-05', name: 'c', time: '08:00', kcal: 1500, protein: null }), entry({ day: '2026-12-06', name: 'd', time: '08:00', kcal: 1500, protein: 40 })])
    expect(days.map((d) => d.kcal)).toEqual([2000, 1500, 1500])
    expect(average(days, 'protein')).toEqual({ value: 60, missing: true, known: true })
  })
  it('wählt eine runde Obergrenze', () => { expect([0, 480, 2500, 2501, 4200].map(niceMax)).toEqual([500, 500, 2500, 3000, 5000]) })
})

describe('CSV', () => {
  it('schreibt Semikolon, Dezimalkomma und lässt Unbekanntes leer', () => {
    const e: Entry = { ...entry({ day: '2026-12-22', name: 'Müsli; "Beere"', time: '08:10', kcal: 208.8, protein: null, carbs: 31.98, meal: 'fruehstueck' }), amount: 60, sugar_100: 1.5, group_name: '=1+1' }
    const text = entriesToCsv([e])
    expect(text.charCodeAt(0)).toBe(0xfeff)
    const [head, row] = text.slice(1).trimEnd().split('\r\n')
    expect(head.split(';')).toHaveLength(16)
    expect(row).toBe('2026-12-22;08:10;Frühstück;\'=1+1;"Müsli; ""Beere""";60;g;208,8;;31,98;0;0,9;;;;BLS')
  })
})

describe('Flüssige Knöpfe', () => {
  const { spots } = layout(13, 390, 844, 287)
  const run = (drops: ReturnType<typeof newDrops>, open: boolean, seconds: number, hot = -1) => {
    for (let t = 0; t < seconds; t += 1 / 60) if (step(drops, open, hot, 1 / 60)) return t
    return Infinity
  }
  it('steigen auf, kommen zur Ruhe und fließen vollständig zurück', () => {
    const drops = newDrops(13)
    expect(run(drops, true, 3)).toBeLessThan(1.2)
    expect(drops.map((d, i) => ballOf(d, spots[i]))).toEqual(spots.map((s) => ({ ...s, r: 30 })))
    // Oben hängt kein Tropfen mehr am anderen
    expect(shape(drops, spots).match(/C/g)).toBeNull()
    expect(run(drops, false, 3)).toBeLessThan(0.8)
    expect(drops.every((d) => d.p === 0 && d.v === 0)).toBe(true)
  })
  it('hängen unterwegs zusammen und zeichnen nie ungültige Zahlen', () => {
    for (const fps of [15, 30, 60, 120]) {
      const drops = newDrops(13)
      let joined = 0
      for (let i = 0; i < fps * 3; i++) {
        step(drops, i < fps * 1.5, i % 7 === 0 ? 2 : -1, Math.min(0.032, 1 / fps))
        const path = shape(drops, spots)
        expect(path).not.toMatch(/NaN|Infinity/)
        if (path.includes('C')) joined++
      }
      expect(joined).toBeGreaterThan(2)
    }
  })
  it('stehen auf jedem Bildschirm ganz im Bild und überdecken sich nicht', () => {
    for (const [width, height, button] of [[390, 844, 287], [390, 844, 314], [320, 568, 279], [430, 932, 330], [844, 390, 514], [820, 1180, 502]]) {
      const { spots, cell } = layout(13, width, height, button)
      for (const [i, { x, y }] of spots.entries()) {
        expect(button + x - cell / 2).toBeGreaterThanOrEqual(0)
        expect(button + x + cell / 2).toBeLessThanOrEqual(width)
        // Der Knopf selbst sitzt bis zu 65 über dem unteren Rand
        expect(y + 30 + 65).toBeLessThan(height)
        for (const other of spots.slice(i + 1)) expect(Math.hypot(other.x - x, other.y - y)).toBeGreaterThan(78)
      }
    }
  })
  it('lassen den Hals mit dem Abstand dünner werden und dann reißen', () => {
    const width = (d: number) => Math.abs(Number(neck({ x: 0, y: 0, r: 16 }, { x: 0, y: d, r: 16 }).match(/^M([\d.-]+)/)?.[1] ?? 0))
    expect(width(34)).toBeGreaterThan(width(45))
    expect(width(45)).toBeGreaterThan(width(60))
    expect(neck({ x: 0, y: 0, r: 16 }, { x: 0, y: 80, r: 16 })).toBe('')
    expect(neck({ x: 0, y: 0, r: 30 }, { x: 0, y: 5, r: 14 })).toBe('')
  })
})

describe('Ausschnitt der Kamera', () => {
  const screen = { x: 0, y: 0, width: 390, height: 844 }
  it('findet den Teil des Bilds hinter dem Rahmen', () => {
    // Hochkantbild 1440 × 1920 füllt 390 × 844: Seiten fallen weg, die Höhe passt
    const frame = { width: 1440, height: 1920 }
    const all = cropOf(frame, screen, screen)
    expect(all).toMatchObject({ y: 0, height: 1920 })
    expect(all.width / all.height).toBeCloseTo(390 / 844, 2)
    expect(all.x + all.width / 2).toBeCloseTo(720, 0)
    const small = cropOf(frame, screen, { x: 65, y: 284, width: 260, height: 140 })
    expect(small.width / small.height).toBeCloseTo(260 / 140, 1)
    expect(small.width).toBeLessThan(600)
    expect(small.y).toBe(Math.floor((284 / 844) * 1920))
  })
  it('zeigt vergrößert einen kleineren Teil und bleibt im Bild', () => {
    const frame = { width: 1440, height: 1920 }
    const area = { x: 65, y: 284, width: 260, height: 140 }
    const near = cropOf(frame, { x: -97.5, y: -177, width: 585, height: 1266 }, area)
    expect(near.width).toBeCloseTo(cropOf(frame, screen, area).width / 1.5, -1)
    expect(cropOf(frame, screen, { x: -50, y: -50, width: 900, height: 2000 }, 0.1)).toEqual({ x: 0, y: 0, width: 1440, height: 1920 })
  })
  it('findet vom gedrehten Bild zurück an dieselbe Stelle der Kamera', () => {
    const box = { x: 300, y: 500, width: 800, height: 400 }
    for (const tilt of [false, true]) {
      const { width, height, scale, angle, back } = viewOf(box, tilt)
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      for (const [sx, sy] of [[0, 0], [120, -60], [-390, 190]]) {
        const p = back(width / 2 + scale * (sx * cos - sy * sin), height / 2 + scale * (sx * sin + sy * cos))
        expect(p.x).toBeCloseTo(700 + sx, 5)
        expect(p.y).toBeCloseTo(700 + sy, 5)
        expect(inside(p, box)).toBe(true)
      }
      expect(inside(back(width / 2 + scale * 900, height / 2), box)).toBe(false)
    }
    expect(viewOf({ x: 0, y: 0, width: 4000, height: 3000 }, false)).toMatchObject({ width: 1280, height: 960 })
  })
})

describe('Anzahl', () => {
  it('rechnet Stück und ganze Menge ohne Rundungsreste hin und zurück', () => {
    expect(whole({ amount: 500 })).toBe(500)
    expect(whole({ amount: 500, pieces: 20 })).toBe(10000)
    expect(whole({ amount: 0.1, pieces: 3 })).toBe(0.3)
    expect(whole({ amount: 500, pieces: 0 })).toBe(0)
    expect(pieceOf({ amount: 10000, pieces: 20 })).toEqual({ amount: 500, pieces: 20 })
    expect(pieceOf({ amount: 0.3, pieces: 3 })).toEqual({ amount: 0.1, pieces: 3 })
    // Einträge von früher kennen keine Anzahl
    expect(pieceOf({ amount: 250 })).toEqual({ amount: 250, pieces: 1 })
  })
})
